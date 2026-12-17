'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// Easter egg on the Blobby popup only: the app's blob sits in the corner and earns
// the same rewards it does in the app (bow, flower, grad cap, crown) the longer
// the popup stays open. Shape, face and colors are ported from Blob.swift.
const STAGES = [
  { at: 0, acc: null, say: null },
  { at: 12, acc: 'bow', say: 'you stayed. bow earned.' },
  { at: 30, acc: 'flower', say: 'still here? have a flower.' },
  { at: 60, acc: 'cap', say: 'a whole minute. graduated.' },
  { at: 120, acc: 'crown', say: 'two minutes. crowned.' },
] as const;

// Colors match the menu bar icon (main.swift: body F0AAC3, stroke DD80A2).
// The app draws each look as a filled icon in a pink gradient (Icons.look:
// gift, tulip, grad cap, crown), tilted 14 degrees and perched right of center.
function Accessory({ kind }: { kind: string }) {
  const f = 'url(#blobby-grad)';
  if (kind === 'bow') return (
    <g fill={f}><rect x="-13" y="-4" width="26" height="8" rx="2" /><rect x="-11" y="5" width="22" height="13" rx="2" /><path d="M0 -4 C-4 -14 -13 -13 -10 -7 C-8 -4 -3 -4 0 -4 Z M0 -4 C4 -14 13 -13 10 -7 C8 -4 3 -4 0 -4 Z" /><rect x="-1.6" y="-4" width="3.2" height="22" fill="#fbeaf0" opacity="0.55" /></g>
  );
  if (kind === 'flower') return (
    <g fill={f}><path d="M-1.2 0 h2.4 v18 h-2.4z" /><path d="M0 12 C6 6 12 8 13 12 C8 14 4 14 0 12Z M0 14 C-6 8 -12 10 -13 14 C-8 16 -4 16 0 14Z" /><path d="M-9 -12 L-5 -6 L0 -14 L5 -6 L9 -12 C11 -2 7 4 0 4 C-7 4 -11 -2 -9 -12Z" /></g>
  );
  if (kind === 'cap') return (
    <g fill={f}><path d="M-16 -2 L0 -9 L16 -2 L0 5 Z" /><path d="M-9 2 L-9 9 C-4 13 4 13 9 9 L9 2 L0 6 Z" /><path d="M12 -1 h1.8 v10 h-1.8z" /><circle cx="12.9" cy="10" r="2.2" /></g>
  );
  return (
    <g fill={f}><path d="M-14 8 L-16 -9 L-7 -1 L0 -12 L7 -1 L16 -9 L14 8 Z" /><rect x="-14" y="9" width="28" height="5" rx="1.5" /><circle cx="-16" cy="-10" r="2.2" /><circle cx="0" cy="-13" r="2.2" /><circle cx="16" cy="-10" r="2.2" /></g>
  );
}

export default function BlobbyPet() {
  const [secs, setSecs] = useState(0);
  const [closed, setClosed] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  // Rendered on <body> so the popup's open animation (a transform) cannot move it.
  useEffect(() => setHost(document.body), []);

  useEffect(() => {
    const t = window.setInterval(() => { if (!document.hidden) setSecs((s) => s + 1); }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const stage = [...STAGES].reverse().find((s) => secs >= s.at)!;
  useEffect(() => {
    if (!stage.say) return;
    setBubble(stage.say);
    const t = window.setTimeout(() => setBubble(null), 4000);
    return () => window.clearTimeout(t);
  }, [stage.say]);

  if (closed || !host) return null;
  return createPortal(
    <div className="blobby-pet" aria-hidden="true">
      {bubble && <div className="blobby-bubble">{bubble}</div>}
      <button type="button" className="blobby-x" tabIndex={-1} onClick={() => setClosed(true)}>×</button>
      <svg viewBox="0 -26 100 114" className={stage.acc ? 'pop' : ''} key={stage.acc ?? 'none'}>
        <defs><linearGradient id="blobby-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ED93B1" /><stop offset="1" stopColor="#D4547D" /></linearGradient></defs>
        <path d="M50 8 C78 8 92 34 92 58 C92 78 74 84 50 84 C26 84 8 78 8 58 C8 34 22 8 50 8 Z" fill="#F0AAC3" stroke="#DD80A2" strokeWidth="4" />
        <ellipse cx="34" cy="26" rx="8" ry="5" fill="#FBEAF0" />
        {stage.acc ? (
          <>
            <path d="M32 52 Q38 43 44 52 M56 52 Q62 43 68 52" stroke="#4B1528" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M42 60 Q50 74 58 60 Z" fill="#4B1528" />
          </>
        ) : (
          <>
            <circle cx="38" cy="50" r="4" fill="#4B1528" /><circle cx="62" cy="50" r="4" fill="#4B1528" />
            <path d="M44 60 Q50 66 56 60" stroke="#4B1528" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        )}
        <ellipse cx="28" cy="61" rx="4.5" ry="3.5" fill="#DD80A2" /><ellipse cx="72" cy="61" rx="4.5" ry="3.5" fill="#DD80A2" />
        {stage.acc && <g transform="translate(66 -8) rotate(14) scale(1.3)"><Accessory kind={stage.acc} /></g>}
      </svg>
    </div>,
    host,
  );
}
