'use client';

import { useEffect, useRef } from 'react';

// A paper crane drawn in dots. The dots shy away from the cursor and drift
// back into place, one colour per folded facet.

const W = 400;
const H = 280;

type Facet = { pts: [number, number][]; color: string; r: number };

const FACETS: Facet[] = [
  { pts: [[190, 178], [240, 178], [275, 22]], color: '#e2d4ba', r: 2.6 },
  { pts: [[168, 186], [252, 186], [135, 34]], color: '#d4a25a', r: 3 },
  { pts: [[166, 202], [198, 180], [78, 78]], color: '#a9cbbd', r: 2.9 },
  { pts: [[76, 76], [100, 88], [50, 116]], color: '#c98a7a', r: 3 },
  { pts: [[220, 180], [252, 202], [342, 76]], color: '#93b8a9', r: 2.9 },
  { pts: [[154, 198], [208, 168], [262, 198], [208, 238]], color: '#6c9787', r: 3 },
  { pts: [[154, 198], [262, 198], [208, 238]], color: '#4f7568', r: 3 },
];

type Dot = { hx: number; hy: number; x: number; y: number; vx: number; vy: number; c: string; r: number };

function buildDots(GAP: number, dotScale: number): Dot[] {
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const g = off.getContext('2d');
  if (!g) return [];
  const dots: Dot[] = [];
  const taken = new Set<string>();
  // Later facets sit on top, so walk them last-first and keep the first hit.
  for (let f = FACETS.length - 1; f >= 0; f--) {
    const { pts, color, r } = FACETS[f];
    g.clearRect(0, 0, W, H);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    const data = g.getImageData(0, 0, W, H).data;
    for (let y = GAP / 2; y < H; y += GAP) {
      const row = Math.round(y / GAP);
      for (let x = (row % 2 ? GAP / 2 : 0) + GAP / 2; x < W; x += GAP) {
        const key = `${Math.round(x)},${Math.round(y)}`;
        if (taken.has(key)) continue;
        if (data[(Math.round(y) * W + Math.round(x)) * 4 + 3] > 128) {
          taken.add(key);
          dots.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, c: color, r: r * dotScale });
        }
      }
    }
  }
  return dots;
}

export default function DotCrane({ width = 190, gap = 8, dotScale = 1, reach = 90 }: { width?: number; gap?: number; dotScale?: number; reach?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    const dots = buildDots(gap, dotScale);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let px = -999;
    let py = -999;
    let raf = 0;

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      for (const d of dots) {
        ctx.fillStyle = d.c;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const step = () => {
      let moving = false;
      for (const d of dots) {
        const dx = d.x - px;
        const dy = d.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < reach && dist > 0.01) {
          const push = (1 - dist / reach) * 4.5;
          d.vx += (dx / dist) * push;
          d.vy += (dy / dist) * push;
        }
        d.vx = (d.vx + (d.hx - d.x) * 0.05) * 0.84;
        d.vy = (d.vy + (d.hy - d.y) * 0.05) * 0.84;
        d.x += d.vx;
        d.y += d.vy;
        if (Math.abs(d.vx) + Math.abs(d.vy) > 0.02 || Math.abs(d.x - d.hx) + Math.abs(d.y - d.hy) > 0.2) moving = true;
      }
      draw();
      raf = moving || px > -999 ? requestAnimationFrame(step) : 0;
    };

    const wake = () => {
      if (!raf && !still) raf = requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      px = ((e.clientX - b.left) / b.width) * W;
      py = ((e.clientY - b.top) / b.height) * H;
      wake();
    };
    const leave = () => {
      px = -999;
      py = -999;
      wake();
    };

    draw();
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
    };
  }, [gap, dotScale, reach]);

  return <canvas ref={ref} className="dot-crane" style={{ width, height: (width * H) / W }} aria-hidden="true" />;
}
