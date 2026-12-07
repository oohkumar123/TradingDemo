// Invented market data. Every symbol, price and headline here is made up.
// A "minute" is counted from 01:00 Pacific (04:00 Eastern); the open is minute 330.
export type Bar = { time: number; minute: number; open: number; high: number; low: number; close: number; volume: number };
export type Stock = { symbol: string; name: string; prevClose: number; gap: number; avgVolume: number };

export const STOCKS: Stock[] = [
  { symbol: 'NOVQ', name: 'Novaquill Labs', prevClose: 6.4, gap: 0.34, avgVolume: 2_400_000 },
  { symbol: 'BRLT', name: 'Brightline Therapeutics', prevClose: 4.15, gap: 0.52, avgVolume: 1_800_000 },
  { symbol: 'ZEPH', name: 'Zephyr Grid Power', prevClose: 11.8, gap: 0.18, avgVolume: 3_100_000 },
  { symbol: 'KITE', name: 'Kitewing Robotics', prevClose: 27.5, gap: 0.12, avgVolume: 4_600_000 },
  { symbol: 'MARL', name: 'Marlin Cargo Systems', prevClose: 38.2, gap: 0.09, avgVolume: 2_200_000 },
  { symbol: 'PXLR', name: 'Pixelrow Studios', prevClose: 8.9, gap: 0.23, avgVolume: 1_500_000 },
  { symbol: 'ORCH', name: 'Orchard Street Foods', prevClose: 14.6, gap: 0.14, avgVolume: 900_000 },
  { symbol: 'LUMA', name: 'Lumafield Optics', prevClose: 52, gap: 0.07, avgVolume: 5_200_000 },
];

export const FUNDS: Stock[] = [
  { symbol: 'SPY', name: 'S&P 500', prevClose: 610, gap: 0.004, avgVolume: 20_000_000 },
  { symbol: 'QQQ', name: 'Nasdaq 100', prevClose: 530, gap: 0.007, avgVolume: 18_000_000 },
  { symbol: 'IWM', name: 'Russell 2000', prevClose: 228, gap: -0.003, avgVolume: 15_000_000 },
  { symbol: 'DIA', name: 'Dow 30', prevClose: 445, gap: 0.002, avgVolume: 9_000_000 },
];

export const OPEN_MINUTE = 330;
export const DAY_MINUTES = 960; // through 17:00 Pacific

export function findStock(symbol: string): Stock {
  return [...STOCKS, ...FUNDS].find((s) => s.symbol === symbol) ?? STOCKS[0];
}

export function random(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
export const price = (v: number) => Math.round(v * 100) / 100;

/** The last `n` weekdays ending on or before `end` (YYYY-MM-DD), oldest first. */
export function sessions(n: number, end: Date = new Date()): string[] {
  const out: string[] = [];
  const d = new Date(Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()));
  while (out.length < n) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return out.reverse();
}

/** One-minute bars. The same symbol and day always give the same bars.
 *  `time` is the Pacific wall clock expressed as UTC seconds, so charts show Pacific time. */
export function minuteBars(symbol: string, day: string): Bar[] {
  const stock = findStock(symbol);
  const r = random(symbol + day);
  const fund = FUNDS.includes(stock);
  const gap = stock.gap * (0.7 + r() * 0.45);
  const top = stock.prevClose * (1 + gap);
  const legs: [end: number, target: number, volumeShare: number, wiggle: number][] = fund
    ? [[330, top, 0.05, 0.0003], [DAY_MINUTES, top * (0.996 + r() * 0.01), 0.95, 0.0005]]
    : [[330, top, 0.1, 0.004], [360, top * 1.1, 0.28, 0.011], [390, top * 1.035, 0.12, 0.007],
       [450, top * 1.16, 0.18, 0.008], [720, top * (1 + r() * 0.12), 0.22, 0.004], [DAY_MINUTES, top * (0.98 + r() * 0.12), 0.1, 0.003]];
  const [y, m, d] = day.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d, 1, 0) / 1000;
  const bars: Bar[] = [];
  let last = stock.prevClose * (1 + gap * 0.6);
  let minute = 0;
  for (const [end, target, share, wiggle] of legs) {
    const span = end - minute;
    while (minute < end) {
      const open = last;
      const close = Math.max(open + (target - open) / (end - minute) + open * gauss(r) * wiggle, stock.prevClose * 0.5);
      const volume = Math.max(100, Math.round(((stock.avgVolume * 2.5 * share) / span) * Math.exp(gauss(r) * 0.55)));
      bars.push({
        time: start + minute * 60, minute,
        open: price(open), close: price(close),
        high: price(Math.max(open, close) + open * Math.abs(gauss(r)) * wiggle * 0.5),
        low: price(Math.min(open, close) - open * Math.abs(gauss(r)) * wiggle * 0.5),
        volume,
      });
      last = close;
      minute++;
    }
  }
  return bars;
}

/** Latest session up to the current Pacific minute, or all of it outside market hours. */
export function latestBars(symbol: string, now: Date = new Date()): Bar[] {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(now).map((p) => [p.type, p.value]));
  const today = new Date(+parts.year, +parts.month - 1, +parts.day);
  const minute = (+parts.hour - 1) * 60 + +parts.minute;
  const weekend = parts.weekday === 'Sat' || parts.weekday === 'Sun';
  if (minute < OPEN_MINUTE - 30) today.setDate(today.getDate() - 1);
  const bars = minuteBars(symbol, sessions(1, today)[0]);
  return !weekend && minute >= OPEN_MINUTE - 30 && minute < DAY_MINUTES ? bars.slice(0, minute + 1) : bars;
}

export const clock = (minute: number) =>
  `${String(Math.floor(minute / 60) + 1).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

export const quote = (symbol: string) => {
  const bars = latestBars(symbol);
  const last = bars[bars.length - 1].close;
  const { prevClose, avgVolume } = findStock(symbol);
  const volume = bars.reduce((sum, b) => sum + b.volume, 0);
  return { last, change: last - prevClose, changePct: (last / prevClose - 1) * 100, volume, relVolume: volume / avgVolume };
};

export const HEADLINES = [
  'reports quarterly results above its own forecast',
  'announces multi-year supply agreement',
  'to present at investor conference',
];
