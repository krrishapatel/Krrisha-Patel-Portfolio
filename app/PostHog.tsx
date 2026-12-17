'use client';

import { useEffect } from 'react';

// Clicks, time on page and the path each visitor takes, in PostHog. The
// project key is public by design: it can only send events, not read them.
const KEY = 'phc_z4coUUE9VNhEYPyNFzWabTBanaqpG5UPsWFnCJKsUkXr';
const SITE_HOST = 'krrishapatel.vercel.app';

export function PostHog() {
  useEffect(() => {
    // Only the live site reports, so local testing and preview deploys don't
    // show up as visitors.
    if (window.location.hostname !== SITE_HOST) return;

    // Loaded once the page is idle, so it never competes with the first paint.
    const start = () => {
      import('posthog-js').then(({ default: posthog }) => {
        posthog.init(KEY, {
          api_host: 'https://us.i.posthog.com',
          defaults: '2025-05-24',
          person_profiles: 'identified_only',
          session_recording: {
            // Replays hide anything typed, like questions in the FAQ chat.
            maskAllInputs: true,
          },
        });
        // Visiting the site once with ?me in the URL marks this browser as
        // Krrisha's own, so her visits stop counting.
        const params = new URLSearchParams(window.location.search);
        if (params.has('me') || localStorage.getItem('kp-me') === '1') posthog.opt_out_capturing();
      });
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(start, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(start, 2000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
