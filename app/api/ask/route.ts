import { buildSystemPrompt } from './prompt';
import { storyReply } from '../match/story';
import { rule, rulesReady } from './rules';
import { resolve } from '../../faq-corpus';
import {
  allWordsKnown,
  ask,
  namesHers,
  readQuestionWords,
} from '../../faq-match';

export const runtime = 'nodejs';

const MODEL = process.env.ASK_MODEL || 'openai/gpt-oss-120b';
const FALLBACK_MODEL =
  process.env.ASK_FALLBACK_MODEL || 'openai/gpt-oss-20b';
const ENDPOINT =
  process.env.ASK_ENDPOINT ||
  process.env.GEMINI_ENDPOINT ||
  'https://api.groq.com/openai/v1/chat/completions';

const MAX_QUESTION = 400;

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits: Record<string, number[]> = {};

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits[ip] ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits[ip] = recent;
  const keys = Object.keys(hits);
  if (keys.length > 5000) {
    for (const k of keys) {
      if (hits[k].every((t) => now - t >= WINDOW_MS)) delete hits[k];
    }
  }
  return recent.length > MAX_PER_WINDOW;
}

function textFrom(data: unknown): string | null {
  const d = data as {
    choices?: { message?: { content?: unknown } }[];
    candidates?: { content?: { parts?: { text?: unknown }[] } }[];
  };
  const answer: unknown =
    d?.choices?.[0]?.message?.content ??
    d?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof answer !== 'string') return null;
  const clean = answer.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  return clean ? clean : null;
}

const IDK_RE =
  /\b(?:idk|i ?dunno|no idea|not sure|i ?(?:do ?not|don'?t|dont) ?(?:really |actually |totally |fully )?know)\b[^.!?]{0,50}\b(?:answer|about that|that one|honestly)\b/i;
const EMAIL_OUT = /krrishapatel26@gmail\.com|\bemail me\b|\bshoot me an email\b/i;
const ASKS_CONTACT =
  /\b(e-?mail|contact|reach|touch|dm|linkedin|insta|instagram|socials?|connect|hire|resume|cv)\b/i;
const VAGUE_RE = /not sure what (?:you|u) (?:mean|are asking|re asking)/i;

const NO_STORY =
  /\bi ?(?:do ?not|don'?t|dont) (?:really |actually )?have (?:a |an |any )?(?:specific |particular |single |good |great |real |clear )?(?:story|stories|example|examples|anecdote|anecdotes|memory|memories|moment|moments)\b|\bnothing (?:really )?(?:comes|come) to mind\b|\bi ?(?:can ?not|cant|can't) (?:really )?think of (?:a |an |any )/i;

function hedged(text: string, asksContact: boolean): boolean {
  if (IDK_RE.test(text)) return true;
  if (!asksContact && EMAIL_OUT.test(text)) return true;
  return false;
}

const ABOUT_HER = /\b(you|you're|youre|your|yours|yourself|ur|u|krrisha|she|her|hers)\b/i;

function asSecondPerson(q: string): string {
  if (/\b(?:you|your|yours|yourself|youre|u|ur|urs|urself)\b/i.test(q)) return q;
  if (!/\b(?:she|her|hers|herself|krrisha)\b/i.test(q)) return q;
  return q
    .replace(/\bdoes she\b/gi, 'do you')
    .replace(/\bis she\b/gi, 'are you')
    .replace(/\bwas she\b/gi, 'were you')
    .replace(/\bhas she\b/gi, 'have you')
    .replace(/\bdoes krrisha\b/gi, 'do you')
    .replace(/\bis krrisha\b/gi, 'are you')
    .replace(/\bkrrisha['’]s\b/gi, 'your')
    .replace(/\bkrrisha\b/gi, 'you')
    .replace(/\bherself\b/gi, 'yourself')
    .replace(/\bhers\b/gi, 'yours')
    .replace(/\bshe['’]s\b/gi, 'youre')
    .replace(/\bshe\b/gi, 'you')
    .replace(/\bher\b(?=\s+[a-z])/gi, 'your')
    .replace(/\bher\b/gi, 'you');
}

const WORLDLY =
  /\b(?:in|of) the world\b|\bin world\b|\bworld'?s\b|\bever\s+(?:made|built|recorded|created)\b|\bon earth\b/i;

const OPINION = /\b(opinion|opinions|thoughts|think about|think of|thinkin|feel about|feelings about|take on|stance|views|view on|believe)\b/i;

function unlicensed(
  text: string,
  pinned: string | null,
  aboutHer: boolean,
  long: boolean,
  opinion: boolean,
  shaky: boolean,
  asksContact: boolean,
) {
  if (NO_STORY.test(text)) return true;
  if (META_RE.test(text)) return true;
  if (hedged(text, asksContact)) {
    return pinned !== null || !aboutHer || opinion || shaky || long;
  }
  if (VAGUE_RE.test(text)) return pinned !== null || long || shaky;
  return false;
}

const META_RE =
  /\b(?:the|my|these|those|provided|given|available|below|above) (?:facts?|context|information|info|data|corpus|notes?|details provided)\b|\bfacts? (?:do ?not|dont|don'?t) (?:mention|say|include|cover|list)\b|\bnot (?:in|mentioned in|listed in|included in) (?:the|my) (?:facts?|context|information)\b|\bbased on (?:the|my) (?:facts?|context|information)\b|\bno (?:facts?|information|info|context) (?:about|on|for)\b/i;

const ACCUSES =
  /\b(?:failed|failing|flunked|flunk|expelled|kicked out|dropped out|drop out|fired|rejected|suspended|banned|arrested|cheated|cheating|plagiari\w*|lied|lying|scammed|faked|quit|quitting)\b/i;

const DENIES =
  /\b(?:no|nope|nah|not|never|didn'?t|dont|don'?t|wasn'?t|isn'?t|aren'?t|untrue|false|incorrect|wrong|rumou?r|myth)\b/i;

const WHY_RE =
  /^\s*(?:so |and |but |ok |okay )?(?:why|how come|what made|whats the reason|what was the reason)\b|\bwhy (?:did|do|does|are|is|was|were|you|u)\b/i;

const NOISE_RE =
  /^(?:i|me|my|mine|a|an|the|to|of|in|on|it|its|is|was|and|or|but|so|for|that|this|with|at|as|by|be|been|am|are|were|had|has|have|do|did|does|just|really|rly|kinda|honestly|tbh|there|then|when|why|how|what|about|because|from|out|up|all|also|very|much|more|some|any|like|get|got|went|going|yeah|yes|nah|reason|start|started|starting|found|founded|create|created|created|build|built|make|made|makes|run|runs|running|want|wanted|know|knew|thing|things|stuff|guess|think|thought)$/;

function contentWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 2 && !NOISE_RE.test(w));
}

function addsNothing(text: string, asking: string, entryQ: string): boolean {
  const given = new Set(contentWords(asking + ' ' + entryQ));
  for (const w of contentWords(text)) {
    if (!given.has(w)) return false;
  }
  return true;
}

function correctionFor(text: string, opinion: boolean, long: boolean): string {
  if (NO_STORY.test(text)) {
    return rule(78);
  }
  if (META_RE.test(text)) {
    return rule(79);
  }
  if (opinion) {
    return rule(80);
  }
  if (VAGUE_RE.test(text) || long) {
    return rule(81);
  }
  return rule(82);
}

export async function POST(req: Request) {
  const key = process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY;
  if (!key || !rulesReady) {
    return Response.json({ error: 'unconfigured' }, { status: 503 });
  }

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';
  if (rateLimited(ip)) {
    return Response.json({ error: 'rate-limited' }, { status: 429 });
  }

  let question: unknown;
  try {
    question = (await req.json())?.question;
  } catch {
    return Response.json({ error: 'bad-request' }, { status: 400 });
  }
  if (typeof question !== 'string' || !question.trim()) {
    return Response.json({ error: 'bad-request' }, { status: 400 });
  }

  const trimmed = question.trim().slice(0, MAX_QUESTION);

  const outcome = ask(trimmed);
  if (outcome.kind === 'refuse') {
    return Response.json({ answer: "can't disclose, srry!" });
  }
  const story = storyReply(trimmed, outcome);
  if (story !== null) return Response.json({ answer: story });
  const hit = outcome.kind === 'answer' ? outcome.entry : null;
  if (hit?.verbatim === true && hit.a) {
    return Response.json({ answer: resolve(hit.a) });
  }

  const shape = readQuestionWords(trimmed);
  const aboutHer = ABOUT_HER.test(trimmed);
  const opinion = OPINION.test(trimmed);
  const asksContact = ASKS_CONTACT.test(trimmed);
  const pinned =
    hit &&
    hit.a &&
    allWordsKnown(trimmed) &&
    (!WORLDLY.test(trimmed) || aboutHer || namesHers(trimmed))
      ? resolve(hit.a)
      : null;
  const shaky = hit !== null && pinned === null;
  const long =
    trimmed.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/)
      .length >= 12;

  const put = asSecondPerson(trimmed);

  const prompt = buildSystemPrompt(put);
  const bodyFor = (model: string, correction?: string, plain = false) =>
    JSON.stringify({
      model,
      messages: correction
        ? [
            { role: 'system', content: prompt },
            { role: 'system', content: correction },
            { role: 'user', content: put },
          ]
        : [
            { role: 'system', content: prompt },
            { role: 'user', content: put },
          ],
      temperature: 0.4,
      max_completion_tokens: 700,
      ...(/gpt-oss/.test(model) && !plain
        ? { reasoning_effort: 'low', include_reasoning: false }
        : {}),
    });

  const send = (model: string, correction?: string, plain = false) =>
    fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: bodyFor(model, correction, plain),
      signal: AbortSignal.timeout(10_000),
    });

  try {
    let res = await send(MODEL);

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error(`ask upstream ${res.status}: ${detail.slice(0, 300)}`);

      if (
        res.status === 400 &&
        /reasoning_effort|include_reasoning/.test(detail)
      ) {
        console.error('ask retrying without the reasoning parameters');
        res = await send(MODEL, undefined, true);
      }

      if (res.status === 429) {
        const wait = Number(/try again in ([\d.]+)s/.exec(detail)?.[1]);
        if (wait > 0 && wait <= 8) {
          await new Promise((r) => setTimeout(r, wait * 1000 + 250));
          res = await send(MODEL);
          if (!res.ok) console.error(`ask retry ${res.status}`);
        }
      }

      if (
        !res.ok &&
        FALLBACK_MODEL !== MODEL &&
        (res.status === 429 ||
          res.status === 400 ||
          res.status === 404 ||
          res.status >= 500)
      ) {
        console.error(`ask falling back to ${FALLBACK_MODEL}`);
        res = await send(FALLBACK_MODEL);
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          console.error(
            `ask fallback ${FALLBACK_MODEL} ${res.status}: ${detail.slice(0, 300)}`,
          );
        }
      }

      if (!res.ok) {
        return Response.json({ error: 'upstream' }, { status: 502 });
      }
    }

    let text = textFrom(await res.json());

    if (!text) {
      return Response.json({ error: 'no-answer' }, { status: 502 });
    }

    text = text.replace(/^\s*(?:kinda|kind of|sorta|sort of|i guess|ig)[,:]\s+/i, '');
    text = text.replace(
      /\b(i (?:do ?not|dont|don't)) (?:really|rly|actually|exactly) (have|own)\b/gi,
      '$1 $2',
    );
    if (
      /^\s*(?:no|nope|nah)\s*[.!]?\s*$/i.test(text) &&
      /\b(?:own|owns|have|has|got|drive|drives)\b/i.test(shape)
    ) {
      text = 'sadly no.';
    }

    if (unlicensed(text, pinned, aboutHer, long, opinion, shaky, asksContact)) {
      if (pinned) {
        console.error(`ask hedged on a known fact: ${hit?.id}`);
        text = pinned;
      } else {
        console.error('ask hedged where the hedge is not available, retrying');
        const retry = await send(MODEL, correctionFor(text, opinion, long));
        if (retry.ok) {
          const second = textFrom(await retry.json());
          if (
            second &&
            !hedged(second, asksContact) &&
            !VAGUE_RE.test(second) &&
            !META_RE.test(second)
          ) {
            text = second;
          }
        } else {
          console.error(`ask retry-after-hedge ${retry.status}`);
        }
      }
    }

    if (
      pinned &&
      hit &&
      WHY_RE.test(shape) &&
      (hit.id.indexOf('why') === 0 || WHY_RE.test(hit.q)) &&
      addsNothing(text, trimmed, hit.q)
    ) {
      console.error(`ask restated a why question: ${hit.id}`);
      text = pinned;
    }

    if (
      ACCUSES.test(shape) &&
      !DENIES.test(text) &&
      addsNothing(text, trimmed, hit?.q ?? '')
    ) {
      console.error(`ask echoed an accusation: ${hit?.id ?? 'no-hit'}`);
      text = pinned ?? 'nope, not true!';
    }

    else if (ACCUSES.test(shape) && (hedged(text, asksContact) || VAGUE_RE.test(text))) {
      console.error(`ask dodged an accusation: ${hit?.id ?? 'no-hit'}`);
      text =
        pinned ??
        (/^\s*(?:so |and |but |ok |okay )?(?:whats?|which|name|tell me)\b/i.test(shape)
          ? 'nothing!'
          : /\b(?:have|has|had|did|do|does) (?:you|u) ever\b/i.test(shape)
            ? 'nope!'
            : 'nope, not true!');
    }

    text = text
      .replace(/(\d)\s*[—–]\s*(\d)/g, '$1-$2')
      .replace(/\s*[—–]\s*([,.;:!?])/g, '$1')
      .replace(/([,.;:!?])\s*[—–]\s*/g, '$1 ')
      .replace(/\s*[—–]\s*/g, ', ');

    text = text.replace(/([!?])\s*\.+\s*$/, '$1');

    return Response.json({ answer: text });
  } catch {
    return Response.json({ error: 'upstream' }, { status: 502 });
  }
}
