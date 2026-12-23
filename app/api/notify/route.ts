import { BLOG_POSTS } from '../../blog-posts';
import { SITE_URL } from '../../sections';
import { ART } from '../../BlogArt';

const SEND_FROM = '2026-12-06';

export const dynamic = 'force-dynamic';

const API = 'https://api.buttondown.com/v1';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function emailFor(post: (typeof BLOG_POSTS)[number]) {
  const url = `${SITE_URL}/blog?post=${post.slug}`;
  const art = ART[post.slug];
  const serif = "Georgia, 'Times New Roman', serif";
  const body = [
    '<!-- buttondown-editor-mode: fancy -->',
    art
      ? `<a href="${url}"><img src="${SITE_URL}/blog/${post.slug}.webp" alt="${esc(art.alt)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border-radius:10px;border:0;" /></a>` +
        `<p style="margin:8px 0 0;font:italic 13px/1.4 ${serif};color:#8f8676;">${esc(art.cap)}</p>`
      : '',
    `<h1 style="margin:28px 0 14px;font:400 30px/1.15 ${serif};color:#2a231c;">${esc(post.title)}</h1>`,
    `<p style="margin:0 0 26px;font:17px/1.65 ${serif};color:#3b3329;">${esc(post.excerpt)}</p>`,
    `<p style="margin:0 0 30px;"><a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#a8742f;font:16px/1 ${serif};text-decoration:none;"><span style="color:#1e3a8a;font-weight:bold;">read the rest →</span></a></p>`,
    `<p style="margin:0;font:italic 16px/1.5 ${serif};color:#7d715f;">— krrisha</p>`,
  ].join('\n');
  return { subject: post.title, canonical_url: url, body };
}

export async function GET(req: Request) {
  try {
    return await run(req);
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
}

async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  const key = process.env.BUTTONDOWN_API_KEY?.trim().replace(/^Token\s+/i, '');
  if (!key) return Response.json({ error: 'BUTTONDOWN_API_KEY is not set' }, { status: 500 });
  const params = new URL(req.url).searchParams;
  const dry = params.has('dry');
  const headers = { Authorization: `Token ${key}`, 'Content-Type': 'application/json' };

  if (params.has('icon')) {
    const list = await fetch(`${API}/newsletters`, { headers });
    const id = list.ok ? (await list.json()).results?.[0]?.id : undefined;
    if (!id) return Response.json({ error: `couldn't find the newsletter (${list.status})` }, { status: 500 });
    const res = await fetch(`${API}/newsletters/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ icon: `${SITE_URL}/icon-512.png` }),
    });
    return Response.json({ icon: res.ok ? 'set' : `error ${res.status}: ${(await res.text()).slice(0, 300)}` });
  }

  const draftSlug = params.get('draft');
  if (draftSlug) {
    const post = BLOG_POSTS.find((p) => p.slug === draftSlug);
    if (!post) return Response.json({ error: `no post with slug ${draftSlug}` }, { status: 404 });
    const email = emailFor(post);
    const res = await fetch(`${API}/emails`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...email, subject: `[test] ${email.subject}`, status: 'draft' }),
    });
    return Response.json({ draft: post.slug, result: res.ok ? 'draft saved' : `error ${res.status}: ${(await res.text()).slice(0, 300)}` });
  }

  const today = new Date().toISOString().slice(0, 10);
  const due = BLOG_POSTS.filter((p) => p.date >= SEND_FROM && p.date <= today);
  const results: { slug: string; result: string }[] = [];

  for (const post of due) {
    const found = await fetch(`${API}/emails?subject=${encodeURIComponent(post.title)}`, { headers });
    if (!found.ok) {
      results.push({ slug: post.slug, result: `lookup error ${found.status}` });
      continue;
    }
    const existing = ((await found.json()).results ?? []) as { subject?: string; slug?: string }[];
    if (existing.some((e) => e.slug === post.slug || e.subject === post.title)) {
      results.push({ slug: post.slug, result: 'already in buttondown' });
      continue;
    }
    if (dry) {
      results.push({ slug: post.slug, result: 'would send' });
      continue;
    }

    const res = await fetch(`${API}/emails`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...emailFor(post), slug: post.slug, status: 'about_to_send' }),
    });
    results.push({ slug: post.slug, result: res.ok ? 'sent' : `error ${res.status}: ${(await res.text()).slice(0, 300)}` });
  }

  return Response.json({ checked: due.length, results });
}
