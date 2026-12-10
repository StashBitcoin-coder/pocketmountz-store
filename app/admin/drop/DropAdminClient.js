'use client';
import { useState } from 'react';
import { isVideoUrl } from '../../../lib/media';

// datetime-local works in the admin's own time zone
function toLocalInput(iso) {
  if (!iso) return '';
  var d = new Date(iso);
  var p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function fromLocalInput(v) { return v ? new Date(v).toISOString() : ''; }
function when(iso) {
  return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

var PHASE = {
  draft: { label: 'Hidden (not live)', cls: 'admin-status-ended' },
  upcoming: { label: 'Live — opens soon', cls: 'admin-status-active' },
  open: { label: 'Live — ENTRY OPEN', cls: 'admin-status-active' },
  closed: { label: 'Entry closed — ready to draw', cls: 'admin-status-active' },
  drawn: { label: 'Drawn', cls: 'admin-status-ended' },
};

var EMPTY = {
  id: null, title: '', subtitle: '', description: '', product_handle: '', image_url: '',
  price: '', edition: '', opens_at: '', closes_at: '', published: false, entry_fee: false,
};

export default function DropAdminClient() {
  var [secret, setSecret] = useState('');
  var [authed, setAuthed] = useState(false);
  var [drops, setDrops] = useState([]);
  var [form, setForm] = useState(EMPTY);
  var [msg, setMsg] = useState('');
  var [ok, setOk] = useState('');
  var [busy, setBusy] = useState(false);
  var [products, setProducts] = useState(null);
  var [pickerOpen, setPickerOpen] = useState(false);
  var [entriesFor, setEntriesFor] = useState(null);
  var [entries, setEntries] = useState([]);
  var [drawResult, setDrawResult] = useState(null);

  async function call(action, extra) {
    var res = await fetch('/api/admin/drops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ secret: secret, action: action }, extra || {})),
    });
    return res.json();
  }

  async function refresh() {
    var d = await call('list');
    if (d.error) { setMsg(d.error); return false; }
    setDrops(d.drops);
    return true;
  }

  async function login() {
    setMsg('');
    if (await refresh()) {
      setAuthed(true);
      // load the drop products once, so the Shopify price can be shown next to ours
      call('products').then(function (d) { setProducts(d.products || []); });
    }
  }

  function set(k, v) { setForm(function (f) { var n = Object.assign({}, f); n[k] = v; return n; }); }

  async function openPicker() {
    setPickerOpen(true);
    if (!products) {
      var d = await call('products');
      setProducts(d.products || []);
    }
  }

  function pick(p) {
    setForm(function (f) {
      return Object.assign({}, f, {
        title: p.title,
        product_handle: p.handle,
        description: f.description || p.description,
        image_url: p.image_url || f.image_url,
        edition: String(p.edition),
      });
    });
    setPickerOpen(false);
  }

  function edit(d) {
    setOk(''); setMsg(''); setDrawResult(null);
    setForm({
      id: d.id, title: d.title || '', subtitle: d.subtitle || '', description: d.description || '',
      product_handle: d.product_handle || '', image_url: d.image_url || '',
      price: d.price != null ? String(Number(d.price)) : '', edition: d.edition != null ? String(d.edition) : '',
      opens_at: toLocalInput(d.opens_at), closes_at: toLocalInput(d.closes_at),
      published: !!d.published, entry_fee: !!d.entry_fee,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function save() {
    setMsg(''); setOk('');
    if (!form.title) { setMsg('Pick a product or type a title.'); return; }
    if (!form.opens_at || !form.closes_at) { setMsg('Set when entry opens and closes.'); return; }
    setBusy(true);
    var d = await call('save', { drop: Object.assign({}, form, {
      opens_at: fromLocalInput(form.opens_at), closes_at: fromLocalInput(form.closes_at),
    }) });
    setBusy(false);
    if (d.error) { setMsg(d.error); return; }
    setOk(form.id ? 'Drop updated.' : 'Drop created.');
    setForm(EMPTY);
    refresh();
  }

  async function remove(d) {
    if (!confirm('Delete "' + d.title + '" and all ' + d.entry_count + ' of its entries? This cannot be undone.')) return;
    await call('delete', { id: d.id });
    if (form.id === d.id) setForm(EMPTY);
    if (entriesFor === d.id) { setEntriesFor(null); setEntries([]); }
    refresh();
  }

  async function showEntries(d) {
    if (entriesFor === d.id) { setEntriesFor(null); return; }
    var r = await call('entries', { id: d.id });
    setEntries(r.entries || []);
    setEntriesFor(d.id);
  }

  async function draw(d) {
    if (!confirm('Run the draw for "' + d.title + '" now?\n\n' + d.entry_count + ' entries. Winners get an email with their 1/1 holographic back and a checkout link.\n\nThis can only be done once.')) return;
    setBusy(true); setMsg(''); setDrawResult(null);
    var r = await call('draw', { id: d.id });
    setBusy(false);
    if (r.error) { setMsg(r.error); return; }
    setDrawResult({ title: d.title, total: r.totalEntries, results: r.results });
    refresh();
    var e = await call('entries', { id: d.id });
    setEntries(e.entries || []); setEntriesFor(d.id);
  }

  if (!authed) {
    return (
      <div className="admin-login">
        <h2 className="admin-heading">Drop Admin</h2>
        <div className="auction-field">
          <label>Admin Password</label>
          <input type="password" value={secret} onChange={function (e) { setSecret(e.target.value); }}
            onKeyDown={function (e) { if (e.key === 'Enter') login(); }} placeholder="Same password as Auction Admin" />
        </div>
        {msg && <p className="auction-error">{msg}</p>}
        <button className="btn gold" onClick={login} style={{ width: '100%', marginTop: 12 }}>Log In</button>
      </div>
    );
  }

  return (
    <div className="admin-wrap">
      <div className="admin-cols">
        <div className="admin-form-col">
          <h2 className="admin-heading">{form.id ? 'Edit Drop' : 'New Drop'}</h2>
          {form.id && <p className="admin-editing-note">Editing “{form.title}”. <button className="admin-btn" onClick={function () { setForm(EMPTY); }}>Cancel</button></p>}
          <div className="auction-form">
            <div className="auction-field">
              <label>Shopify product <span className="auction-optional">(products tagged “drop”)</span></label>
              {!pickerOpen ? (
                <button type="button" className="admin-btn" style={{ padding: '10px 14px', textAlign: 'left' }} onClick={openPicker}>
                  {form.product_handle ? form.title + ' — change' : 'Choose a drop product…'}
                </button>
              ) : (
                <div className="product-picker">
                  <div className="product-picker-list">
                    {!products && <div className="product-picker-empty">Loading…</div>}
                    {products && !products.length && <div className="product-picker-empty">No products tagged “drop” in Shopify.</div>}
                    {products && products.map(function (p) {
                      return (
                        <button type="button" key={p.handle} className="product-picker-row" onClick={function () { pick(p); }}>
                          {p.image_url ? <img className="product-picker-thumb" src={p.image_url} alt="" /> : <span className="product-picker-thumb product-picker-ph">PM</span>}
                          <span className="product-picker-info">
                            <span className="product-picker-name">{p.title}</span>
                            <span className="product-picker-handle">{p.available} of {p.edition} numbers for sale{p.price != null ? ' · $' + p.price : ''}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" className="auction-back" onClick={function () { setPickerOpen(false); }}>Close</button>
                </div>
              )}
            </div>
            <div className="auction-field">
              <label>Title on the Drop page</label>
              <input value={form.title} onChange={function (e) { set('title', e.target.value); }} />
            </div>
            <div className="auction-field">
              <label>Subtitle <span className="auction-optional">(optional)</span></label>
              <input value={form.subtitle} onChange={function (e) { set('subtitle', e.target.value); }} placeholder="e.g. Golden State Warriors · 2026-27" />
            </div>
            <div className="auction-field">
              <label>Description <span className="auction-optional">(optional)</span></label>
              <textarea rows={4} value={form.description} onChange={function (e) { set('description', e.target.value); }} />
            </div>
            <div className="auction-field">
              <label>Image or video link <span className="auction-optional">(paste a new link to replace — .mp4 plays as video)</span></label>
              <input value={form.image_url} onChange={function (e) { set('image_url', e.target.value); }} placeholder="https://cdn.shopify.com/…" />
              {form.image_url && (isVideoUrl(form.image_url)
                ? <video className="drop-admin-media" src={form.image_url} autoPlay loop muted playsInline />
                : <img className="drop-admin-media" src={form.image_url} alt="" />)}
            </div>
            <div className="admin-row">
              <div className="auction-field">
                <label>Normally priced at ($) <span className="auction-optional">(optional)</span></label>
                <input type="number" min="0" step="1" value={form.price} onChange={function (e) { set('price', e.target.value); }} placeholder="e.g. 150" />
              </div>
              <div className="auction-field">
                <label>Edition size</label>
                <input type="number" min="1" step="1" value={form.edition} onChange={function (e) { set('edition', e.target.value); }} />
              </div>
            </div>
            {(function () {
              var sp = products && form.product_handle ? products.find(function (p) { return p.handle === form.product_handle; }) : null;
              return (
                <div className="drop-admin-price-note">
                  <strong>Drop price{sp && sp.price != null ? ': $' + sp.price + (sp.price_max > sp.price ? '–$' + sp.price_max : '') : ''}</strong> — this comes from the product in Shopify and is what winners pay.
                  {sp && sp.price_max > sp.price && <span style={{ color: '#e05c5c' }}> Heads up: edition numbers have different prices, so a winner pays whatever their random number costs.</span>}
                  To change it, change the price in Shopify{sp && sp.admin_id ? ' ' : '.'}
                  {sp && sp.admin_id && <a href={'https://admin.shopify.com/store/qwgc1w-vx/products/' + sp.admin_id} target="_blank" rel="noopener noreferrer">Open in Shopify →</a>}
                  <div style={{ marginTop: 4 }}>“Normally priced at” is optional. It only shows on the Drop page for comparison.</div>
                </div>
              );
            })()}
            <div className="admin-row">
              <div className="auction-field">
                <label>Entry opens</label>
                <input type="datetime-local" value={form.opens_at} onChange={function (e) { set('opens_at', e.target.value); }} />
              </div>
              <div className="auction-field">
                <label>Entry closes</label>
                <input type="datetime-local" value={form.closes_at} onChange={function (e) { set('closes_at', e.target.value); }} />
              </div>
            </div>
            <p className="admin-setting-desc" style={{ marginTop: -4 }}>Times are in your computer’s time zone.</p>

            <div className="admin-setting-row">
              <div>
                <div className="admin-setting-label">Show on the Drop page</div>
                <div className="admin-setting-desc">Off = hidden while you set it up.</div>
              </div>
              <button type="button" className={'admin-toggle' + (form.published ? ' on' : '')} onClick={function () { set('published', !form.published); }} aria-pressed={form.published}>
                <span className="admin-toggle-knob" />
              </button>
            </div>
            <div className="admin-setting-row">
              <div>
                <div className="admin-setting-label">$1 Drop Registration</div>
                <div className="admin-setting-desc">Off = free entry. On = after entering, people get a “Pay $1” link (Shopify “Drop Registration”). Paying isn’t required for the entry to count yet.</div>
              </div>
              <button type="button" className={'admin-toggle' + (form.entry_fee ? ' on' : '')} onClick={function () { set('entry_fee', !form.entry_fee); }} aria-pressed={form.entry_fee}>
                <span className="admin-toggle-knob" />
              </button>
            </div>

            {msg && <p className="auction-error">{msg}</p>}
            {ok && <p className="admin-success">{ok}</p>}
            <button className="btn gold auction-submit" disabled={busy} onClick={save}>
              {busy ? 'Saving…' : form.id ? 'Update Drop' : 'Create Drop'}
            </button>
          </div>
        </div>

        <div className="admin-list-col">
          <h2 className="admin-heading">Drops</h2>
          {!drops.length && <p className="admin-setting-desc">No drops yet. Create one on the left.</p>}
          {drops.map(function (d) {
            var ph = PHASE[d.phase] || PHASE.draft;
            return (
              <div key={d.id}>
                <div className="admin-auction-row">
                  <div className="admin-auction-info">
                    <strong>{d.title}</strong>
                    <div className="admin-auction-meta">
                      <span className={ph.cls}>{ph.label}</span>
                      {' · '}{when(d.opens_at)} → {when(d.closes_at)}
                      {' · '}{d.entry_count} entries{d.winner_count ? ' · ' + d.winner_count + ' winners' : ''}
                      {d.entry_fee ? ' · $1 on' : ' · free'}
                    </div>
                  </div>
                  <div className="admin-auction-actions">
                    <button className="admin-btn" onClick={function () { edit(d); }}>Edit</button>
                    <button className="admin-btn" onClick={function () { showEntries(d); }}>{entriesFor === d.id ? 'Hide' : 'Entries'}</button>
                    {d.phase === 'closed' && <button className="admin-btn" disabled={busy} onClick={function () { draw(d); }} style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}>Run Draw</button>}
                    <button className="admin-btn danger" onClick={function () { remove(d); }}>Delete</button>
                  </div>
                </div>
                {entriesFor === d.id && (
                  <div className="drop-admin-entries">
                    {!entries.length && <p className="admin-setting-desc">No entries yet.</p>}
                    {entries.map(function (e, i) {
                      return (
                        <div key={i} className={'drop-admin-entry' + (e.won ? ' won' : '')}>
                          <span>{e.won ? '★ ' + e.edition_label : ''}</span>
                          <span>{e.name}</span>
                          <span>{e.email}</span>
                          <span>{when(e.created_at)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
          {drawResult && (
            <div className="admin-success" style={{ marginTop: 16 }}>
              Draw done for “{drawResult.title}”: {drawResult.results.length} winners from {drawResult.total} entries.
              {drawResult.results.some(function (r) { return !r.sent; }) && ' Some emails failed — check the list.'}
              {' '}A summary was emailed to you.
            </div>
          )}
          <p className="admin-setting-desc" style={{ marginTop: 24 }}>
            Once entry closes, press <strong>Run Draw</strong>. Each winner gets a random holographic back variant (a 1/1 edition) that’s still for sale, and an email with a checkout link for that piece. The draw can only run once.
          </p>
        </div>
      </div>
    </div>
  );
}
