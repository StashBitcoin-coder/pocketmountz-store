'use client';
import { useState } from 'react';

// "New drops, first." email sign-up — saves to the subscribers table via /api/subscribe
export default function SignupForm({ source }) {
  var [email, setEmail] = useState('');
  var [trap, setTrap] = useState('');
  var [state, setState] = useState('idle'); // idle | sending | done
  var [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setState('sending');
    try {
      var res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, website: trap, source: source || 'home' }),
      });
      var data = await res.json();
      if (data.error) { setError(data.error); setState('idle'); return; }
      setState('done');
    } catch (err) {
      setError('Something went wrong. Please try again.');
      setState('idle');
    }
  }

  if (state === 'done') {
    return <p className="capture-done">✓ You&rsquo;re on the list.</p>;
  }

  return (
    <>
      <form className="capture" onSubmit={submit}>
        <input type="email" placeholder="your@email.com" aria-label="email" value={email} onChange={function (e) { setEmail(e.target.value); }} required />
        <input className="contact-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={function (e) { setTrap(e.target.value); }} />
        <button type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Joining…' : 'Get First Access'}</button>
      </form>
      {error && <p className="capture-error">{error}</p>}
    </>
  );
}
