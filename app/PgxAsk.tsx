'use client';

import { useState } from 'react';

// "Three answers": ask the sample record about a drug and get one of the tool's
// three outcomes. Output lines are the tool's own wording (README examples and the
// no-pair template in evaluate.py); nothing runs live.
const Q = [
  {
    drug: 'clopidogrel', label: 'GUIDANCE', tone: 'ok', exit: 0,
    line: "CYP2C19 diplotype *1/*2. PharmCAT assigned phenotype 'Intermediate Metabolizer'. CPIC publishes guidance for pair CYP2C19-clopidogrel; the guideline itself is at cpicpgx.org and is not reproduced here.",
    why: 'The gene was fully covered, so it gives a real answer and points to the guideline.',
  },
  {
    drug: 'amoxicillin', label: 'NO CPIC PAIR', tone: 'mid', exit: 0,
    line: "This reference table lists no CPIC gene-drug pair for 'amoxicillin'. The table is a curated subset of CPIC's pairs, so this states only that 'amoxicillin' is absent from it.",
    why: 'An answer too, but a narrow one: it says only what the table lacks.',
  },
  {
    drug: 'codeine', label: 'CANNOT ASSESS', tone: 'bad', exit: 2,
    line: "Cannot assess CYP2D6 for pair CYP2D6-codeine: the stored coverage state is 'not_covered', so this gene's genotype is unknown. That is missing data, not absence of an interaction.",
    why: 'A 23andMe file barely covers CYP2D6. Other tools would assume normal here. This one refuses to guess.',
  },
] as const;

export default function PgxAsk() {
  const [i, setI] = useState<number | null>(null);
  const q = i === null ? null : Q[i];
  return (
    <div className="pb">
      <div className="pb-head">ask the sample record</div>
      <div className="pb-bugs">
        {Q.map((x, k) => (
          <button key={x.drug} type="button" className={i === k ? 'on' : ''} onClick={() => setI(k)}>{x.drug}</button>
        ))}
      </div>
      <div className="pb-output" style={{ marginTop: '0.8rem', minHeight: '6.5rem' }}>
        <span className="pb-prompt">$ pgx query --drug {q ? q.drug : '…'}</span>
        {q && (
          <>
            <span style={{ display: 'block', marginTop: '0.4rem' }}>
              <span className={`pgx-tag ${q.tone}`}>[{q.label}]</span> {q.line}
            </span>
            <span className="pb-prompt" style={{ display: 'block', marginTop: '0.4rem' }}>exit {q.exit}</span>
          </>
        )}
      </div>
      <p className="pb-foot">{q ? q.why : 'Pick a drug. Three outcomes, and they never collapse into one.'}</p>
    </div>
  );
}
