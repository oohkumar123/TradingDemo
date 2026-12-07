'use client';
import Link from 'next/link';
import { useState } from 'react';
import { SCANS, ScanKey, ScanRow, runScan } from '@/lib/scan';

const COLUMNS: [keyof ScanRow, string][] = [['symbol', 'Symbol'], ['last', 'Last'], ['gapPct', 'Gap %'], ['atr', 'ATR'], ['relVolume', 'Rel vol'], ['volume', 'Volume']];

export default function Scanner() {
  const [scan, setScan] = useState<ScanKey>('momentum');
  const [rows, setRows] = useState<ScanRow[] | null>(null);
  const [sort, setSort] = useState<{ key: keyof ScanRow; dir: 1 | -1 }>({ key: 'gapPct', dir: -1 });
  const sorted = rows && [...rows].sort((a, b) => (a[sort.key] > b[sort.key] ? 1 : -1) * sort.dir);
  return (
    <>
      <h1>Scanner</h1>
      <div className="row">
        <select value={scan} onChange={(e) => { setScan(e.target.value as ScanKey); setRows(null); }} aria-label="Scan type">
          {Object.entries(SCANS).map(([key, s]) => <option key={key} value={key}>{s.name}</option>)}
        </select>
        <button className="primary" onClick={() => setRows(runScan(scan))}>Run scan</button>
        <span className="muted">{SCANS[scan].rules}</span>
      </div>
      {!sorted ? <p className="muted">Press Run scan.</p> : (
        <div className="card scroll">
          <table>
            <thead><tr>
              {COLUMNS.map(([key, label]) => (
                <th key={key}><button onClick={() => setSort({ key, dir: sort.key === key ? (-sort.dir as 1 | -1) : -1 })}>
                  {label}{sort.key === key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</button></th>
              ))}
              <th></th>
            </tr></thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.symbol}>
                  <td>{r.symbol}</td><td>${r.last.toFixed(2)}</td><td className="up">{r.gapPct.toFixed(1)}</td>
                  <td>{r.atr.toFixed(2)}</td><td>{r.relVolume.toFixed(1)}x</td><td>{(r.volume / 1e6).toFixed(1)}M</td>
                  <td><Link href={`/charts/?symbol=${r.symbol}`}>Chart</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted">{sorted.length} match(es)</p>
        </div>
      )}
    </>
  );
}
