'use client';
import { useState, useEffect } from 'react';

var TYPES = [
  { key: 'general', label: 'General Question' },
  { key: 'media', label: 'Media' },
  { key: 'wholesale', label: 'Wholesale' },
  { key: 'artist', label: 'Artist Application' },
];

var EXTRA = {
  general: [],
  media: [{ key: 'outlet', label: 'Outlet / publication', placeholder: 'Where will this run?' }],
  wholesale: [
    { key: 'business', label: 'Business name', placeholder: 'Your shop or company' },
    { key: 'website', label: 'Website', placeholder: 'https://' },
  ],
  artist: [
    { key: 'portfolio', label: 'Portfolio link', placeholder: 'https://' },
    { key: 'instagram', label: 'Instagram', placeholder: '@yourhandle' },
  ],
};

var MESSAGE_HINT = {
  general: 'How can we help?',
  media: 'Tell us about the story and your deadline.',
  wholesale: 'What are you looking to carry, and roughly how many?',
  artist: 'Tell us about yourself and your work.',
};

export default function ContactForm() {
  var [type, setType] = useState('general');
  var [fields, setFields] = useState({});
  var [state, setState] = useState('idle'); // idle | sending | sent
  var [error, setError] = useState('');

  // /contact?type=artist (etc.) preselects a topic
  useEffect(function () {
    var t = new URLSearchParams(window.location.search).get('type');
    if (t && EXTRA[t]) setType(t);
  }, []);

  function set(k, v) {
    setFields(function (f) { var n = Object.assign({}, f); n[k] = v; return n; });
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setState('sending');
    try {
      var res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({}, fields, { type: type })),
      });
      var data = await res.json();
      if (data.error) { setError(data.error); setState('idle'); return; }
      setState('sent');
    } catch (err) {
      setError('Something went wrong. Please try again.');
      setState('idle');
    }
  }

  if (state === 'sent') {
    return (
      <div className="contact-card contact-sent">
        <div className="auction-success-icon">✓</div>
        <h3>Thanks — we got it.</h3>
        <p>We'll reply to {fields.email} as soon as we can.</p>
      </div>
    );
  }

  return (
    <form className="contact-card" onSubmit={submit}>
      <div className="contact-types" role="radiogroup" aria-label="Inquiry type">
        {TYPES.map(function (t) {
          return (
            <button
              type="button"
              key={t.key}
              role="radio"
              aria-checked={type === t.key}
              className={'contact-type' + (type === t.key ? ' active' : '')}
              onClick={function () { setType(t.key); }}
            >{t.label}</button>
          );
        })}
      </div>

      <div className="contact-row">
        <div className="auction-field">
          <label htmlFor="c-name">Name</label>
          <input id="c-name" value={fields.name || ''} onChange={function (e) { set('name', e.target.value); }} placeholder="Full name" required />
        </div>
        <div className="auction-field">
          <label htmlFor="c-email">Email</label>
          <input id="c-email" type="email" value={fields.email || ''} onChange={function (e) { set('email', e.target.value); }} placeholder="you@email.com" required />
        </div>
      </div>

      {EXTRA[type].length > 0 && (
        <div className="contact-row">
          {EXTRA[type].map(function (f) {
            return (
              <div className="auction-field" key={f.key}>
                <label htmlFor={'c-' + f.key}>{f.label}</label>
                <input id={'c-' + f.key} value={fields[f.key] || ''} onChange={function (e) { set(f.key, e.target.value); }} placeholder={f.placeholder} />
              </div>
            );
          })}
        </div>
      )}

      <div className="auction-field">
        <label htmlFor="c-msg">Message</label>
        <textarea id="c-msg" rows={6} value={fields.message || ''} onChange={function (e) { set('message', e.target.value); }} placeholder={MESSAGE_HINT[type]} required />
      </div>

      {/* Spam trap: hidden from people, bots fill it in */}
      <input className="contact-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={fields.company_url || ''} onChange={function (e) { set('company_url', e.target.value); }} />

      {error && <p className="auction-error">{error}</p>}
      <button className="btn gold auction-submit" type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Send'}
      </button>
    </form>
  );
}
