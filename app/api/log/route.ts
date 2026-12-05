// Where asked questions go. Separate route from /api/ask because most questions
// never reach that one: matching runs in the browser, so a question the corpus
// answers is never seen by the server at all. Without this the only questions
// ever visible would be the ones the matcher missed.
//
// Replaces the Vercel Analytics call this used to lean on, which recorded
// nothing: it went through a `window.va` global that only exists when
// @vercel/analytics is installed and <Analytics /> is mounted, and neither was
// ever true here. It failed silently by design, so it looked like it worked.
export const runtime = 'nodejs';

// An Apps Script web app URL, set in the Vercel dashboard. Unset, this route is
// a no-op that returns 204 -- logging must never be the reason an answer fails,
// and a missing env var is a configuration state, not an error worth surfacing.
const SHEET = process.env.LOG_WEBHOOK_URL;

// Generous: every question logs, including the ones answered locally, so the
// real ceiling is how fast somebody can type. Tight enough that a script cannot
// fill the sheet. Same module-scope, resets-on-cold-start approach as /api/ask,
// for the same reason: a durable store would mean adding a database to a feature
// whose whole premise is costing nothing.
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

// A spreadsheet cell holds far more than this, but a pasted essay in a column is
// unreadable and the answers themselves are four sentences at most.
const MAX_FIELD = 500;

function field(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, MAX_FIELD) : '';
}

export async function POST(req: Request) {
  if (!SHEET) return new Response(null, { status: 204 });

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';
  if (rateLimited(ip)) return new Response(null, { status: 204 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(null, { status: 204 });
  }

  const question = field(body.question);
  if (!question.trim()) return new Response(null, { status: 204 });

  try {
    // Awaited rather than fired and forgotten. The caller does not wait on this
    // response, but the serverless instance can be frozen the moment the handler
    // returns, which would cancel an unawaited fetch before it left the box.
    await fetch(SHEET, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        answer: field(body.answer),
        // matcher, model, canned or miss. Which of these it is decides what to do
        // about it: a miss wants a new entry, a model answer wants reading for
        // whether it invented something.
        source: field(body.source),
        // Whether the model was unreachable when this was answered. Deliberately
        // not folded into `source`: the answer above is still whatever the visitor
        // read, and a run of these means the free tier is rate limiting rather
        // than the answers being wrong.
        modelDown: body.modelDown === true,
        // Recorded here rather than in the sheet so the time is the moment asked,
        // not the moment the row happened to be appended.
        at: new Date().toISOString(),
      }),
      // Apps Script redirects to script.googleusercontent.com on POST, which
      // fetch follows on its own. Bounded so a hung webhook cannot hold the
      // instance open.
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // A failed log is invisible to the visitor and must stay that way.
  }

  // Always 204, success or not. The client ignores the response either way, and
  // an error status here would show up as a console error on a working site.
  return new Response(null, { status: 204 });
}
