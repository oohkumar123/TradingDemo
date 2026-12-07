'use client';
import { useEffect, useMemo, useState } from 'react';
import Chart from '@/components/Chart';
import Ticket, { Settings, bracketLines } from '@/components/Ticket';
import { HEADLINES, STOCKS, findStock, latestBars, quote } from '@/lib/market';
import { available, closePosition, emptyAccount, makeBracket, openPosition, pnl } from '@/lib/sim';
import { useStored } from '@/lib/store';

export default function Charts() {
  const [symbol, setSymbol] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get('symbol');
    return STOCKS.some((s) => s.symbol === asked) ? asked! : STOCKS[0].symbol;
  });
  const [account, setAccount] = useStored('demo-account', emptyAccount);
  const [settings, setSettings] = useState<Settings>({ stopPct: 4, rewardR: 2, riskPct: 1 });
  const [message, setMessage] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((t) => t + 1), 20_000); return () => clearInterval(id); }, []);

  const bars = useMemo(() => latestBars(symbol), [symbol, tick]);
  const bracket = makeBracket(bars[bars.length - 1].close, settings.stopPct, settings.rewardR, available(account), settings.riskPct);
  const held = account.positions.find((p) => p.symbol === symbol);
  const lines = useMemo(() => bracketLines(held ?? bracket), [held, bracket.entry, bracket.stop, bracket.target]);

  const place = () => {
    try {
      setAccount(openPosition(account, symbol, bracket));
      setMessage(`Simulated buy: ${bracket.shares} ${symbol} at $${bracket.entry.toFixed(2)}.`);
    } catch (e) { setMessage((e as Error).message); }
  };

  return (
    <>
      <h1>Charts</h1>
      <div className="row">
        <select value={symbol} onChange={(e) => { setSymbol(e.target.value); setMessage(''); }} aria-label="Symbol">
          {STOCKS.map((s) => <option key={s.symbol}>{s.symbol}</option>)}
        </select>
        <span className="muted">{findStock(symbol).name}</span>
      </div>
      <div className="split">
        <div className="card"><Chart bars={bars} lines={lines} fitKey={symbol} /></div>
        <div className="card panel">
          <h2>Bracket order</h2>
          <Ticket bracket={bracket} settings={settings} onChange={setSettings} />
          <button className="primary" onClick={place} disabled={!!held || bracket.shares < 1}>Place simulated order</button>
          <p className="muted" role="status">{message}</p>
        </div>
      </div>
      <div className="card scroll">
        <h2>Simulated positions</h2>
        {!account.positions.length ? <p className="muted">None yet.</p> : (
          <>
            <table>
              <thead><tr><th>Symbol</th><th>Shares</th><th>Entry</th><th>Last</th><th>Stop</th><th>Target</th><th>P&amp;L</th><th></th></tr></thead>
              <tbody>
                {account.positions.map((p) => {
                  const last = quote(p.symbol).last;
                  const gain = pnl(p.shares, p.entry, last);
                  return (
                    <tr key={p.id}>
                      <td>{p.symbol}</td><td>{p.shares}</td><td>${p.entry.toFixed(2)}</td><td>${last.toFixed(2)}</td>
                      <td>${p.stop.toFixed(2)}</td><td>${p.target.toFixed(2)}</td>
                      <td className={gain >= 0 ? 'up' : 'down'}>{gain.toFixed(2)}</td>
                      <td><button onClick={() => setAccount(closePosition(account, p.id, last))}>Close</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="row" style={{ marginTop: 10 }}>
              <button onClick={() => setAccount(account.positions.reduce((a, p) => closePosition(a, p.id, quote(p.symbol).last), account))}>Flatten all</button>
              <button onClick={() => { setAccount(emptyAccount()); setMessage(''); }}>Reset account</button>
            </div>
          </>
        )}
      </div>
      <div className="card"><h2>News (invented)</h2>{HEADLINES.map((h) => <p key={h}>{findStock(symbol).name} {h}</p>)}</div>
    </>
  );
}
