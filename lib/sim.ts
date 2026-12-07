// Simulated trading logic. Nothing here talks to a broker.
import { Bar, OPEN_MINUTE, STOCKS, minuteBars, price, sessions } from './market';

export function studies(bars: Bar[]) {
  let ema9 = 0, ema20 = 0, pv = 0, volume = 0;
  return bars.map((b, i) => {
    ema9 = i ? b.close * (2 / 10) + ema9 * (8 / 10) : b.close;
    ema20 = i ? b.close * (2 / 21) + ema20 * (19 / 21) : b.close;
    pv += ((b.high + b.low + b.close) / 3) * b.volume;
    volume += b.volume;
    return { time: b.time, ema9, ema20, vwap: pv / volume };
  });
}

/** Shares that risk `riskPct` of the account, never costing more than the account. */
export function positionSize(account: number, riskPct: number, entry: number, stop: number): number {
  const perShare = entry - stop;
  if (!(account > 0 && riskPct > 0 && entry > 0 && perShare > 0)) return 0;
  return Math.max(0, Math.floor(Math.min((account * riskPct) / 100 / perShare, account / entry) + 1e-9));
}

export type Bracket = { entry: number; stop: number; target: number; shares: number };
export type Exit = { price: number; minute: number; reason: 'stop' | 'target' };

export function makeBracket(entry: number, stopPct: number, rewardR: number, account: number, riskPct: number): Bracket {
  const stop = price(entry * (1 - stopPct / 100));
  return { entry, stop, target: price(entry + rewardR * (entry - stop)), shares: positionSize(account, riskPct, entry, stop) };
}

/** First bar after the entry that hits the stop or target. The stop wins if both do. */
export function resolveExit(bars: Bar[], bracket: Bracket, entryMinute: number): Exit | null {
  for (const b of bars) {
    if (b.minute <= entryMinute) continue;
    if (b.low <= bracket.stop) return { price: bracket.stop, minute: b.minute, reason: 'stop' };
    if (b.high >= bracket.target) return { price: bracket.target, minute: b.minute, reason: 'target' };
  }
  return null;
}

export const pnl = (shares: number, entry: number, exit: number) => Math.round(shares * (exit - entry) * 100) / 100;
export const rMultiple = (b: Bracket, exit: number) => (exit - b.entry) / (b.entry - b.stop);

export type Trade = Bracket & {
  id: string; date: string; symbol: string; source: 'journal' | 'replay';
  entryMinute: number; exitMinute: number; exit: number;
};

/** Invented journal entries, resolved against the invented bars. */
export function journal(end: Date = new Date()): Trade[] {
  const days = sessions(11, end).slice(0, 10);
  const picks = [0, 1, 2, 5, 3, 6, 0, 4, 1, 7];
  return days.map((date, i) => {
    const symbol = STOCKS[picks[i]].symbol;
    const bars = minuteBars(symbol, date);
    const entryMinute = OPEN_MINUTE + 6 + (i % 4) * 3;
    const bracket = makeBracket(bars[entryMinute].close, 4.5, 2, 10_000, 2);
    const window = bars.slice(0, entryMinute + 90);
    const hit = resolveExit(window, bracket, entryMinute);
    const last = window[window.length - 1];
    return { ...bracket, id: `j${i}`, date, symbol, source: 'journal', entryMinute,
             exitMinute: hit?.minute ?? last.minute, exit: hit?.price ?? last.close };
  });
}

export type Position = Bracket & { id: string; symbol: string };
export type Account = { cash: number; positions: Position[] };
export const STARTING_CASH = 25_000;
export const emptyAccount = (): Account => ({ cash: STARTING_CASH, positions: [] });

export const available = (a: Account) => a.cash - a.positions.reduce((sum, p) => sum + p.shares * p.entry, 0);

export function openPosition(a: Account, symbol: string, bracket: Bracket, id = String(Date.now())): Account {
  if (bracket.shares < 1) throw new Error('Size is zero shares.');
  if (bracket.shares * bracket.entry > available(a)) throw new Error('Not enough simulated cash.');
  return { ...a, positions: [...a.positions, { ...bracket, symbol, id }] };
}

export function closePosition(a: Account, id: string, exit: number): Account {
  const p = a.positions.find((x) => x.id === id);
  if (!p) return a;
  return { cash: a.cash + pnl(p.shares, p.entry, exit), positions: a.positions.filter((x) => x.id !== id) };
}
