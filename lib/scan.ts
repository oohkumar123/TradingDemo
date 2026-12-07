import { STOCKS, findStock, quote, random } from './market';

export type ScanRow = { symbol: string; last: number; gapPct: number; atr: number; relVolume: number; volume: number };
export type ScanKey = 'momentum' | 'inPlay';

export const SCANS: Record<ScanKey, { name: string; rules: string; match: (r: ScanRow) => boolean }> = {
  momentum: { name: 'Low-price momentum', rules: 'price $1–$20 · up 10% or more · volume 1M or more',
    match: (r) => r.last >= 1 && r.last <= 20 && r.gapPct >= 10 && r.volume >= 1_000_000 },
  inPlay: { name: 'Stocks in play', rules: 'gap $1 or more · ATR over $0.50 · relative volume 1.5x or more',
    match: (r) => (r.last * r.gapPct) / (100 + r.gapPct) >= 1 && r.atr > 0.5 && r.relVolume >= 1.5 },
};

export function scanRows(): ScanRow[] {
  return STOCKS.map(({ symbol }) => {
    const q = quote(symbol);
    const atr = findStock(symbol).prevClose * (0.08 + random('atr' + symbol)() * 0.05);
    return { symbol, last: q.last, gapPct: q.changePct, atr, relVolume: q.relVolume, volume: q.volume };
  });
}

export const runScan = (key: ScanKey) => scanRows().filter(SCANS[key].match);
