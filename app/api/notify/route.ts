import { BLOG_POSTS } from '../../blog-posts';
import { SITE_URL } from '../../sections';

/*
  Emails each new blog post to the Buttondown subscribers, once.

  Vercel runs this daily (see vercel.json). Buttondown's own RSS-to-email is a
  paid feature, but its API is free, so the site does the watching itself: any
  post in blog-posts.ts dated on or after SEND_FROM that Buttondown doesn't
  already have gets sent. The email's slug is the post's slug, which is what
  stops a post going out twice (the job also checks by subject first).

  Needs two environment variables in Vercel:
    BUTTONDOWN_API_KEY  from Buttondown → Settings → API
    CRON_SECRET         any long random string; Vercel sends it with the cron call

  /api/notify?dry=1 (with the same secret) lists what would go out, sending nothing.
*/

// Posts from before the newsletter existed are never emailed.
const SEND_FROM = '2026-12-06';

export const dynamic = 'force-dynamic';

const API = 'https://api.buttondown.com/v1';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  const key = process.env.BUTTONDOWN_API_KEY;
  if (!key) return Response.json({ error: 'BUTTONDOWN_API_KEY is not set' }, { status: 500 });
  const dry = new URL(req.url).searchParams.has('dry');

  const today = new Date().toISOString().slice(0, 10);
  const due = BLOG_POSTS.filter((p) => p.date >= SEND_FROM && p.date <= today);
  const headers = { Authorization: `Token ${key}`, 'Content-Type': 'application/json' };
  const results: { slug: string; result: string }[] = [];

  for (const post of due) {
    // Already in Buttondown (sent, scheduled or a draft)? Leave it.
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

    const url = `${SITE_URL}/blog?post=${post.slug}`;
    const res = await fetch(`${API}/emails`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        subject: post.title,
        slug: post.slug,
        canonical_url: url,
        status: 'about_to_send',
        body: `${post.excerpt}\n\n[read the rest →](${url})`,
      }),
    });
    results.push({ slug: post.slug, result: res.ok ? 'sent' : `error ${res.status}: ${(await res.text()).slice(0, 300)}` });
  }

  return Response.json({ checked: due.length, results });
}
