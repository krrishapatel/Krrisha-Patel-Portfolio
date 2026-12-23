export const runtime = 'nodejs';

const SHEET = process.env.LOG_WEBHOOK_URL;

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
    await fetch(SHEET, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        answer: field(body.answer),
        source: field(body.source),
        modelDown: body.modelDown === true,
        at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
  }

  return new Response(null, { status: 204 });
}
