'use client';

import { useEffect, useRef, useState } from 'react';

// Order-book toy: the top 8 levels of the real engine's book at tick 1,500 of a
// recorded run (captured through the Python bindings). A visitor's market order
// walks it level by level, best price first. Prices are in 1/10,000 of a dollar.
const BIDS = [[1000218, 20], [1000217, 4], [1000216, 24], [1000215, 7], [1000214, 18], [1000213, 3], [1000212, 9], [1000211, 6]];
const ASKS = [[1000220, 9], [1000221, 19], [1000222, 10], [1000223, 25], [1000224, 13], [1000225, 21], [1000226, 25], [1000227, 4]];

const px = (p: number) => (p / 10000).toFixed(4);

export default function ExchangeBook() {
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [qty, setQty] = useState(40);
  const [taken, setTaken] = useState<number[]>([]);
  const [step, setStep] = useState(-1);
  const timer = useRef<number | null>(null);

  const levels = side === 'buy' ? ASKS : BIDS;
  // Cap the size at what the shown levels hold, so a market order always fills.
  const depth = levels.reduce((a, l) => a + l[1], 0);
  const size = Math.min(qty, depth);
  const reset = () => { if (timer.current) window.clearInterval(timer.current); setTaken([]); setStep(-1); };
  useEffect(() => reset, []);

  const send = () => {
    reset();
    let left = size; const plan: number[] = [];
    for (const [, q] of levels) { const t = Math.min(q, left); plan.push(t); left -= t; if (!left) break; }
    let k = 0;
    timer.current = window.setInterval(() => {
      setTaken(plan.slice(0, k + 1)); setStep(k); k++;
      if (k >= plan.length && timer.current) window.clearInterval(timer.current);
    }, 380);
  };

  const filled = taken.reduce((a, b) => a + b, 0);
  const cost = taken.reduce((a, t, k) => a + t * levels[k][0], 0);
  const avg = filled ? cost / filled : 0;
  const done = step >= 0 && filled >= size;
  const slip = filled ? Math.abs(avg - levels[0][0]) / 10000 : 0;

  const row = (p: number, q: number, k: number, mine: boolean) => {
    const t = mine ? taken[k] ?? 0 : 0;
    const left = q - t;
    return (
      <div key={p} className={`xb-row ${mine && t ? 'hit' : ''} ${mine && t === q ? 'gone' : ''}`}>
        <span>{px(p)}</span>
        <span className="xb-bar"><i style={{ width: `${(left / 25) * 100}%` }} />{t > 0 && <b style={{ width: `${(t / 25) * 100}%` }} />}</span>
        <span>{left}{t > 0 && <em> −{t}</em>}</span>
      </div>
    );
  };

  return (
    <div className="pb">
      <div className="pb-head">trade against the book</div>
      <div className="xb-controls">
        <div className="pb-bugs">
          {(['buy', 'sell'] as const).map((s) => (
            <button key={s} type="button" className={side === s ? 'on' : ''} onClick={() => { setSide(s); reset(); }}>{s}</button>
          ))}
        </div>
        <label className="xb-qty">
          <input type="range" min={1} max={depth} value={size} onChange={(e) => { setQty(+e.target.value); reset(); }} />
          <span>{size} shares</span>
        </label>
        <button type="button" className="xb-send" onClick={send}>send market order</button>
      </div>
      <div className="xb-book">
        <div className="xb-col"><div className="xb-th">asks (sellers)</div>{[...ASKS].reverse().map(([p, q]) => row(p, q, ASKS.findIndex((a) => a[0] === p), side === 'buy'))}</div>
        <div className="xb-col"><div className="xb-th">bids (buyers)</div>{BIDS.map(([p, q], k) => row(p, q, k, side === 'sell'))}</div>
      </div>
      <p className="pb-foot">
        {step < 0
          ? 'A real snapshot of the engine’s book from a recorded run. Your order fills at the best price first, then walks to the next level.'
          : !done
            ? `Filling… ${filled} so far, best price first.`
            : `Filled all ${size} across ${taken.filter(Boolean).length} level${taken.filter(Boolean).length > 1 ? 's' : ''}, average ${px(avg)}, ${slip.toFixed(4)} away from the best price.`}
      </p>
    </div>
  );
}
