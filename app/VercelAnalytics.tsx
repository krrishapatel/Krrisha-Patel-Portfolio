'use client';

import { Analytics } from '@vercel/analytics/next';

// Page views, referrers and countries, in the Vercel dashboard's Analytics tab.
// Visiting the site once with ?me in the URL marks this browser as Krrisha's
// own, so her visits stop counting here as well as in PostHog.
const ME = 'kp-me';

function isMe() {
  try {
    if (new URLSearchParams(window.location.search).has('me')) localStorage.setItem(ME, '1');
    return localStorage.getItem(ME) === '1';
  } catch {
    return false;
  }
}

export function VercelAnalytics() {
  return <Analytics beforeSend={(event) => (isMe() ? null : event)} />;
}
