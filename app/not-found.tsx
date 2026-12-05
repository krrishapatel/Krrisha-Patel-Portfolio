'use client';

import { useEffect, useState } from 'react';
import './studio.css';

// Shown for any address that doesn't exist on the site.
export default function NotFound() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    try { if (localStorage.getItem('theme') === 'light') setLight(true); } catch {}
  }, []);

  return (
    <main className={`theme-studio nf-page${light ? ' theme-light' : ''}`}>
      <div className="bg-pattern" aria-hidden="true" />
      <svg className="nf-crane" viewBox="0 0 240 160" aria-hidden="true">
        {/* A paper crane, side on, with a couple of crease lines. */}
        <g strokeLinejoin="round" strokeLinecap="round">
          <path className="nf-fill nf-fill-2" d="M112 98 L150 14 L140 100 Z" />
          <path className="nf-fill" d="M90 106 L38 46 L28 58 L42 54 L102 100 Z" />
          <path className="nf-fill" d="M138 100 L212 44 L150 108 Z" />
          <path className="nf-fill nf-body" d="M84 106 L120 90 L156 106 L120 124 Z" />
          <path className="nf-fill" d="M100 102 L72 20 L132 100 Z" />
          <path className="nf-crease" fill="none" d="M120 90 L120 124 M100 102 L132 100" />
        </g>
      </svg>
      <p className="nf-code">404</p>
      <h1 className="nf-title">this page got folded away</h1>
      <p className="nf-sub">whatever was here isn&apos;t anymore, or the link has a typo.</p>
      <a className="nf-home" href="/">back to the homepage →</a>
    </main>
  );
}
