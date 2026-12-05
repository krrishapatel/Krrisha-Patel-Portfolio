import { buildSystemPrompt } from './prompt';
import { resolve } from '../../faq-corpus';
import {
  allWordsKnown,
  ask,
  namesHers,
  readQuestionWords,
} from '../../faq-match';

// Node rather than edge: the edge runtime has no stable per-instance memory, and
// the rate limiter below depends on one.
export const runtime = 'nodejs';

// Groq rather than Gemini. Google AI Studio now issues only "AQ."-prefixed
// credentials, and that type is rejected by the Gemini REST endpoint outright
// (401 ACCESS_TOKEN_TYPE_UNSUPPORTED) regardless of whether it is sent as a query
// parameter, an x-goog-api-key header, or a bearer token -- it is an OAuth
// credential, not a standalone key, so no server-side change makes it work. Groq
// is free, OpenAI-compatible, and its keys are plain bearer tokens.
//
// The 70b, with the 8b behind it.
//
// The 8b was here for a real reason: the 70b's 100,000 tokens-a-day ran out in
// production (HTTP 429, "Used 94352") and silently dropped every visitor back to
// the local matcher. The premise then was that the work is rephrasing supplied
// facts rather than reasoning, so the smaller model was doing the same job.
//
// It is not. The 8b copies the nearest fact instead of reading the question -- the
// team question answered with what she enjoyed about the job, the going-back-to-
// school question answered off an entry about a phd -- and reading the question is
// the whole job. So the bigger model goes in front.
//
// The outage that took it out last time is handled rather than avoided, below: a
// quota or bad-model failure retries once on the fallback. Two things changed that
// make the cap less likely to be reached at all -- the prompt is 1,445 tokens
// where it was ~2,600, so the same allowance is worth roughly 60 questions a day
// instead of 36, and a question the matcher answers by itself never calls out at
// all. Both are overridable, so either can be swapped from the dashboard without
// a deploy.
//
// The pair above was llama-3.3-70b-versatile with llama-3.1-8b-instant behind it,
// and both were shut down on 16 Aug 2026. Every question went to the "my brain's a
// lil slow rn" line for a day, and the log said why: HTTP 404, "The model
// llama-3.3-70b-versatile does not exist or you do not have access to it". The
// fallback did not save it, because the whole llama line went at once -- a
// fallback is only insurance against ONE model going away.
//
// These two are the replacements Groq's own deprecation notice names for exactly
// those two models, and the same size relationship holds: the big one reads the
// question, the small one copies the nearest fact.
const MODEL = process.env.ASK_MODEL || 'openai/gpt-oss-120b';
// Tried once when the model above fails on quota, or is not a model this account
// can call. A cheaper answer is worth far more than a dead widget, and the two
// share a prompt, so nothing else has to change to serve from either.
const FALLBACK_MODEL =
  process.env.ASK_FALLBACK_MODEL || 'openai/gpt-oss-20b';
// Overridable so the route's own logic -- validation, rate limiting, response
// parsing, error mapping -- can be exercised against a local stub. Unset in
// production, where it falls through to Groq.
const ENDPOINT =
  process.env.ASK_ENDPOINT ||
  process.env.GEMINI_ENDPOINT ||
  'https://api.groq.com/openai/v1/chat/completions';

// A question long enough to matter is never this long. The cap exists because the
// prompt is sent on every call and a pasted essay would both cost tokens and give
// an injection attempt more room to work.
const MAX_QUESTION = 400;

// Per-IP, per-minute. Generous for a real visitor reading answers, tight enough
// that a script cannot burn the free tier's quota in one pass. Held in module
// scope, so it resets on cold start -- acceptable here, since the free tier's own
// quota is the real backstop and a durable store would mean adding a database to
// a feature whose entire premise is costing nothing.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
// A plain object rather than a Map: the project compiles to es5, where iterating
// a Map is a type error, and the sweep below needs to walk every entry.
const hits: Record<string, number[]> = {};

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits[ip] ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits[ip] = recent;
  // Bound the object so a spread of addresses cannot grow it without limit.
  const keys = Object.keys(hits);
  if (keys.length > 5000) {
    for (const k of keys) {
      if (hits[k].every((t) => now - t >= WINDOW_MS)) delete hits[k];
    }
  }
  return recent.length > MAX_PER_WINDOW;
}

// Shared by the first attempt and the rate-limit retry, so the two cannot
// disagree about what counts as an answer.
function textFrom(data: unknown): string | null {
  // Also read the Gemini shape, so pointing ASK_ENDPOINT at either provider
  // works without touching this file again.
  const d = data as {
    choices?: { message?: { content?: unknown } }[];
    candidates?: { content?: { parts?: { text?: unknown }[] } }[];
  };
  const answer: unknown =
    d?.choices?.[0]?.message?.content ??
    d?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof answer !== 'string') return null;
  // A thinking model can put its reasoning in the reply itself rather than in the
  // separate field, and a visitor must never read the model talking to itself
  // about her. The request asks for the reasoning to be dropped, so this only
  // catches a model configured from the dashboard that ignores that.
  const clean = answer.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  return clean ? clean : null;
}

// The two answers the model reaches for when it has decided not to answer. Both
// are legitimate replies to some questions and wrong for the ones below, so they
// are matched on the way OUT rather than argued about on the way in.
//
// Matching the exact wording of her hedge was not enough, and the miss is on
// record: "wat is the longest robot in world" came back "i dont know the answer to
// that honestly, you can email me at ..." -- her line, paraphrased into "i dont
// know", so a test for the literal "idk" saw nothing wrong and shipped it. The
// model rewrites the line, so the pattern has to cover the shape of it.
const IDK_RE =
  /\b(?:idk|i ?dunno|no idea|not sure|i ?(?:do ?not|don'?t|dont) ?(?:really |actually |totally |fully )?know)\b[^.!?]{0,50}\b(?:answer|about that|that one|honestly)\b/i;
// Sending someone to her inbox is the other half of the same hedge, and it survives
// any rewording of the first half. Only a hedge when the question was not asking how
// to reach her, which is checked separately.
const EMAIL_OUT = /krrishapatel26@gmail\.com|\bemail me\b|\bshoot me an email\b/i;
// Asked for a way to contact her, where the address IS the answer.
const ASKS_CONTACT =
  /\b(e-?mail|contact|reach|touch|dm|linkedin|insta|instagram|socials?|connect|hire|resume|cv)\b/i;
const VAGUE_RE = /not sure what (?:you|u) (?:mean|are asking|re asking)/i;

// Announcing that there is no story here. The third guard put in code because the
// prompt rule against it was measured failing: the rule is unconditional, in capitals,
// and names this exact phrasing, and "why did u quit passion4med" still came back
// "i dont have a story about quitting passion4med, it just fell apart quietly when
// nobody felt ownership of anything" -- the gap narrated and then filled with an
// invented failure, in one sentence. Her standing instruction, said five ways: "bruh
// dont say what u dont have a story abt".
//
// Deliberately only the story/example/moment family. "i dont have one!" is the
// REQUIRED answer for a pigeon she does not own, and "i havent really gotten into
// that tbh!" is hers for something she has not tried, so neither can be caught here.
const NO_STORY =
  /\bi ?(?:do ?not|don'?t|dont) (?:really |actually )?have (?:a |an |any )?(?:specific |particular |single |good |great |real |clear )?(?:story|stories|example|examples|anecdote|anecdotes|memory|memories|moment|moments)\b|\bnothing (?:really )?(?:comes|come) to mind\b|\bi ?(?:can ?not|cant|can't) (?:really )?think of (?:a |an |any )/i;

// Whether the model declined to answer, however it worded it.
function hedged(text: string, asksContact: boolean): boolean {
  if (IDK_RE.test(text)) return true;
  if (!asksContact && EMAIL_OUT.test(text)) return true;
  return false;
}

// Whether the question is about HER, which is the only thing the idk line is for.
// Second person or her name: "wats ur gpa" is hers to answer and unanswered, so
// the line is right. "wat is the longest food in world" is not about her at all,
// and got the line anyway.
const ABOUT_HER = /\b(you|you're|youre|your|yours|yourself|ur|u|krrisha|she|her|hers)\b/i;

// Asked about her in the third person. "how does she compare to elon musk" came back
// "she's 20, juggling cs, finance and stats at penn" and then switched to "i'm just
// starting my first internships" in the same answer. Her rule: "always just i'm n i
// not she, as if im the person talking directly".
//
// Fixed on the way IN, not on the way out. A "you" question is answered in the first
// person without being asked to be, while rewriting the answer instead means patching
// verb endings behind it -- "she works at aws" becomes "i works at aws" -- which is a
// worse sentence than the one being fixed.
//
// Only when the question has no second person in it anywhere, which is what makes the
// third person its subject. "does ur mom like her job" keeps every word: that 'her'
// is somebody else, and there is no version of this rewrite that knows the difference.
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

// Asking about a record or a superlative held out in the world, rather than about
// her. Nothing here is a word she uses about herself, which is what makes it usable
// as a veto on serving one of her own sentences.
const WORLDLY =
  /\b(?:in|of) the world\b|\bin world\b|\bworld'?s\b|\bever\s+(?:made|built|recorded|created)\b|\bon earth\b/i;

// Asking what she thinks of something. An opinion is not a fact she has failed to
// write down, so offering to be emailed about one reads as broken -- which is what
// "wahts ur opinion on communism" got live. She can either have a light take or say
// she has no strong one; neither of those is the idk line.
const OPINION = /\b(opinion|opinions|thoughts|think about|think of|thinkin|feel about|feelings about|take on|stance|views|view on|believe)\b/i;

// A guard rather than another rule in the prompt, because the rules were measured
// failing. Three phrasings of one misspelled name -- "why passion3mwd", "why
// meehaltht" -- reached the live 70b with the right fact quoted at the top of the
// prompt under a header telling it to use it, plus a capitalised rule saying a
// misspelled word is still the word, plus a rule saying the idk line is only for
// her own unwritten facts. All three came back as the idk line, with no upstream
// error. "wat is the longest food in world" did too, against a rule naming
// general knowledge explicitly.
//
// So the prompt keeps the rules and this decides what actually ships. Two cases,
// both determined before the call and neither a matter of the model's judgement:
//
//   pinned  -- the matcher is confident it knows the answer. A hedge is then
//              simply false, and her own sentence is served instead. Not the
//              default path: the model is still asked first and its wording still
//              wins whenever it does not hedge, which is what keeps the answers
//              in her voice rather than turning this back into a lookup table.
//   licensed -- the idk line means "she has not written this down", which can only
//              be true of a question about her. For anything else it is retried
//              once, told plainly that the line is not available. Same for the
//              vague line, which means "this is too short to tell what you are
//              asking" and cannot be true of a twelve-word question: the paragraph
//              about LC-4 assembly and Rust got it despite ending in a plain ask
//              about debugging, because the names in the setup were unrecognised.
function unlicensed(
  text: string,
  pinned: string | null,
  aboutHer: boolean,
  long: boolean,
  opinion: boolean,
  shaky: boolean,
  asksContact: boolean,
) {
  // Unconditional, unlike the two below. There is no question whose right answer
  // begins by announcing that no story exists: if she has one it belongs in the
  // answer, and if she does not, the rest of the answer is the answer.
  if (NO_STORY.test(text)) return true;
  // Also unconditional. An answer that mentions the prompt is broken for every
  // question, and the sentence it usually appears in is a hedge in disguise.
  if (META_RE.test(text)) return true;
  if (hedged(text, asksContact)) {
    return pinned !== null || !aboutHer || opinion || shaky || long;
  }
  if (VAGUE_RE.test(text)) return pinned !== null || long || shaky;
  return false;
}

// The model talking about its own prompt. "hows ur rust experience" came back "none,
// the facts don't mention rust." -- her site, in her voice, describing the context
// window it was handed. It is also how a hedge sneaks past every check above: the
// sentence claims a gap without using any of the words the hedge is detected by.
//
// A visitor should never learn that there is a FACTS block, so this is unconditional.
const META_RE =
  /\b(?:the|my|these|those|provided|given|available|below|above) (?:facts?|context|information|info|data|corpus|notes?|details provided)\b|\bfacts? (?:do ?not|dont|don'?t) (?:mention|say|include|cover|list)\b|\bnot (?:in|mentioned in|listed in|included in) (?:the|my) (?:facts?|context|information)\b|\bbased on (?:the|my) (?:facts?|context|information)\b|\bno (?:facts?|information|info|context) (?:about|on|for)\b/i;

// An accusation. "i heard u failed out of m&t" was answered "i failed out of m&t." --
// the claim repeated back as fact, about a real person, on her own site. That is the
// most damaging thing this thing can do, so it is checked in code and not left to a
// corpus entry: an entry only ever covers the accusations someone thought to list.
const ACCUSES =
  /\b(?:failed|failing|flunked|flunk|expelled|kicked out|dropped out|drop out|fired|rejected|suspended|banned|arrested|cheated|cheating|plagiari\w*|lied|lying|scammed|faked|quit|quitting)\b/i;

// Any word that turns the answer into a denial. If one of these is present the answer
// is pushing back rather than agreeing, whatever else it says.
const DENIES =
  /\b(?:no|nope|nah|not|never|didn'?t|dont|don'?t|wasn'?t|isn'?t|aren'?t|untrue|false|incorrect|wrong|rumou?r|myth)\b/i;

// A question asking for a reason. Not every "why" in a sentence: the anchor is the
// front of the question, or a "why did/do you" mid-sentence, so "i wonder why" and
// "tell me why you" both count and "thats why i asked" does not.
const WHY_RE =
  /^\s*(?:so |and |but |ok |okay )?(?:why|how come|what made|whats the reason|what was the reason)\b|\bwhy (?:did|do|does|are|is|was|were|you|u)\b/i;

// Words that carry no meaning of their own. The second half of the list is the
// scaffolding a restatement is built out of -- start, founded, created, run -- which
// is exactly the verb the question already supplied, so it counts as nothing new.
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

// Whether the answer says anything the question did not already say.
//
// "why passion3mwd" came back "i started passion4med." and "why meehaltht" came back
// "i started metahealth." -- the reason was in front of the model both times and both
// answers restated the question instead of answering it. Her note: "its asking why so
// basically that means like why u started it".
//
// Testing for a restatement rather than for a reason, because a reason has no
// reliable shape -- "no one else was doing it." is one and contains no causal word at
// all -- while an answer whose every meaning-carrying word was already in the question
// has demonstrably added nothing, whatever it was trying to say.
//
// The entry's own q joins the visitor's wording, which is what makes this survive a
// misspelling: "why meehaltht" contributes nothing, but the entry it matched is
// "why did you start metahealth?", so "metahealth" is correctly treated as a word the
// question supplied and the answer only echoed.
function addsNothing(text: string, asking: string, entryQ: string): boolean {
  const given = new Set(contentWords(asking + ' ' + entryQ));
  for (const w of contentWords(text)) {
    if (!given.has(w)) return false;
  }
  return true;
}

// What the model is told on the one retry it gets. Keyed on why the hedge was not
// available, because the reasons argue differently and a correction aimed at the
// wrong one is a wasted call.
function correctionFor(text: string, opinion: boolean, long: boolean): string {
  // Checked first, because an answer can both narrate the gap and hedge, and the
  // gap is the part she has objected to five separate times.
  if (NO_STORY.test(text)) {
    return 'Your previous answer said there was no story, example or moment for this. That is NOT AVAILABLE: never state what is missing, not even as a lead-in. Answer with the part you CAN speak to, opening on the thing itself. If the question assumes something false -- that she quit, failed or gave something up -- say plainly that she did not, and do not invent a reason, a falling-out or anything going wrong. One or two short lowercase lines.';
  }
  // Before the opinion branch, because "no strong opinion, the facts dont mention
  // it" is both and this is the half a visitor must never see.
  if (META_RE.test(text)) {
    return 'Your previous answer talked about the facts you were given -- "the facts do not mention rust". You are Krrisha on her own site: there is no such thing as "the facts" to a visitor, and mentioning them is broken. Never refer to your context, your notes or what you were told. Answer from what you know: if it is a skill or a tool, say roughly how much of it she has in one short lowercase line. Do not say you have never used something unless the question is about something she plainly has not.';
  }
  if (opinion) {
    return 'Your previous answer refused to give an opinion. That is NOT AVAILABLE here: the question asks what Krrisha thinks of something, and both the idk line and "i dont have strong takes on that" read as broken. Give the ordinary reasonable take in ONE short lowercase line -- for communism, "good in theory, doesnt really work in practice tbh!". No hedging, no both-sides, no offering to be emailed. Only a specific living person or ranking a religion gets "not smth im gonna weigh in on!".';
  }
  // A long question, whichever hedge it drew. Both hedges claim the question cannot
  // be answered, and a question this long has a plain ask in it somewhere -- the
  // paragraph about LC-4 and Rust ends in "what has been the most frustrating
  // debugging rabbit hole", which is answerable on its own.
  if (VAGUE_RE.test(text) || long) {
    return 'Your previous answer said the question could not be answered. That is NOT AVAILABLE here: there is a clear ask in this question. Ignore any name, project or company in it you do not recognise -- that part is setup, not the question -- and answer the actual ask, in one or two short lowercase lines.';
  }
  // Deliberately does not tell it what the answer is. The line is off the table,
  // and inventing a fact about her in its place would be worse than the line was.
  return 'Your previous answer declined to answer, or offered an email address. Both are NOT AVAILABLE here. Answer the question itself in one short lowercase line: if it is general knowledge, just answer it, and give your best answer even if you are unsure rather than saying you do not know; if it asks about something Krrisha does not have, say "i dont have one!"; if it is something she has not tried or gotten into, say that plainly. Do not invent a fact about Krrisha, and never mention email.';
}

export async function POST(req: Request) {
  // Either name works. GEMINI_API_KEY is read as a fallback so the variable
  // already configured in production keeps working if it is repointed at a Groq
  // key, rather than the feature going dark until both places are updated.
  const key = process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY;
  // No key configured is not an error worth surfacing: the client falls back to
  // the local matcher, which is a complete feature on its own.
  if (!key) {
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

  // Worked out before the call, so the check afterwards is comparing the model's
  // answer against something decided independently of it.
  const outcome = ask(trimmed);
  // Read out here rather than at the log line below, because Result is a union
  // and only this branch has an entry on it.
  const hit = outcome.kind === 'answer' ? outcome.entry : null;
  // Misspelled interrogatives spelled back, for the shape tests below only. The
  // model and the log still get `trimmed`, exactly as she typed it -- this is for
  // reading the question, not for rewriting it. "yhy passion4med" matched the right
  // entry and then slipped past the why check, which was looking for the word.
  // A line she dictated word for word goes out as written, and no call is made.
  // The client already short-circuits these, so this is for anything reaching the
  // endpoint directly -- and it has to sit above every guard below, because the
  // guards are what it exists to get past: "did u get rejected from mit" is true,
  // and ACCUSES would turn "yeah :(" into a denial of it.
  if (hit?.verbatim === true && hit.a) {
    return Response.json({ answer: resolve(hit.a) });
  }

  const shape = readQuestionWords(trimmed);
  const aboutHer = ABOUT_HER.test(trimmed);
  const opinion = OPINION.test(trimmed);
  const asksContact = ASKS_CONTACT.test(trimmed);
  // Two conditions on serving a matched entry's own sentence, and both were put
  // here by a wrong answer.
  //
  // Every word known, because otherwise the match may be resting on the one word it
  // recognised: "wats ur pigeons name" matches the entry for her name, and serving
  // that sentence answers "krrisha!" about a pigeon.
  //
  // And not a question about a record held somewhere on earth. "wat is the longest
  // food in world" is every-word-known and matches her favourite-food entry on the
  // word "food" alone, so it would have been served "mexican and indian, love both."
  // That is a question about the world wearing one of her nouns.
  //
  // Deliberately this narrow rather than requiring the question to mention her.
  // Requiring a pronoun was tried and measured: it took pinning from 362 of 369
  // matched questions down to 132, because most of what people type is bare keywords
  // -- "advanced health academy", "ai-coding" -- with no pronoun in them at all, and
  // those are about her. WORLDLY only fires on the shape that was actually wrong,
  // and a question naming one of her ventures outranks it.
  const pinned =
    hit &&
    hit.a &&
    allWordsKnown(trimmed) &&
    (!WORLDLY.test(trimmed) || aboutHer || namesHers(trimmed))
      ? resolve(hit.a)
      : null;
  // The matcher found an entry and the substitution above declined it. Either way it
  // declined, the subject of the question is not really in the corpus -- the match is
  // resting on a shared word -- so it is not a fact she has withheld either, and the
  // hedge is the one answer that is certainly wrong.
  const shaky = hit !== null && pinned === null;
  // Counted the same way buildSystemPrompt counts, so the rule it adds and the
  // check here are talking about the same questions.
  const long =
    trimmed.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/)
      .length >= 12;

  // What the model is shown: her question, in the second person if it arrived in
  // the third. Everything else above and below still reads `trimmed`, exactly as
  // she typed it -- the matcher, the guards and the log are all comparing against
  // the real question.
  const put = asSecondPerson(trimmed);

  // Built once and reused by every attempt below, so a retry cannot drift from
  // the original request. Only the model name varies.
  const prompt = buildSystemPrompt(put);
  // Appended only on the corrective retry. A separate system message rather than
  // a rebuilt prompt, so the first prompt is provably the same one that produced
  // the hedge and the only difference is this.
  // `plain` drops the two reasoning parameters. See the retry below: they are the
  // only part of this body a provider could reject outright, and dropping them
  // costs a slower answer where keeping them costs the answer entirely.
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
      // Low but not zero: grounded answers should read as written prose rather
      // than the same clause every time, and the facts constrain the content
      // regardless.
      temperature: 0.4,
      // Both models above think before they answer, and the thinking is spent out
      // of THIS budget. At the 300 it used to be, a model can burn the whole
      // allowance reasoning and return an empty answer, which arrives here as the
      // same blank the client shows "my brain's a lil slow rn" for. The answers
      // themselves are one or two sentences, so the extra room is headroom for the
      // reasoning and nothing else.
      max_completion_tokens: 700,
      // Reasoning kept to a minimum and thrown away. It is not the answer, it is
      // billed against a 8,000-a-minute allowance, and a long chain of it on "fav
      // color" is pure waste. Only sent to the models that accept it: these two
      // parameters are rejected outright by a model that does not reason, and the
      // model is overridable from the dashboard.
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
      // Without this a hung upstream call holds the request open until the
      // platform kills it, and the visitor watches a spinner the whole time.
      signal: AbortSignal.timeout(10_000),
    });

  try {
    let res = await send(MODEL);

    if (!res.ok) {
      // Logged, not returned. A visitor must never see upstream detail, but
      // without this an auth failure and a quota failure are the same opaque 502
      // and the only way to tell them apart is guesswork.
      const detail = await res.text().catch(() => '');
      console.error(`ask upstream ${res.status}: ${detail.slice(0, 300)}`);

      // A parameter the provider does not take, which is a self-inflicted outage
      // and the cheapest possible one to recover from: ask again without it. Only
      // the two reasoning parameters can land here, and only the provider knows
      // whether it takes them -- the last models were replaced under us without
      // warning, so what the next ones accept is not something this file can know
      // in advance.
      if (
        res.status === 400 &&
        /reasoning_effort|include_reasoning/.test(detail)
      ) {
        console.error('ask retrying without the reasoning parameters');
        res = await send(MODEL, undefined, true);
      }

      // Almost every failure in production is this one: the free tier allows
      // 8,000 tokens a minute and a call costs about 2,100 plus whatever it spends
      // thinking, so the third or fourth question inside a minute is rejected and
      // the visitor silently drops to the local matcher. It looked like the AI had
      // disappeared.
      //
      // Groq says exactly how long to wait ("Please try again in 5.74s"), which
      // was being thrown away. Waiting it out costs the visitor a few seconds of
      // the "thinking" state they are already watching, and recovers the answer
      // instead of losing it. Only for 429, only once: a second rejection means
      // real sustained load rather than a burst, and the client's fallback is a
      // complete answer on its own.
      if (res.status === 429) {
        const wait = Number(/try again in ([\d.]+)s/.exec(detail)?.[1]);
        // Bounded: the visitor is watching a spinner, and the route's own
        // timeout is 10s. Anything longer is not worth waiting for.
        if (wait > 0 && wait <= 8) {
          await new Promise((r) => setTimeout(r, wait * 1000 + 250));
          res = await send(MODEL);
          if (!res.ok) console.error(`ask retry ${res.status}`);
        }
      }

      // Still failing, and failing in one of the ways a different model fixes: a
      // spent daily allowance, a model this account cannot call, or an upstream
      // fault. The minute-limit case above has already had its wait, and a daily
      // limit says "try again in 1h", which that regex does not match -- so this
      // is where the outage that removed the 70b last time lands, and it now
      // costs a smaller answer rather than no answer.
      //
      // Not for 401 or 403. A bad key fails identically on every model, so a
      // second call would only spend another request to learn the same thing.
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
        // Logged with its own status and body. Without this the fallback's failure
        // was invisible: the day both models were decommissioned, the log showed
        // the primary's 404 and then "falling back", and stopped -- so the one
        // question that mattered, whether the spare was alive, had no answer in it.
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

    // A refusal, a filter, or an empty choice all land here. Either way there is
    // no answer to show, and the client falls back rather than rendering a blank.
    if (!text) {
      return Response.json({ error: 'no-answer' }, { status: 502 });
    }

    // Three hedge words that turn a plain answer into an evasive one. All three are
    // cosmetic and all three came back on the same afternoon, so they are stripped
    // here rather than argued about in the prompt.
    //
    // A leading "kinda," qualifying an answer that then does not qualify anything:
    // "kinda, got my license in high school but have never driven since." Her read:
    // "wdym kinda, just got my license in high school but have never driven since."
    text = text.replace(/^\s*(?:kinda|kind of|sorta|sort of|i guess|ig)[,:]\s+/i, '');
    // "i dont really have a dog." Her read: "why it is saying rlly, just i don't
    // have a dog." The hedge makes a straight no sound like a maybe.
    text = text.replace(
      /\b(i (?:do ?not|dont|don't)) (?:really|rly|actually|exactly) (have|own)\b/gi,
      '$1 $2',
    );
    // A bare "no." to someone asking whether she owns something. Correct, and it
    // lands like a door closing. Her version keeps the answer and adds the shrug:
    // "do u own a jet" -> "sadly no."
    if (
      /^\s*(?:no|nope|nah)\s*[.!]?\s*$/i.test(text) &&
      /\b(?:own|owns|have|has|got|drive|drives)\b/i.test(shape)
    ) {
      text = 'sadly no.';
    }

    if (unlicensed(text, pinned, aboutHer, long, opinion, shaky, asksContact)) {
      if (pinned) {
        // Her own sentence, which the matcher was confident about all along.
        console.error(`ask hedged on a known fact: ${hit?.id}`);
        text = pinned;
      } else {
        // Nothing to substitute, so it gets one more go with the door shut. Only
        // ever one: a second hedge is not going to be argued away either, and the
        // visitor is watching a spinner.
        console.error('ask hedged where the hedge is not available, retrying');
        const retry = await send(MODEL, correctionFor(text, opinion, long));
        if (retry.ok) {
          const second = textFrom(await retry.json());
          // Kept only if it actually stopped hedging. If it did it again there is
          // nothing better to send than the first answer.
          if (
            second &&
            !hedged(second, asksContact) &&
            !VAGUE_RE.test(second) &&
            // Never kept, even over a hedge: a hedge is unhelpful and this leaks the
            // prompt.
            !META_RE.test(second)
          ) {
            text = second;
          }
        } else {
          console.error(`ask retry-after-hedge ${retry.status}`);
        }
      }
    }

    // Asked why, answered with the what. Only for a why question that matched one of
    // her own why entries, so the sentence being substituted is the reason she wrote
    // for exactly this question, not a nearby fact.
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

    // Accused, and agreed. "i heard u failed out of m&t" came back "i failed out of
    // m&t." -- every word of it supplied by the question, nothing added, no denial in
    // it. An answer in that shape has no fact behind it, because a real one would
    // have brought words of its own, so the claim came from the visitor and went
    // straight back out with her name on it.
    //
    // Denying is the safe direction here and the only one she has asked for: "it
    // should say nope, not true." A true accusation cannot reach this line -- if the
    // corpus backs it the answer carries her wording and adds words -- and pinned
    // wins anyway when the matcher had her sentence for it.
    if (
      ACCUSES.test(shape) &&
      !DENIES.test(text) &&
      addsNothing(text, trimmed, hit?.q ?? '')
    ) {
      console.error(`ask echoed an accusation: ${hit?.id ?? 'no-hit'}`);
      text = pinned ?? 'nope, not true!';
    }

    // Accused, and neither agreed nor denied. "have u ever cheated on a test" came
    // back "i'm not sure what you mean by that..?" and "whats smth u lied abt on
    // ur resume" came back with the idk line and her email address -- so the two
    // questions accusing her of dishonesty were the two she appeared to dodge.
    //
    // Checked separately from the clause above rather than folded into it, because
    // DENIES is what blocked it: "i'm NOT sure" and "idk" both carry a denial word,
    // so both read as pushing back when neither says anything at all. Splitting it
    // keeps that clause's own job -- catching the claim repeated back as fact --
    // exactly as narrow as it was.
    //
    // The three wordings are the three shapes an accusation arrives in, and the
    // wrong one reads as a non-answer: "whats smth u lied abt" presupposes the lie
    // and wants "nothing!", "have u ever" wants "nope!", and "i heard u got fired"
    // is a claim and wants it called untrue.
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

    // No em dashes, anywhere, ever. "do u even like finance or was it forced" came
    // back "i love finance—it's the part that shows how real value gets created",
    // and her rule on those has never moved: "also no em dashesh i hate em dahshes".
    // It was only ever a line in the prompt, which is why one reached her, so it is
    // done here where it cannot be ignored.
    //
    // Between two digits it is a range and becomes a hyphen. Anywhere else it is
    // joining two clauses and becomes a comma, unless there is already punctuation
    // beside it, which wins -- "finance — it's" must not come out as "finance ,, it's".
    text = text
      .replace(/(\d)\s*[—–]\s*(\d)/g, '$1-$2')
      .replace(/\s*[—–]\s*([,.;:!?])/g, '$1')
      .replace(/([,.;:!?])\s*[—–]\s*/g, '$1 ')
      .replace(/\s*[—–]\s*/g, ', ');

    // One mark at the end of a line, not two. Her salary line came back as "can't
    // disclose, srry!." -- "why does this have two puncuattiosn, just the can't
    // disclose, srry! - why a period after that huhuhu".
    //
    // Only a period trailing a ! or a ?, which is the whole of what goes wrong here.
    // Her own wordings double up on purpose -- "aww, thank you!!", "in what
    // context..?" -- and none of them are this shape.
    text = text.replace(/([!?])\s*\.+\s*$/, '$1');

    return Response.json({ answer: text });
  } catch {
    // Timeout, DNS, upstream 5xx -- all the same to the caller: use the matcher.
    return Response.json({ error: 'upstream' }, { status: 502 });
  }
}
