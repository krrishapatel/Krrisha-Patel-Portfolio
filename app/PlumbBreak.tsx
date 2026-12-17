'use client';

import { useState } from 'react';

// "Break Plumb yourself": pick one of the four bugs planted in the engine and see
// whether the output still looks right, and where the harness catches it. It
// replays recorded results (README table and reports/layers-cpu-capital.json);
// nothing runs live. Errors are relative to a float64 run, layer 0, isolated mode.
const CLEAN: [string, number, number][] = [
  ['embed', 0, 0],
  ['input_norm', 1.31e-7, 2.62e-8],
  ['q_proj', 3.62e-8, 1.62e-6],
  ['k_proj', 5.72e-8, 1.43e-6],
  ['v_proj', 1.23e-7, 4.25e-7],
  ['attn_context', 3.2e-6, 1.39e-5],
  ['attn', 7.4e-7, 2.56e-6],
  ['post_norm', 1.18e-6, 4.85e-6],
  ['mlp', 1.3e-6, 3.11e-6],
  ['out', 1.32e-6, 3.1e-6],
];

type Bug = { id: string; label: string; detail: string; tokyo: boolean; failsAt: string | null };
const BUGS: Bug[] = [
  { id: 'none', label: 'no bug', detail: 'The engine as shipped.', tokyo: true, failsAt: null },
  { id: 'rope', label: 'RoPE pairs', detail: 'RoPE rotates neighbor pairs (0,1), (2,3) instead of halves (0,32), (1,33).', tokyo: false, failsAt: 'attn_context' },
  { id: 'offbyone', label: 'off by one', detail: 'The attention loop reads one token ahead.', tokyo: true, failsAt: 'attn_context' },
  { id: 'bias', label: 'missing bias', detail: 'Forgot the bias on the query projection.', tokyo: false, failsAt: 'q_proj' },
  { id: 'eps', label: 'wrong epsilon', detail: 'RMSNorm epsilon is 1e-5 instead of the model’s 1e-6.', tokyo: true, failsAt: 'input_norm' },
];

const fmt = (x: number) => (x === 0 ? '0' : x.toExponential(1).replace('e-', 'e-').replace('+', ''));

export default function PlumbBreak() {
  const [bug, setBug] = useState<Bug>(BUGS[0]);
  const failIdx = bug.failsAt ? CLEAN.findIndex((c) => c[0] === bug.failsAt) : -1;

  return (
    <div className="pb">
      <div className="pb-head">break plumb yourself</div>
      <div className="pb-bugs" role="radiogroup" aria-label="Planted bug">
        {BUGS.map((b) => (
          <button key={b.id} type="button" role="radio" aria-checked={bug.id === b.id} className={bug.id === b.id ? 'on' : ''} onClick={() => setBug(b)}>
            {b.label}
          </button>
        ))}
      </div>
      <p className="pb-detail">{bug.detail}</p>

      <div className="pb-output">
        <span className="pb-prompt">The capital of France is Paris, and the capital of Japan is</span>
        <span className={`pb-token ${bug.tokyo ? 'ok' : 'bad'}`}>{bug.tokyo ? ' Tokyo' : ' (not Tokyo)'}</span>
        <span className={`pb-verdict ${bug.tokyo ? 'ok' : 'bad'}`}>{bug.tokyo ? 'output looks right' : 'output is wrong'}</span>
      </div>

      <div className="pb-table" role="table" aria-label="Harness checkpoints, layer 0">
        <div className="pb-row pb-th" role="row"><span>layer 0 checkpoint</span><span>plumb error</span><span>limit</span><span /></div>
        {CLEAN.map(([name, err, torch], i) => {
          const fail = i === failIdx;
          const after = failIdx >= 0 && i > failIdx;
          return (
            <div key={name} role="row" className={`pb-row ${fail ? 'fail' : ''} ${after ? 'after' : ''}`}>
              <span>{name}</span>
              <span>{fail ? '1e-2 to 1' : after ? '·' : fmt(err)}</span>
              <span>{after ? '·' : fmt(Math.max(torch * 4, 1e-6))}</span>
              <span className="pb-dot" aria-label={fail ? 'fails' : after ? 'after the failure' : 'passes'}>{fail ? 'fails' : after ? '' : '✓'}</span>
            </div>
          );
        })}
      </div>
      <p className="pb-foot">
        {bug.failsAt
          ? bug.tokyo
            ? `The answer is still right, so a test on the output would pass. The harness names the exact step: layers.0.${bug.failsAt}.`
            : `This one breaks the answer too, and the harness points at layers.0.${bug.failsAt}.`
          : 'Every checkpoint is within 4x of PyTorch float32’s own error (or 1e-6, whichever is larger). Recorded runs, nothing live.'}
      </p>
    </div>
  );
}
