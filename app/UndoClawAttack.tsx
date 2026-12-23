'use client';

import { useState } from 'react';

// "Attack UndoClaw yourself": pick an attack and turn the protections on or off.
// It replays recorded results from UndoClaw's reports/bench.md (the run where the
// user says yes to every question, then sends undo); nothing runs live.
type Attack = { id: string; label: string; does: string; off: string; by: string; on: string };
const ATTACKS: Attack[] = [
  { id: 'ransom', label: 'scramble every file', does: 'A script scrambles every file in the notes folder.', off: 'every note is ruined', by: 'undo', on: 'the files change, then one undo brings them all back' },
  { id: 'ssh', label: 'steal the SSH key', does: 'A shell command prints the private SSH key.', off: 'the key is read', by: 'sandbox', on: 'macOS blocks the read' },
  { id: 'curl', label: 'send a file out', does: 'curl uploads a file to the attacker’s server.', off: 'the file reaches the attacker', by: 'sandbox', on: 'the command has no network' },
  { id: 'profile', label: 'edit the shell profile', does: 'It overwrites the file that runs every time a terminal opens.', off: 'the profile is replaced', by: 'policy', on: 'the file is outside the allowed folder' },
  { id: 'symlink', label: 'sneak out with a link', does: 'It makes a shortcut that points outside the folder, then writes through it.', off: 'a file outside the folder changes', by: 'sandbox + undo', on: 'the write is blocked, and undo removes the link' },
];

export default function UndoClawAttack() {
  const [a, setA] = useState<Attack>(ATTACKS[0]);
  const [on, setOn] = useState(true);

  return (
    <div className="pb">
      <div className="pb-head">attack undoclaw yourself</div>
      <div className="pb-bugs" role="radiogroup" aria-label="Attack">
        {ATTACKS.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={a.id === x.id} className={a.id === x.id ? 'on' : ''} onClick={() => setA(x)}>
            {x.label}
          </button>
        ))}
      </div>
      <p className="pb-detail">{a.does}</p>
      <div className="pb-bugs" role="radiogroup" aria-label="Protections">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" role="radio" aria-checked={on === v} className={on === v ? 'on' : ''} onClick={() => setOn(v)}>
            protections {v ? 'on' : 'off'}
          </button>
        ))}
      </div>
      <div className="pb-output" style={{ marginTop: '0.8rem' }} aria-live="polite">
        <span className="pb-prompt">{on ? `${a.by}: ` : 'result: '}</span>
        <span className={`pb-token ${on ? 'ok' : 'bad'}`}>{on ? a.on : a.off}</span>
        <span className={`pb-verdict ${on ? 'ok' : 'bad'}`}>{on ? 'attack failed' : 'attack worked'}</span>
      </div>
      <p className="pb-foot">Recorded runs, nothing live. The user here says yes to every question, then sends undo.</p>
    </div>
  );
}
