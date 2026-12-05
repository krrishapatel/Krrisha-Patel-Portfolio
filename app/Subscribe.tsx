'use client';

import { useState } from 'react';

// The Buttondown newsletter that emails each new blog post to subscribers
// (it reads /feed.xml). Empty hides the box.
const BUTTONDOWN_USER = 'krrisha';

export default function Subscribe() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');

  if (!BUTTONDOWN_USER) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setState('sending');
    try {
      const body = new FormData();
      body.append('email', email.trim());
      body.append('embed', '1');
      // Buttondown's embed endpoint doesn't send CORS headers, so the reply
      // can't be read; a network failure still lands in catch.
      await fetch(`https://buttondown.com/api/emails/embed-subscribe/${BUTTONDOWN_USER}`, {
        method: 'POST',
        body,
        mode: 'no-cors',
      });
      setState('done');
    } catch {
      setState('error');
    }
  };

  return (
    <div className="subscribe-box">
      <p className="subscribe-title">get new posts by email</p>
      {state === 'done' ? (
        <p className="subscribe-note" aria-live="polite">
          almost there: check your inbox for a confirmation email.
        </p>
      ) : (
        <>
          <form className="ask-form subscribe-form" onSubmit={submit}>
            <input
              className="ask-input"
              type="email"
              required
              placeholder="you@email.com"
              aria-label="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button className="ask-send" type="submit" disabled={state === 'sending' || !email.trim()}>
              {state === 'sending' ? 'subscribing…' : 'subscribe'}
            </button>
          </form>
          <p className="subscribe-note" aria-live="polite">
            {state === 'error'
              ? 'that didn’t go through. try again in a sec.'
              : 'one email when i post, nothing else. or follow by '}
            {state !== 'error' && (
              <a href="/feed.xml" target="_blank" rel="noopener">
                rss ↗
              </a>
            )}
          </p>
        </>
      )}
    </div>
  );
}
