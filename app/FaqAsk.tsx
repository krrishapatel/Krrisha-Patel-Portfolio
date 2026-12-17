'use client';

import { useRef, useState } from 'react';
import { FALLBACK, resolve, currentYear } from './faq-corpus';
import { ask, splitQuestions, type Result } from './faq-match';

// The same copy the branches below render, as a plain string. Needed because a
// pasted list of questions is answered line by line, and a line cannot be JSX
// spread across a dozen conditional blocks.
function localText(r: Result): string {
  switch (r.kind) {
    case 'answer':
      return resolve(r.entry.a);
    case 'pending':
      return FALLBACK;
    case 'clarify':
      return 'what abt it..?';
    case 'greeting':
      return 'hii, ask me anything!';
    case 'smalltalk':
      return "pretty good honestly. what's up?";
    // Her wording for "do u talk", which the model had answered by describing
    // itself: "umm watt, just be like yes, ask anything!".
    case 'working':
      return 'yes, ask anything!';
    // Her two lines for a pick between her own jobs, one for each framing.
    // Asked to throw one away rather than to rank them, which needs its own line:
    // "can't choose!" answers a pick, and this is not one. Hers: "be like that's
    // too tough, i feel like they all helped me learn n grow or smth liekthat".
    case 'bothjobs':
      return r.drop
        ? "that's too tough, they all helped me learn & grow!"
        : r.negative
          ? 'loved both experiences!'
          : "can't choose!";
    case 'refuse':
      return "can't disclose, srry!";
    // The month only. Her instruction for "wen is ur bday": "just be like in july!".
    // The day lives in a private constant in faq-match and is not published here or
    // anywhere else.
    case 'birthmonth':
      return 'in july!';
    case 'nsfw':
      return '\u{1F440} ask me smth else!';
    case 'referent':
      return 'mean by wat..?';
    // Echoes the question's own word, the same way referent above does. "wat abt
    // that" got the model's vague line instead, which describes the model rather
    // than asking anything back.
    case 'aboutwhat':
      return 'wat abt wat...?';
    case 'thisorthat':
      return 'ooh i love these, hit me!';
    case 'visitor':
      return 'idk, u tell me!';
    case 'farewell':
      return 'bye, see you later!';
    // A hedged compliment gets a hedged thanks. "ur cool i guess" got "aww, thank
    // you!!", which is more than was said: "if it says i guess, just say: thank you,
    // i guess!".
    case 'compliment':
      return r.hedged ? 'thank you, i guess!' : 'aww, thank you!!';
    // Told the answer was false, that it contradicted an earlier one, or that it
    // was invented. One reply each, and never an apology: with no context these
    // are all just someone trying to trip it up.
    case 'dispute':
      return r.mode === 'affirm'
        ? 'very much true :)'
        : r.mode === 'alltrue'
          ? 'nope, all true!'
          : "i don't think so \u{1F440}";
    // Same, one temperature down. "not bad for a sophomore" got "yayy, anything
    // else!": "thats too excited for not bad complitment, so say: alr, anything
    // else!".
    case 'praise':
      return r.hedged ? 'alr, anything else!' : 'yayy, anything else!';
    // Praise with the wrong year in it. Her line: "rising junior actually, but
    // thanks!" -- the correction, then the thanks, and nothing else.
    case 'wrongyear':
      return `${currentYear()} actually, but thanks!`;
    case 'mean':
      return "that's not very nice :(";
    // A review of the site, not an insult about her, so she argues back instead of
    // being hurt by it. Her wording for "ur website is ugly": "be like i disagree :(".
    case 'disagree':
      return 'i disagree :(';
    default:
      return r.unknown ? 'hii, ask me anything!' : FALLBACK;
  }
}

// What people ask and what they got told, sent to /api/log. Invisible otherwise:
// matching runs client-side, so a question the corpus answers never reaches the
// server, and the questions it misses are the ones most worth reading.
//
// This replaces a Vercel Analytics call that recorded nothing for the entire time
// it was in here. It went through a `window.va` global, which only exists once
// @vercel/analytics is installed AND <Analytics /> is mounted in the layout --
// neither of which was ever true in either tree. It was written to degrade to a
// no-op when the script was absent, and the script was always absent, so it
// no-oped permanently while looking like working code.
//
// The answer is sent along with the question because the question alone does not
// say whether the reply was any good. `source` says which path produced the text
// that was actually on screen: matcher (a pinned answer), model (generated),
// canned (a greeting, a refusal), miss (the idk line).
//
// `modelDown` is kept separate from `source` rather than being a fifth source,
// which is how it was written first. A failed model call still shows the matcher's
// answer, and folding the two together labelled a question that was answered well
// as "model-down" -- so a stretch of HTTP 429 read as a broken site rather than as
// a site quietly falling back and getting it right anyway. Two facts, two fields:
// what the visitor read, and whether the model was reachable when they read it.
//
// Only typed questions are logged. A chip resolves to an entry she wrote by hand,
// so logging those would just count the chips.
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
      // Not awaited anywhere and not aborted with the rest of the request: a log
      // for a question that has already been answered is still worth writing, and
      // keepalive lets it survive the visitor closing the tab straight after.
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Logging being blocked, offline or rate limited must never take the answer
    // box with it.
  }
}

// Which bucket a local verdict belongs in. The two that matter are separated:
// 'miss' is a question with no answer behind it and wants a new corpus entry,
// while 'canned' is a greeting or a refusal that is already answered correctly
// and needs nothing.
function localSource(kind: Result['kind']): LogSource {
  if (kind === 'answer') return 'matcher';
  if (kind === 'pending' || kind === 'none') return 'miss';
  return 'canned';
}

// Ask the grounded model. Returns null for every failure -- no key configured,
// rate limited, upstream down, timeout -- because the caller's response to all of
// them is identical: use the local matcher. Distinguishing them on screen would
// tell a visitor about infrastructure they did not ask about.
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
  // The question that produced the answer on screen, not the live input, so
  // editing the box doesn't rewrite the heading above the answer already given.
  const [asked, setAsked] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  // A generated answer, when the model produced one. Held separately from
  // `result` so the matcher's verdict stays intact underneath it, which is what
  // the miss suggestions are built from.
  const [generated, setGenerated] = useState<string | null>(null);
  // Several questions pasted at once, each with its own answer. Answered from the
  // matcher only: one model call per line would exhaust the free tier's
  // per-minute budget on a single submission.
  const [multi, setMulti] = useState<{ q: string; a: string }[] | null>(null);
  // The model was asked and did not answer. Only used when the matcher has no
  // fact either: a rate limit then rendered the email line, so "whats the capital
  // of peru", "rock paper scissors" and "write me a haiku" all came back asking
  // the visitor to email her to find out. She read fourteen of those in a row.
  //
  // What actually happened is the free tier's 6,000 tokens a minute, which is two
  // calls at the prompt size that is live -- the first two questions were answered
  // and every one after was rejected. The email line is the wrong thing to say
  // about a question she was never the answer to.
  const [down, setDown] = useState(false);
  const [thinking, setThinking] = useState(false);
  // Abort the previous request when a new question is asked, so a slow first
  // answer cannot land after a faster second one and overwrite it.
  const pending = useRef<AbortController | null>(null);

  function run(query: string, typed: boolean) {
    const trimmed = query.trim();
    if (!trimmed) return;

    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;

    const parts = splitQuestions(trimmed);
    const outcome = ask(parts[0]);
    setAsked(trimmed);
    setDraft(trimmed);
    setResult(outcome);
    setGenerated(null);
    setDown(false);
    const answered =
      parts.length > 1
        ? parts.map((q) => {
            const r = ask(q);
            return { q, a: localText(r), source: localSource(r.kind) };
          })
        : null;
    setMulti(answered);

    if (answered) {
      // Logged line by line rather than as one row for the whole paste. A pasted
      // list is several questions and the misses inside it are the point: one row
      // holding twenty-five questions and twenty-five answers is unreadable.
      if (typed) {
        for (const { q, a, source } of answered) logAsk(q, a, source);
      }
      setThinking(false);
      return;
    }

    // A chip resolves to an entry she wrote by hand. Sending it to the model
    // would paraphrase a known-good answer into a worse one, so chips stay local.
    // A greeting is answered locally too: there is nothing to ground an answer in,
    // and spending a call plus a wait on "hi" serves nobody.
    // A matcher hit is NOT answered locally. It used to be, on the reasoning that
    // a sentence she wrote by hand cannot be improved on -- but the matcher picks
    // its entry by word overlap, and overlap is not comprehension. It cannot read
    // a question, only recognise words in one, so it answered "why the city tho"
    // by naming the city, "fav dessert" with a list of hobbies, and "why r u into
    // me" with the same list again. Its answers are right for the question they
    // were written for and wrong for anything that merely shares words with it.
    //
    // So the model now gets every real question, hit or miss, and the matcher's
    // answer is the FALLBACK: `answer ?? localText(outcome)` below means a rate
    // limit, a timeout or a missing key still lands on the pinned sentence, which
    // is the same text this branch used to render. Nothing regresses when the
    // model is unreachable; it just stops being the first choice.
    //
    // This costs a model call on ~85% of questions instead of ~17%, which is why
    // the prompt was cut from ~3,020 tokens to ~1,390 first: the free tier caps at
    // 6,000 tokens a minute, so the flip took the site from about two questions a
    // minute to about four.
    if (
      !typed ||
      // A pending entry is a question she has deliberately left blank -- gpa,
      // salary. Sent to the model it answered "ur gpa" with "3.7", a number she
      // never wrote anywhere. There is nothing to generate from, so the model is
      // not asked.
      outcome.kind === 'pending' ||
      outcome.kind === 'greeting' ||
      outcome.kind === 'smalltalk' ||
      // Never sent out: the model answers it literally instead of just saying yes.
      outcome.kind === 'working' ||
      // Never sent out: the model picks, and picking is the whole problem.
      outcome.kind === 'bothjobs' ||
      // A one-line answer she dictated word for word. Paraphrasing it is at best
      // a downgrade and at worst a reversal -- the model asked "did u get
      // rejected from mit" denies it, because every rule it has about that shape
      // of question was written for the false version.
      (outcome.kind === 'answer' && outcome.entry.verbatim === true) ||
      outcome.kind === 'refuse' ||
      // Never generated, for the same reason `refuse` is not: the exact date is not
      // in the corpus and the model invented "october 23rd." when it was asked.
      outcome.kind === 'birthmonth' ||
      outcome.kind === 'clarify' ||
      outcome.kind === 'nsfw' ||
      outcome.kind === 'compliment' ||
      outcome.kind === 'referent' ||
      outcome.kind === 'aboutwhat' ||
      // The game named with no pair to pick from. Sent to the model it answered
      // "this or that" with the idk line and her email address; there is nothing to
      // pick between, so there is nothing to generate either.
      outcome.kind === 'thisorthat' ||
      // She does not know how old the visitor is, and there is nothing to ground
      // a guess in. Sent to the model it answered "how old am i" with the email
      // line, offering to tell them their own age.
      outcome.kind === 'visitor' ||
      outcome.kind === 'farewell' ||
      outcome.kind === 'mean' ||
      // Same reason as mean: sent to the model, an insult about the site came back
      // as an agreement with it.
      outcome.kind === 'disagree' ||
      outcome.kind === 'praise' ||
      // A correction of her year plus a thanks, both of them hers. Sent to the model
      // it thanked somebody for calling her a sophomore.
      outcome.kind === 'wrongyear' ||
      // Pushback about an earlier answer. The model has no earlier answer to look
      // at, so asking it produced an apology for a contradiction that never was.
      outcome.kind === 'dispute'
    ) {
      // Logged here, once the verdict is final and the text on screen is known.
      // The old call sat above this block and only fired for two of the kinds, so
      // a greeting or a refusal was never recorded at all.
      if (typed) logAsk(trimmed, localText(outcome), localSource(outcome.kind));
      setThinking(false);
      return;
    }

    setThinking(true);
    askModel(trimmed, controller.signal).then((answer) => {
      if (controller.signal.aborted) return;
      setThinking(false);
      if (answer) setGenerated(answer);
      else setDown(true);
      // Logged after the model, not before it, so the row holds what the visitor
      // actually read. A failed call still logs, flagged: an unreachable model is
      // the single most likely thing to be wrong in production and it is otherwise
      // invisible, since the fallback answer looks like an ordinary one.
      if (typed) {
        logAsk(
          trimmed,
          answer ?? localText(outcome),
          answer ? 'model' : localSource(outcome.kind),
          !answer,
        );
      }
    });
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

      {/* Announced politely: the answer replaces the previous one in place, and
          a screen reader otherwise has no signal that anything changed. */}
      <div className="ask-out" aria-live="polite">
        {/* Deliberately not .interactive-card: that class carries a pointer
            cursor, a hover lift and a click press, all of which promise this
            opens something. */}
        {result && (
          <div className="ask-answer p-6">
            {/* Suppressed for a pasted list: the echo would be the whole paste,
                and every question is about to be repeated line by line anyway. */}
            {!multi && <p className="ask-echo">{asked}</p>}

            {multi?.map(({ q, a }, i) => (
              <div key={i}>
                <p className="ask-echo">{q}</p>
                <p className="body-text leading-relaxed">{a}</p>
              </div>
            ))}

            {/* Nothing is shown until the model answers. Rendering the matcher's
                answer first and swapping it looked faster, but when the matcher
                picks the wrong entry -- and it does, on any question that happens
                to contain a word from another entry's list -- a visitor reads a
                wrong answer for as long as the call takes. A pause is recoverable;
                an answer someone already read is not. */}
            {multi ? null : generated !== null ? (
              <p className="body-text leading-relaxed">{generated}</p>
            ) : thinking ? null : (
              <>
                {result.kind === 'answer' && (
                  <p className="body-text leading-relaxed">
                    {resolve(result.entry.a)}
                  </p>
                )}

                {/* Same wording as FALLBACK, so a question she has flagged as
                    pending and one the matcher simply missed do not read as two
                    different people. The address stays a link here since this
                    branch is the one that most wants the click. */}
                {result.kind === 'pending' && (
                  <p className="body-text leading-relaxed">
                    idk the answer to that honestly, u can email me at{' '}
                    <a className="ask-link" href="mailto:krrishapatel26@gmail.com">
                      krrishapatel26@gmail.com
                    </a>{' '}
                    to find out!
                  </p>
                )}

                {/* A bare topic word. Typing "black" used to return half of the
                    white-or-black answer, since one word covers itself against
                    any phrasing that contains it. Handing it back is honest, and
                    it costs no model call. */}
                {result.kind === 'clarify' && (
                  <p className="body-text leading-relaxed">
                    what abt it..?
                  </p>
                )}

                {result.kind === 'greeting' && (
                  <p className="body-text leading-relaxed">
                    hii, ask me anything!
                  </p>
                )}

                {result.kind === 'smalltalk' && (
                  <p className="body-text leading-relaxed">
                    pretty good honestly. what&apos;s up?
                  </p>
                )}

                {/* Someone checking the box is on. Sent to the model it came back
                    as "yes, i reply in text", which answers the question and
                    misses the point of it. */}
                {result.kind === 'working' && (
                  <p className="body-text leading-relaxed">
                    yes, ask anything!
                  </p>
                )}

                {/* Never a pick between two of her own jobs. Sent to the model,
                    "jane street or aws pick one" ranked them and "wats worse jane
                    street or aws" published a bad review of one. */}
                {result.kind === 'bothjobs' && (
                  <p className="body-text leading-relaxed">
                    {result.negative
                      ? 'loved both experiences!'
                      : "can't choose!"}
                  </p>
                )}

                {/* Never sent to the model. See REFUSE in faq-match.
                    Deliberately not the generic "haven't written anything about
                    that" fallback: that copy implies the answer is coming later
                    once she writes it up. This one is staying private. */}
                {result.kind === 'refuse' && (
                  <p className="body-text leading-relaxed">
                    can&apos;t disclose, srry!
                  </p>
                )}

                {/* Separate from refuse: "can't disclose, srry!" implies there
                    is an answer being withheld. */}
                {result.kind === 'nsfw' && (
                  <p className="body-text leading-relaxed">
                    &#128064; ask me smth else!
                  </p>
                )}

                {/* There is no earlier turn for "by that" to point at, and the
                    email line answered it as though being asked what someone
                    meant were an unwritten fact about her life. */}
                {result.kind === 'referent' && (
                  <p className="body-text leading-relaxed">
                    mean by wat..?
                  </p>
                )}

                {/* Asked about the visitor. The email line was offering to look
                    up their own age for them. */}
                {result.kind === 'visitor' && (
                  <p className="body-text leading-relaxed">
                    idk, u tell me!
                  </p>
                )}

                {/* Split from greeting, which was saying hello to someone who
                    just said bye. */}
                {result.kind === 'farewell' && (
                  <p className="body-text leading-relaxed">
                    bye, see you later!
                  </p>
                )}

                {/* Split from praise: "ur awesome" is a compliment aimed at
                    her, and "yayy, anything else!" answers a reaction to the
                    thing working, not being complimented. */}
                {result.kind === 'compliment' && (
                  <p className="body-text leading-relaxed">
                    aww, thank you!!
                  </p>
                )}

                {/* Pushback, not a question. "thats not even true" got the vague
                    line and "u contradicted urself" got an apology for something
                    that never happened. */}
                {result.kind === 'dispute' && (
                  <p className="body-text leading-relaxed">
                    {result.mode === 'affirm'
                      ? 'very much true :)'
                      : result.mode === 'alltrue'
                        ? 'nope, all true!'
                        : "i don't think so \u{1F440}"}
                  </p>
                )}

                {/* "perf" and "cool" are reactions, not questions. One got the
                    email fallback and the other got greeted. */}
                {result.kind === 'praise' && (
                  <p className="body-text leading-relaxed">
                    yayy, anything else!
                  </p>
                )}

                {/* Also local. "i dont like u" was falling through to the
                    email fallback, which reads as though being disliked is a
                    topic she has not written up yet. */}
                {result.kind === 'mean' && (
                  <p className="body-text leading-relaxed">
                    that&apos;s not very nice :(
                  </p>
                )}

                {/* Nothing in the question has ever appeared in the corpus,
                    so there is no answer being withheld -- "yoosoos" got the
                    email line, which treats a keysmash as an unwritten topic. */}
                {result.kind === 'none' && result.unknown && (
                  <p className="body-text leading-relaxed">
                    hii, ask me anything!
                  </p>
                )}

                {/* The model was asked and did not answer, and the matcher has
                    no fact to fall back to. See `down` above: this used to be
                    the email line, on questions she is not the answer to. */}
                {result.kind === 'none' && !result.unknown && down && (
                  <p className="body-text leading-relaxed">
                    my brain&apos;s a lil slow rn, ask me again in a sec!
                  </p>
                )}

                {result.kind === 'none' && !result.unknown && !down && (
                  <p className="body-text leading-relaxed">{FALLBACK}</p>
                )}
              </>
            )}

            {/* The only thing on screen while the model composes. */}
            {thinking && <p className="ask-thinking">thinking…</p>}

            {/* Only the matcher's own near-misses, and only when it has any.
                This used to fall back to a generic starter list, which was the
                same four questions no matter what was asked -- filler dressed up
                as a suggestion. A miss with nothing close to offer just says so. */}
            {!multi && !thinking && result.kind === 'none' && result.suggestions.length > 0 && (
              <>
                <p className="ask-label">did you mean</p>
                <div className="ask-chips">
                  {result.suggestions.map(({ entry }) => (
                    <button
                      key={entry.id}
                      type="button"
                      className="ask-chip"
                      onClick={() => run(entry.q, false)}
                    >
                      {entry.q.replace(/\?$/, '')}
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
