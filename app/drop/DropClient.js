'use client';
import { useState, useEffect, useCallback } from 'react';
import SignupForm from '../SignupForm';
import PieceModal from '../PieceModal';
import { isVideoUrl } from '../../lib/media';

function money(n) { return n == null ? '' : '$' + Number(n).toLocaleString(); }
function when(iso) {
  return new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
}

function PageHed({ eyebrow }) {
  return (
    <div className="page-hed">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="col-title">The Drop</h1>
      <p className="sub">Limited editions. Free to enter. Luck of the draw.</p>
    </div>
  );
}

export default function DropClient({ drop }) {
  // phase from the server, kept current in the browser as the clock passes open/close
  var [phase, setPhase] = useState(drop ? drop.phase : null);
  var [cd, setCd] = useState(null);
  var [step, setStep] = useState('idle'); // idle | form | code | entered
  var [name, setName] = useState('');
  var [email, setEmail] = useState('');
  var [code, setCode] = useState('');
  var [busy, setBusy] = useState(false);
  var [error, setError] = useState('');
  var [checkoutUrl, setCheckoutUrl] = useState(null);
  // "View the piece" popup (same as the auction page)
  var [showPiece, setShowPiece] = useState(false);
  function openPiece(e) { e.preventDefault(); if (drop && drop.product_handle) setShowPiece(true); }
  var closePiece = useCallback(function () { setShowPiece(false); }, []);
  var storeKey = drop ? 'pm_drop_entry_' + drop.id : '';

  useEffect(function () {
    if (!drop) return;
    try {
      var s = JSON.parse(localStorage.getItem(storeKey) || 'null');
      if (s && s.email) { setEmail(s.email); setStep('entered'); }
    } catch (e) {}
  }, [storeKey]);

  useEffect(function () {
    if (!drop || drop.phase === 'drawn' || drop.phase === 'draft') return;
    function tick() {
      var now = Date.now();
      var opens = new Date(drop.opens_at).getTime();
      var closes = new Date(drop.closes_at).getTime();
      var p = now < opens ? 'upcoming' : now < closes ? 'open' : 'closed';
      setPhase(p);
      var target = p === 'upcoming' ? opens : p === 'open' ? closes : null;
      if (!target) { setCd(null); return; }
      var diff = Math.max(0, target - now);
      setCd({
        d: Math.floor(diff / 86400000),
        h: String(Math.floor((diff % 86400000) / 3600000)).padStart(2, '0'),
        m: String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0'),
        s: String(Math.floor((diff % 60000) / 1000)).padStart(2, '0'),
        urgent: p === 'open' && diff < 3600000,
      });
    }
    tick();
    var t = setInterval(tick, 1000);
    return function () { clearInterval(t); };
  }, [drop]);

  async function post(payload) {
    var res = await fetch('/api/drop-enter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ drop_id: drop.id }, payload)),
    });
    return res.json();
  }

  async function sendCode() {
    if (!name.trim()) { setError('Please enter your name.'); return; }
    if (!email.trim() || !email.includes('@')) { setError('Please enter a valid email.'); return; }
    setError(''); setBusy(true);
    try {
      var d = await post({ action: 'send-code', email: email.trim() });
      if (d.error) { setError(d.error); return; }
      if (d.already) { remember(); setStep('entered'); return; }
      setStep('code');
    } catch (e) { setError('Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  }

  async function confirmEntry() {
    if (code.length !== 6) { setError('Enter the 6-digit code from your email.'); return; }
    setError(''); setBusy(true);
    try {
      var d = await post({ action: 'enter', name: name.trim(), email: email.trim(), code: code });
      if (d.error) { setError(d.error); return; }
      if (d.checkout_url) setCheckoutUrl(d.checkout_url);
      remember();
      setStep('entered');
    } catch (e) { setError('Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  }

  function remember() {
    try { localStorage.setItem(storeKey, JSON.stringify({ email: email.trim(), ts: Date.now() })); } catch (e) {}
  }

  // ── No drop set up ──
  if (!drop) {
    return (
      <div className="drop-wrap">
        <PageHed eyebrow="Coming Soon" />
        <div className="drop-none">
          <p>No drop is scheduled right now. Get first word when the next one opens:</p>
          <SignupForm source="drop" />
        </div>
      </div>
    );
  }

  var entered = step === 'entered';
  var eyebrow =
    phase === 'upcoming' ? 'Next Drop' :
    phase === 'open' ? (entered ? "You're Entered" : 'Entry Open') :
    phase === 'closed' ? 'Entry Closed — Draw Pending' :
    'Draw Complete';

  return (
    <div className="drop-wrap">
      <PageHed eyebrow={eyebrow} />

      <div className="drop-hero">
        <div className="drop-left">
          <div className="drop-eyebrow">
            <span className={'drop-dot' + (phase === 'open' ? '' : ' dim')} />
            {phase === 'upcoming' && 'Entry opens ' + when(drop.opens_at)}
            {phase === 'open' && 'Entry closes ' + when(drop.closes_at)}
            {phase === 'closed' && 'Entry closed — the draw is coming up'}
            {phase === 'drawn' && 'Winners have been emailed'}
          </div>
          <h2 className="drop-title">{drop.title}</h2>
          {drop.subtitle && <div className="drop-subtitle">{drop.subtitle}</div>}
          {drop.description && <p className="drop-desc">{drop.description}</p>}
          <div className="drop-chips">
            {drop.edition && <span className="drop-chip gold">Edition of {drop.edition}</span>}
            <span className="drop-chip">{drop.entry_fee ? '$1 Registration' : 'Free to Enter'}</span>
            <span className="drop-chip">Random Draw</span>
          </div>

          <div className="drop-how">
            <p className="eyebrow" style={{ marginBottom: 16 }}>How It Works</p>
            <div className="drop-how-grid">
              {[
                { t: 'Enter', b: 'Add your name and email while entry is open. We email you a code to confirm it’s really you.' },
                { t: 'Draw', b: (drop.edition ? drop.edition + ' winners' : 'Winners') + ' picked at random after entry closes. Each winner gets a random variant holographic back that is a 1/1 edition.' },
                { t: 'Buy', b: 'Winners get an email with a checkout link for their numbered piece. 48 hours to complete it.' },
                { t: 'Ships', b: 'Your numbered piece ships after payment, with tracking.' },
              ].map(function (c, i) {
                return (
                  <div key={c.t} className="drop-how-card">
                    <div className="drop-how-num">0{i + 1} — {c.t}</div>
                    <p className="drop-how-body">{c.b}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="drop-entry-card">
          <div className="drop-media">
          <div className={'drop-entry-img' + (drop.image_url ? ' has-media' : '')}>
            {drop.image_url && (
              // whole photo/video shown (not cropped); click opens the piece popup, like the auction
              <a href={drop.product_handle ? '#piece' : undefined} onClick={openPiece} title="View the piece" className="drop-entry-media-link">
                {isVideoUrl(drop.image_url)
                  ? <video className="drop-entry-media" src={drop.image_url} autoPlay loop muted playsInline />
                  : <img className="drop-entry-media" src={drop.image_url} alt={drop.title} />}
              </a>
            )}
            {!drop.image_url && (
              <div className="drop-entry-img-inner">
                <div className="drop-dia-preview">&#9670;</div>
                <div className="drop-dia-label">{drop.title}</div>
              </div>
            )}
            {drop.edition && <div className="drop-img-badge">{drop.edition} Pieces</div>}
          </div>
          {drop.product_handle && (
            <a className="auction-piece-link drop-piece-link" href="#piece" onClick={openPiece}>View the piece →</a>
          )}
          </div>
          {showPiece && <PieceModal handle={drop.product_handle} onClose={closePiece} backLabel="Back to the drop" />}

          <div className="drop-entry-main">
          <div className="drop-entry-body">
            {cd && (phase === 'upcoming' || phase === 'open') && (
              <>
                <div className="drop-cd-label">{phase === 'upcoming' ? 'Entry opens in' : 'Entry closes in'}</div>
                <div className={'drop-cd' + (cd.urgent ? ' urgent' : '')}>
                  {cd.d > 0 && <div className="drop-cd-unit"><div className="drop-cd-num">{cd.d}</div><div className="drop-cd-tick">Days</div></div>}
                  <div className="drop-cd-unit"><div className="drop-cd-num">{cd.h}</div><div className="drop-cd-tick">Hours</div></div>
                  <div className="drop-cd-unit"><div className="drop-cd-num">{cd.m}</div><div className="drop-cd-tick">Min</div></div>
                  <div className="drop-cd-unit"><div className="drop-cd-num">{cd.s}</div><div className="drop-cd-tick">Sec</div></div>
                </div>
              </>
            )}

            {drop.shop_price != null && (
              <div className="drop-price-row">
                <div className="drop-price">{money(drop.shop_price)}{drop.shop_price_max > drop.shop_price ? '–' + money(drop.shop_price_max) : ''}</div>
                <div className="drop-price-note">{drop.shop_price_max > drop.shop_price ? 'Depends on your edition number · only winners buy' : 'Per piece · only winners buy'}</div>
              </div>
            )}
            {/* "Normally priced at": the admin's number if typed in, otherwise Shopify's compare-at price */}
            {(drop.price != null || drop.shop_compare) && (
              <div className="drop-normal-price">Normally priced at: <s className="pp-was">{money(drop.price != null ? drop.price : drop.shop_compare)}</s></div>
            )}

            {phase === 'upcoming' && (
              <div>
                <p className="drop-fine" style={{ marginBottom: 10 }}>Entry isn’t open yet. Get a reminder:</p>
                <SignupForm source="drop" />
              </div>
            )}

            {phase === 'open' && !entered && step === 'idle' && (
              <>
                <button className="drop-btn-enter" onClick={function () { setStep('form'); setError(''); }}>
                  Enter the Drop{drop.entry_fee ? '' : ' — Free'}
                </button>
                <p className="drop-fine">One entry per person. You only pay if you’re drawn.</p>
              </>
            )}

            {phase === 'open' && step === 'form' && (
              <div>
                {error && <div className="drop-error">{error}</div>}
                <div className="drop-form-field">
                  <label>Name</label>
                  <input value={name} onChange={function (e) { setName(e.target.value); }} placeholder="Your name" autoComplete="name" />
                </div>
                <div className="drop-form-field">
                  <label>Email</label>
                  <input type="email" value={email} onChange={function (e) { setEmail(e.target.value); }} placeholder="you@email.com" autoComplete="email"
                    onKeyDown={function (e) { if (e.key === 'Enter') sendCode(); }} />
                </div>
                <button className="drop-btn-enter" disabled={busy} onClick={sendCode}>{busy ? 'Sending code…' : 'Send My Code'}</button>
                <button className="drop-btn-back" onClick={function () { setStep('idle'); setError(''); }}>← Back</button>
              </div>
            )}

            {phase === 'open' && step === 'code' && (
              <div>
                <p className="drop-fine" style={{ marginBottom: 12, textAlign: 'left' }}>We sent a 6-digit code to <strong>{email}</strong>.</p>
                {error && <div className="drop-error">{error}</div>}
                <div className="drop-form-field">
                  <label>Code</label>
                  <input inputMode="numeric" value={code} maxLength={6} placeholder="123456"
                    onChange={function (e) { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); }}
                    onKeyDown={function (e) { if (e.key === 'Enter') confirmEntry(); }} />
                </div>
                <button className="drop-btn-enter" disabled={busy} onClick={confirmEntry}>{busy ? 'Entering…' : 'Confirm Entry'}</button>
                <button className="drop-btn-back" onClick={function () { setStep('form'); setError(''); setCode(''); }}>← Back</button>
              </div>
            )}

            {entered && (phase === 'open' || phase === 'closed') && (
              <div className="drop-entered-banner">
                <div className="drop-entered-icon">✔</div>
                <div>
                  <div className="drop-entered-hed">You’re in the draw.</div>
                  <div className="drop-entered-sub">
                    Entry confirmed for <strong>{email || 'your email'}</strong>. If you’re drawn, we’ll email your edition number and checkout link.
                  </div>
                  {checkoutUrl && (
                    <a className="drop-btn-enter" style={{ display: 'block', textAlign: 'center', marginTop: 12, textDecoration: 'none' }} href={checkoutUrl} target="_blank" rel="noopener noreferrer">
                      Pay $1 Registration →
                    </a>
                  )}
                </div>
              </div>
            )}

            {phase === 'closed' && !entered && (
              <div className="drop-closed-banner">
                <div className="drop-closed-hed">Entry Closed</div>
                <div className="drop-closed-sub">The draw is coming up. Winners are notified by email.</div>
              </div>
            )}

            {phase === 'drawn' && (
              <div>
                <div className="drop-closed-banner">
                  <div className="drop-closed-hed">Draw Complete</div>
                  <div className="drop-closed-sub">Winners have been emailed. Check your inbox (and spam folder).</div>
                </div>
                <p className="drop-fine" style={{ margin: '12px 0 8px' }}>Get first word on the next drop:</p>
                <SignupForm source="drop" />
              </div>
            )}
          </div>
          </div>
        </div>
      </div>

      <div className="drop-rules">
        <h3 className="drop-rules-hed">Drop Rules</h3>
        <ul className="drop-rules-list">
          <li>One entry per person. Duplicate entries don’t count.</li>
          <li>{drop.entry_fee ? 'Entry includes an optional $1 registration.' : 'Entering is free. You only pay if you’re drawn.'}</li>
          <li>Winners are picked at random after entry closes. Each winner gets a random variant holographic back that is a 1/1 edition.</li>
          <li>Winners get an email with a checkout link. Payment is due within 48 hours; unclaimed pieces may be offered to other entrants.</li>
          <li>All sales are final. PocketMountz ships within 7 business days of payment.</li>
        </ul>
      </div>
    </div>
  );
}
