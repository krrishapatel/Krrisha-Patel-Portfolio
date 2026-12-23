import { ask, splitQuestions, type Result } from '../../faq-match';
import { localSource, localText } from './local';
import { storyReply } from './story';
import type { MatchResponse, PublicResult } from './types';

export const runtime = 'nodejs';

const MAX_QUESTION = 4000;
const MAX_PARTS = 30;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;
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

const FINAL = [
  'aboutwhat',
  'birthmonth',
  'bothjobs',
  'clarify',
  'compliment',
  'disagree',
  'dispute',
  'farewell',
  'greeting',
  'mean',
  'nsfw',
  'pending',
  'praise',
  'referent',
  'refuse',
  'smalltalk',
  'thisorthat',
  'visitor',
  'working',
  'wrongyear',
];

function isFinal(r: Result): boolean {
  if (r.kind === 'answer') return r.entry.verbatim === true;
  return FINAL.indexOf(r.kind) !== -1;
}

function toPublic(r: Result): PublicResult {
  const out: PublicResult = { kind: r.kind, suggestions: [] };
  if (r.kind === 'none') {
    out.unknown = r.unknown;
    out.suggestions = r.suggestions.map(({ entry }) => ({ id: entry.id, q: entry.q }));
  }
  if (r.kind === 'bothjobs') {
    out.negative = r.negative;
    out.drop = r.drop;
  }
  if (r.kind === 'dispute') out.mode = r.mode;
  return out;
}

export async function POST(req: Request) {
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

  const parts = splitQuestions(question.trim().slice(0, MAX_QUESTION)).slice(0, MAX_PARTS);
  const r = ask(parts[0]);
  const story = storyReply(parts[0], r);
  const body: MatchResponse = {
    result: story === null ? toPublic(r) : { kind: r.kind, suggestions: [] },
    text: story ?? localText(r),
    source: localSource(r.kind),
    final: story !== null || isFinal(r),
  };
  if (parts.length > 1) {
    body.many = parts.map((q) => {
      const one = ask(q);
      return { q, a: storyReply(q, one) ?? localText(one), source: localSource(one.kind) };
    });
  }
  return Response.json(body);
}
