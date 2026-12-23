'use client';

import { useRef, useState } from 'react';
import type { MatchResponse, PublicResult } from './api/match/types';

type LogSource = 'matcher' | 'model' | 'canned' | 'miss';

function logAsk(
  question: string,
  answer: string,
  source: LogSource,
  modelDown = false,
) {
  try {
    void fetch('/api/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, answer, source, modelDown }),
      keepalive: true,
    }).catch(() => {});
  } catch {
  }
}

async function matchQuestion(
  question: string,
  signal: AbortSignal,
): Promise<MatchResponse | null> {
  try {
    const res = await fetch('/api/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
      signal,
    });
    return res.ok ? ((await res.json()) as MatchResponse) : null;
  } catch {
    return null;
  }
}

async function askModel(question: string, signal: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
      signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.answer === 'string' && data.answer.trim()
      ? data.answer.trim()
      : null;
  } catch {
    return null;
  }
}

export default function FaqAsk() {
  const [draft, setDraft] = useState('');
  const [asked, setAsked] = useState('');
  const [result, setResult] = useState<PublicResult | null>(null);
  const [local, setLocal] = useState('');
  const [generated, setGenerated] = useState<string | null>(null);
  const [multi, setMulti] = useState<{ q: string; a: string }[] | null>(null);
  const [down, setDown] = useState(false);
  const [thinking, setThinking] = useState(false);
  const pending = useRef<AbortController | null>(null);

  async function run(query: string, typed: boolean) {
    const trimmed = query.trim();
    if (!trimmed) return;

    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;

    setAsked(trimmed);
    setDraft(trimmed);
    setResult({ kind: 'none', unknown: false, suggestions: [] });
    setLocal('');
    setGenerated(null);
    setMulti(null);
    setDown(false);
    setThinking(true);

    const match = await matchQuestion(trimmed, controller.signal);
    if (controller.signal.aborted) return;
    if (!match) {
      setThinking(false);
      setDown(true);
      return;
    }

    if (match.many) {
      setMulti(match.many.map(({ q, a }) => ({ q, a })));
      if (typed) {
        for (const { q, a, source } of match.many) logAsk(q, a, source);
      }
      setThinking(false);
      return;
    }

    setResult(match.result);
    setLocal(match.text);

    if (!typed || match.final) {
      if (typed) logAsk(trimmed, match.text, match.source);
      setThinking(false);
      return;
    }

    const answer = await askModel(trimmed, controller.signal);
    if (controller.signal.aborted) return;
    setThinking(false);
    if (answer) setGenerated(answer);
    else setDown(true);
    if (typed) {
      logAsk(
        trimmed,
        answer ?? match.text,
        answer ? 'model' : match.source,
        !answer,
      );
    }
  }

  return (
    <div className="ask-block">
      <div className="ask-rule" />

      <h3 className="section-heading text-2xl mb-2">ask me anything else</h3>
      <p className="body-text ask-sub">
        an ai assistant i trained on my own answers!
      </p>

      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          run(draft, true);
        }}
      >
        <input
          className="ask-input"
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="ask anything!"
          aria-label="ask a question"
          autoComplete="off"
          spellCheck={false}
        />
        <button className="ask-send" type="submit" disabled={!draft.trim()}>
          ask
        </button>
      </form>

      <div className="ask-out" aria-live="polite">
        {result && (
          <div className="ask-answer p-6">
            {!multi && <p className="ask-echo">{asked}</p>}

            {multi?.map(({ q, a }, i) => (
              <div key={i}>
                <p className="ask-echo">{q}</p>
                <p className="body-text leading-relaxed">{a}</p>
              </div>
            ))}

            {multi ? null : generated !== null ? (
              <p className="body-text leading-relaxed">{generated}</p>
            ) : thinking ? null : (
              <>
                {result.kind === 'pending' ? (
                  <p className="body-text leading-relaxed">
                    idk the answer to that honestly, u can email me at{' '}
                    <a className="ask-link" href="mailto:krrishapatel26@gmail.com">
                      krrishapatel26@gmail.com
                    </a>{' '}
                    to find out!
                  </p>
                ) : result.kind === 'none' && !result.unknown && down ? (
                  <p className="body-text leading-relaxed">
                    my brain&apos;s a lil slow rn, ask me again in a sec!
                  </p>
                ) : (
                  <p className="body-text leading-relaxed">{local}</p>
                )}
              </>
            )}

            {thinking && <p className="ask-thinking">thinking…</p>}

            {!multi && !thinking && result.kind === 'none' && result.suggestions.length > 0 && (
              <>
                <p className="ask-label">did you mean</p>
                <div className="ask-chips">
                  {result.suggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="ask-chip"
                      onClick={() => run(s.q, false)}
                    >
                      {s.q.replace(/\?$/, '')}
                    </button>
                  ))}
                </div>
              </>
            )}

          </div>
        )}
      </div>
    </div>
  );
}
