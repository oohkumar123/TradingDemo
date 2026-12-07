'use client';
import { ColorType, createChart, IChartApi, ISeriesApi, LineStyle, UTCTimestamp } from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import { Bar } from '@/lib/market';
import { studies } from '@/lib/sim';

export type Line = { price: number; label: string; color: string };
export type Marker = { time: number; label: string; color: string; up: boolean };

export default function Chart({ bars, lines = [], markers = [], height = 420, fitKey }:
  { bars: Bar[]; lines?: Line[]; markers?: Marker[]; height?: number; fitKey: string }) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{ chart: IChartApi; candles: ISeriesApi<'Candlestick'>; volume: ISeriesApi<'Histogram'>; avg: ISeriesApi<'Line'>[] }>(null);
  const fitted = useRef('');

  useEffect(() => {
    const chart = createChart(box.current!, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: '#0d1117' }, textColor: '#8b949e' },
      grid: { vertLines: { color: '#161b22' }, horzLines: { color: '#161b22' } },
      timeScale: { timeVisible: true, borderColor: '#30363d' },
      rightPriceScale: { borderColor: '#30363d' },
    });
    const candles = chart.addCandlestickSeries({ upColor: '#3fb950', downColor: '#f85149', borderVisible: false, wickUpColor: '#3fb950', wickDownColor: '#f85149' });
    const volume = chart.addHistogramSeries({ priceScaleId: 'volume', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    const avg = ['#d29922', '#58a6ff', '#bc8cff'].map((color) =>
      chart.addLineSeries({ color, lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false }));
    api.current = { chart, candles, volume, avg };
    fitted.current = '';
    return () => { chart.remove(); api.current = null; };
  }, []);

  useEffect(() => {
    const { chart, candles, volume, avg } = api.current!;
    const t = (n: number) => n as UTCTimestamp;
    candles.setData(bars.map((b) => ({ ...b, time: t(b.time) })));
    volume.setData(bars.map((b) => ({ time: t(b.time), value: b.volume, color: b.close >= b.open ? '#3fb95055' : '#f8514955' })));
    const s = studies(bars);
    (['vwap', 'ema9', 'ema20'] as const).forEach((key, i) => avg[i].setData(s.map((x) => ({ time: t(x.time), value: x[key] }))));
    candles.setMarkers(markers.map((m) => ({
      time: t(m.time), text: m.label, color: m.color,
      position: m.up ? 'belowBar' as const : 'aboveBar' as const, shape: m.up ? 'arrowUp' as const : 'arrowDown' as const,
    })));
    const drawn = lines.map((l) => candles.createPriceLine({ price: l.price, color: l.color, title: l.label, lineStyle: LineStyle.Dashed, lineWidth: 1 }));
    if (fitted.current !== fitKey) { chart.timeScale().fitContent(); fitted.current = fitKey; }
    return () => { if (api.current) drawn.forEach((l) => candles.removePriceLine(l)); };
  }, [bars, lines, markers, fitKey]);

  return (
    <div>
      <div ref={box} style={{ height }} />
      <div className="legend"><span style={{ color: '#d29922' }}>VWAP</span><span style={{ color: '#58a6ff' }}>EMA 9</span><span style={{ color: '#bc8cff' }}>EMA 20</span><span className="muted">Times are Pacific</span></div>
    </div>
  );
}
