'use client';
import { useEffect, useMemo, useState } from 'react';
import Chart, { Marker } from '@/components/Chart';
import Ticket, { Settings, bracketLines } from '@/components/Ticket';
import { OPEN_MINUTE, STOCKS, clock, minuteBars, sessions } from '@/lib/market';
import { Bracket, Trade, makeBracket, pnl, rMultiple, resolveExit } from '@/lib/sim';
import { useStored } from '@/lib/store';

const BLIND = OPEN_MINUTE - 15; // 06:15 Pacific
const END = 720; // 13:00 close
const ACCOUNT = 10_000;
type Entry = Bracket & { minute: number };
type Result = { price: number; minute: number; reason: string };

export default function Replay() {
  const days = useMemo(() => sessions(11).slice(0, 10).reverse(), []);
  const [symbol, setSymbol] = useState(STOCKS[0].symbol);
  const [date, setDate] = useState(days[0]);
  const [revealed, setRevealed] = useState(BLIND);
  const [playing, setPlaying] = useState(false);
  const [settings, setSettings] = useState<Settings>({ stopPct: 4, rewardR: 2, riskPct: 2 });
  const [entry, setEntry] = useState<Entry | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [, setTrades] = useStored<Trade[]>('demo-replay-trades', () => []);

  const day = useMemo(() => minuteBars(symbol, date).slice(0, END), [symbol, date]);
  const bars = useMemo(() => day.slice(0, revealed), [day, revealed]);
  const last = bars[bars.length - 1];
  const draft = entry ?? makeBracket(last.close, settings.stopPct, settings.rewardR, ACCOUNT, settings.riskPct);

  const reset = () => { setRevealed(BLIND); setPlaying(false); setEntry(null); setResult(null); };

  const finish = (e: Entry, exit: Result) => {
    setResult(exit);
    setPlaying(false);
    const { minute, ...bracket } = e;
    setTrades((t) => [...t, { ...bracket, id: `r${Date.now()}`, date, symbol, source: 'replay', entryMinute: minute, exitMinute: exit.minute, exit: exit.price }]);
  };

  const step = (n: number) => {
    const next = Math.min(revealed + n, day.length);
    setRevealed(next);
    if (next === day.length) setPlaying(false);
    if (!entry || result) return;
    const hit = resolveExit(day.slice(0, next), entry, entry.minute);
    if (hit) finish(entry, hit);
    else if (next === day.length) finish(entry, { price: day[next - 1].close, minute: day[next - 1].minute, reason: 'end of day' });
  };

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => step(1), 250);
    return () => clearTimeout(id);
  });

  const lines = useMemo(() => (entry ? bracketLines(entry) : []), [entry]);
  const markers = useMemo(() => {
    const out: Marker[] = [];
    if (entry) out.push({ time: day[entry.minute].time, label: 'ENTRY', color: '#58a6ff', up: true });
    if (entry && result) out.push({ time: day[result.minute].time, label: 'EXIT', color: result.price >= entry.entry ? '#3fb950' : '#f85149', up: false });
    return out;
  }, [day, entry, result]);

  return (
    <>
      <h1>Chart Replay</h1>
      <p className="muted">Practice blind: the chart stops before the 06:30 open. Punch in, then step forward to see whether the stop or target is hit first.</p>
      <div className="row">
        <select value={symbol} onChange={(e) => { setSymbol(e.target.value); reset(); }} aria-label="Symbol">
          {STOCKS.map((s) => <option key={s.symbol}>{s.symbol}</option>)}
        </select>
        <select value={date} onChange={(e) => { setDate(e.target.value); reset(); }} aria-label="Date">
          {days.map((d) => <option key={d}>{d}</option>)}
        </select>
        <button onClick={() => step(1)} disabled={revealed >= day.length}>Step +1m</button>
        <button onClick={() => step(5)} disabled={revealed >= day.length}>Step +5m</button>
        <button onClick={() => setPlaying((p) => !p)} disabled={revealed >= day.length}>{playing ? 'Pause' : 'Play'}</button>
        <button onClick={reset}>Reset</button>
        <strong>{clock(last.minute)} PT</strong>
      </div>
      <div className="split">
        <div className="card"><Chart bars={bars} lines={lines} markers={markers} fitKey={symbol + date} /></div>
        <div className="card panel">
          <h2>Practice trade</h2>
          <Ticket bracket={draft} settings={settings} onChange={(s) => { if (!entry) setSettings(s); }} />
          {!entry && <button className="primary" disabled={draft.shares < 1} onClick={() => setEntry({ ...draft, minute: last.minute })}>Punch in</button>}
          {entry && !result && <button onClick={() => finish(entry, { price: last.close, minute: last.minute, reason: 'punch out' })} disabled={last.minute === entry.minute}>Punch out</button>}
          {entry && result && (
            <p role="status" className={result.price >= entry.entry ? 'up' : 'down'}>
              {result.reason.toUpperCase()} at ${result.price.toFixed(2)} ({clock(result.minute)})<br />
              {rMultiple(entry, result.price).toFixed(2)}R · ${pnl(entry.shares, entry.entry, result.price).toFixed(2)}
            </p>
          )}
          <p className="muted">Sized on a simulated ${ACCOUNT.toLocaleString('en-US')} account.</p>
        </div>
      </div>
    </>
  );
}
