import { describe, it, expect } from 'vitest';
import { DAY_MINUTES, STOCKS, clock, latestBars, minuteBars, sessions } from '../lib/market';
import { closePosition, emptyAccount, journal, makeBracket, openPosition, positionSize, resolveExit, studies } from '../lib/sim';
import { SCANS, runScan, scanRows } from '../lib/scan';

const bar = (minute: number, low: number, high: number) => ({ time: minute, minute, open: 10, close: 10, low, high, volume: 100 });
const bracket = { entry: 10, stop: 9, target: 12, shares: 10 };
const friday = new Date('2026-12-04T20:00:00Z');

describe('fake market data', () => {
  it('is the same every time', () => expect(minuteBars('NOVQ', '2026-12-04')).toEqual(minuteBars('NOVQ', '2026-12-04')));
  it('has sensible candles', () => {
    const bars = minuteBars('BRLT', '2026-12-04');
    expect(bars).toHaveLength(DAY_MINUTES);
    expect(bars.every((b) => b.low <= Math.min(b.open, b.close) && b.high >= Math.max(b.open, b.close))).toBe(true);
  });
  it('skips weekends', () => expect(sessions(2, new Date(2026, 11, 7))).toEqual(['2026-12-04', '2026-12-07']));
  it('stops at the current minute during market hours', () => expect(latestBars('NOVQ', friday).length).toBeLessThan(DAY_MINUTES));
  it('shows Pacific clock times', () => expect([clock(0), clock(330)]).toEqual(['01:00', '06:30']));
});

describe('simulated trading', () => {
  it('sizes by risk and caps at account value', () => {
    expect(positionSize(10_000, 2, 10, 9)).toBe(200);
    expect(positionSize(1_000, 2, 10, 9.99)).toBe(100);
    expect(positionSize(1_000, 2, 10, 11)).toBe(0);
  });
  it('builds a 2R target', () => expect(makeBracket(10, 5, 2, 10_000, 1)).toMatchObject({ stop: 9.5, target: 11 }));
  it('takes the stop when one bar touches both', () => expect(resolveExit([bar(2, 8, 13)], bracket, 1)?.reason).toBe('stop'));
  it('ignores the entry bar', () => expect(resolveExit([bar(1, 8, 13), bar(2, 10, 12.5)], bracket, 1)?.reason).toBe('target'));
  it('opens and closes a position', () => {
    const open = openPosition(emptyAccount(), 'NOVQ', bracket, 'a');
    expect(closePosition(open, 'a', 11)).toEqual({ cash: 25_010, positions: [] });
  });
  it('refuses an order larger than the cash', () => expect(() => openPosition(emptyAccount(), 'NOVQ', { ...bracket, shares: 9999 })).toThrow());
  it('computes VWAP', () => expect(studies([bar(0, 9, 11)])[0].vwap).toBeCloseTo(10));
  it('makes ten journal trades that exit after entry', () => {
    const trades = journal(friday);
    expect(trades).toHaveLength(10);
    expect(trades.every((t) => t.exitMinute > t.entryMinute && STOCKS.some((s) => s.symbol === t.symbol))).toBe(true);
  });
});

describe('scanner', () => {
  it('only returns rows that meet the rules', () => {
    for (const key of ['momentum', 'inPlay'] as const) expect(runScan(key).every(SCANS[key].match)).toBe(true);
    expect(scanRows()).toHaveLength(STOCKS.length);
  });
});
