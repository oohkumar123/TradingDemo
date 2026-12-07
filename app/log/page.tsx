'use client';
import { useMemo, useState } from 'react';
import Chart from '@/components/Chart';
import { bracketLines } from '@/components/Ticket';
import { clock, minuteBars } from '@/lib/market';
import { Trade, journal, pnl, rMultiple } from '@/lib/sim';
import { useStored } from '@/lib/store';

export default function Log() {
  const [replays, setReplays] = useStored<Trade[]>('demo-replay-trades', () => []);
  const trades = useMemo(() => [...replays].reverse().concat(journal().reverse()), [replays]);
  const [selected, setSelected] = useState(trades[0]?.id);
  const trade = trades.find((t) => t.id === selected) ?? trades[0];
  const total = trades.reduce((sum, t) => sum + pnl(t.shares, t.entry, t.exit), 0);
  const wins = trades.filter((t) => t.exit > t.entry).length;
  const bars = useMemo(() => minuteBars(trade.symbol, trade.date).slice(0, Math.max(trade.exitMinute + 60, 450)), [trade]);
  const lines = useMemo(() => bracketLines(trade), [trade]);
  const markers = useMemo(() => [
    { time: bars[trade.entryMinute].time, label: 'ENTRY', color: '#58a6ff', up: true },
    { time: bars[trade.exitMinute].time, label: 'EXIT', color: trade.exit > trade.entry ? '#3fb950' : '#f85149', up: false },
  ], [bars, trade]);

  return (
    <>
      <h1>Trading Log</h1>
      <div className="tiles">
        <div className="card"><h2>Trades</h2><div className="big">{trades.length}</div></div>
        <div className="card"><h2>Win rate</h2><div className="big">{Math.round((wins / trades.length) * 100)}%</div></div>
        <div className="card"><h2>Total P&amp;L</h2><div className={`big ${total >= 0 ? 'up' : 'down'}`}>${total.toFixed(2)}</div></div>
      </div>
      <div className="card">
        <h2>{trade.symbol} · {trade.date}</h2>
        <Chart bars={bars} lines={lines} markers={markers} height={340} fitKey={trade.id} />
      </div>
      <div className="card scroll">
        <div className="row"><span className="muted">Invented trades, plus your own replay practice.</span>
          {replays.length > 0 && <button onClick={() => setReplays([])}>Clear my replay trades</button>}</div>
        <table>
          <thead><tr><th>Date</th><th>Symbol</th><th>Source</th><th>In</th><th>Out</th><th>Entry</th><th>Exit</th><th>R</th><th>P&amp;L</th><th></th></tr></thead>
          <tbody>
            {trades.map((t) => {
              const r = rMultiple(t, t.exit);
              return (
                <tr key={t.id} className={t.id === trade.id ? 'on' : ''}>
                  <td>{t.date}</td><td>{t.symbol}</td><td>{t.source}</td><td>{clock(t.entryMinute)}</td><td>{clock(t.exitMinute)}</td>
                  <td>${t.entry.toFixed(2)}</td><td>${t.exit.toFixed(2)}</td>
                  <td className={r >= 0 ? 'up' : 'down'}>{r.toFixed(2)}</td><td className={r >= 0 ? 'up' : 'down'}>{pnl(t.shares, t.entry, t.exit).toFixed(2)}</td>
                  <td><button onClick={() => { setSelected(t.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>View</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
