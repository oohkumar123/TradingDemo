'use client';
import { Bracket } from '@/lib/sim';

export type Settings = { stopPct: number; rewardR: number; riskPct: number };

export default function Ticket({ bracket, settings, onChange }:
  { bracket: Bracket; settings: Settings; onChange: (s: Settings) => void }) {
  const set = (key: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onChange({ ...settings, [key]: Number(e.target.value) });
  return (
    <>
      <label>Stop {settings.stopPct}% below entry
        <input type="range" min="1" max="12" step="0.5" value={settings.stopPct} onChange={set('stopPct')} />
      </label>
      <label>Target
        <select value={settings.rewardR} onChange={set('rewardR')}>
          {[1, 2, 3].map((r) => <option key={r} value={r}>{r}R</option>)}
        </select>
      </label>
      <label>Risk per trade
        <select value={settings.riskPct} onChange={set('riskPct')}>
          {[0.5, 1, 2].map((r) => <option key={r} value={r}>{r}%</option>)}
        </select>
      </label>
      <dl>
        <dt>Entry</dt><dd>${bracket.entry.toFixed(2)}</dd>
        <dt>Stop</dt><dd className="down">${bracket.stop.toFixed(2)}</dd>
        <dt>Target</dt><dd className="up">${bracket.target.toFixed(2)}</dd>
        <dt>Shares</dt><dd>{bracket.shares}</dd>
        <dt>Risk</dt><dd>${(bracket.shares * (bracket.entry - bracket.stop)).toFixed(2)}</dd>
      </dl>
    </>
  );
}

export const bracketLines = (b: Bracket) => [
  { price: b.entry, label: 'Entry', color: '#58a6ff' },
  { price: b.stop, label: 'Stop', color: '#f85149' },
  { price: b.target, label: 'Target', color: '#3fb950' },
];
