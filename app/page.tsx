'use client';
import Link from 'next/link';
import { FUNDS, HEADLINES, STOCKS, quote } from '@/lib/market';
import { emptyAccount, pnl } from '@/lib/sim';
import { useStored } from '@/lib/store';

export default function Dashboard() {
  const [account] = useStored('demo-account', emptyAccount);
  const movers = STOCKS.map((s) => ({ ...s, ...quote(s.symbol) })).sort((a, b) => b.changePct - a.changePct);
  const open = account.positions.reduce((sum, p) => sum + pnl(p.shares, p.entry, quote(p.symbol).last), 0);
  return (
    <>
      <h1>Dashboard</h1>
      <div className="tiles">
        <div className="card"><h2>Simulated account</h2><div className="big">${(account.cash + open).toFixed(2)}</div>
          <span className="muted">{account.positions.length} open position(s)</span></div>
        {FUNDS.map((f) => {
          const q = quote(f.symbol);
          return (
            <div className="card" key={f.symbol}><h2>{f.symbol} · {f.name}</h2><div className="big">{q.last.toFixed(2)}</div>
              <span className={q.change >= 0 ? 'up' : 'down'}>{q.change >= 0 ? '+' : ''}{q.change.toFixed(2)} ({q.changePct.toFixed(2)}%)</span></div>
          );
        })}
      </div>
      <div className="card scroll">
        <h2>Small-cap movers</h2>
        <table>
          <thead><tr><th>Symbol</th><th>Price</th><th>Change</th><th>Volume</th><th></th></tr></thead>
          <tbody>
            {movers.map((m) => (
              <tr key={m.symbol}>
                <td>{m.symbol}</td><td>${m.last.toFixed(2)}</td>
                <td className={m.changePct >= 0 ? 'up' : 'down'}>{m.changePct.toFixed(2)}%</td>
                <td>{(m.volume / 1e6).toFixed(1)}M</td>
                <td><Link href={`/charts/?symbol=${m.symbol}`}>Chart</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2>Market news (invented)</h2>
        {movers.slice(0, 5).map((m, i) => <p key={m.symbol}><strong>{m.symbol}</strong> {m.name} {HEADLINES[i % 3]}</p>)}
      </div>
    </>
  );
}
