'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const LINKS = [['/', 'Dashboard'], ['/scanner/', 'Scanner'], ['/charts/', 'Charts'], ['/replay/', 'Chart Replay'], ['/log/', 'Trading Log']];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, '');
  // prices depend on the clock and saved state, so pages render in the browser only
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <div className="shell">
      <nav>
        <strong>Trading Hub</strong>
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className={path === href.replace(/\/$/, '') ? 'on' : ''}>{label}</Link>
        ))}
      </nav>
      <main>{ready ? children : <p className="muted">Loading…</p>}</main>
      <div className="badge">DEMO · invented data · no real orders</div>
    </div>
  );
}
