'use client';
import { useState, useEffect } from 'react';
import { useCart } from './CartContext';
import { TIERS, tierOf, TierPill, TierDot } from './TierBadge';

// Shopify "compare at" price, only when it's higher than what the piece sells for
function wasPrice(p, variant) {
  var now = variant && variant.price ? variant.price : p.priceRange.minVariantPrice;
  var was = variant ? variant.compareAtPrice : (p.compareAtPriceRange && p.compareAtPriceRange.maxVariantPrice);
  return was && now && Number(was.amount) > Number(now.amount) ? was : null;
}

function money(p) {
  if (!p) return '';
  try { return '$' + Math.round(Number(p.amount)).toLocaleString(); } catch (e) { return ''; }
}

function initials(name) {
  return name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
}

export default function Browse({ collections, auctionByVariant, auctionBid }) {
  // While a piece is on auction: "Current bid $X" (or "Starting bid $X" before it opens) instead of its shop price
  function bidLabel(p) {
    var h = liveAuctionFor(p);
    var b = h && auctionBid ? auctionBid[h] : null;
    if (!b) return null;
    return (b.upcoming ? 'Starting bid ' : 'Current bid ') + money({ amount: b.amount });
  }
  // Handle of the live auction for this product, if it's being auctioned right now
  function liveAuctionFor(p) {
    if (!auctionByVariant || !p.variants) return null;
    for (var i = 0; i < p.variants.edges.length; i++) {
      var h = auctionByVariant[p.variants.edges[i].node.id];
      if (h) return h;
    }
    return null;
  }
  // The product's real options (e.g. "1/30"…"30/30"); empty for single-option products
  function optionsOf(p) {
    if (!p || !p.variants) return [];
    var v = p.variants.edges.map(function (e) { return e.node; });
    return v.length > 1 || (v[0] && v[0].title !== 'Default Title') ? v : [];
  }
  var { addToCart, loading: cartLoading } = useCart();
  const [artist, setArtist] = useState(null);

  useEffect(function () {
    var params = new URLSearchParams(window.location.search);
    var a = params.get('artist');
    if (a) setArtist(a);
    // ?piece=<handle> (from the Home page preview) opens that piece's popup
    var piece = params.get('piece');
    if (piece) {
      var found = allProducts.find(function (p) { return p.handle === piece; });
      if (found) setModal(found);
      if (!a) setArtist('all');
    }
  }, []);
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');
  const [sale, setSale] = useState('all');
  const [modal, setModal] = useState(null);
  // Which option (variant) is chosen in the popup — defaults to the first one still for sale
  const [pick, setPick] = useState(null);
  useEffect(function () {
    if (!modal || !modal.variants) { setPick(null); return; }
    var first = modal.variants.edges.map(function (e) { return e.node; })
      .find(function (v) { return v.availableForSale !== false; });
    setPick(first ? first.id : (modal.variants.edges[0] ? modal.variants.edges[0].node.id : null));
  }, [modal]);
  var picked = modal && modal.variants
    ? (modal.variants.edges.map(function (e) { return e.node; }).find(function (v) { return v.id === pick; }) || null)
    : null;

  const seen = new Set();
  const allProducts = [];
  collections.forEach(function (c) {
    c.products.edges.forEach(function (e) {
      if (!seen.has(e.node.handle)) {
        seen.add(e.node.handle);
        allProducts.push(Object.assign({}, e.node, { collectionHandle: c.handle }));
      }
    });
  });

  var shown = [];
  if (artist !== null) {
    shown = artist === 'all'
      ? allProducts.slice()
      : allProducts.filter(function (p) { return p.collectionHandle === artist; });

    if (tier !== 'all') shown = shown.filter(function (p) { return (tierOf(p) || {}).key === tier; });
    if (status === 'for-sale') shown = shown.filter(function (p) { return p.availableForSale; });
    if (status === 'sold') shown = shown.filter(function (p) { return !p.availableForSale; });
    // sale filter only meaningful when not filtering for sold
    if (status !== 'sold') {
      if (sale === 'auction') shown = shown.filter(function (p) { return p.tags.includes('sale:auction'); });
      if (sale === 'buy-now') shown = shown.filter(function (p) { return !p.tags.includes('sale:auction'); });
    }
  }

  function handleStatus(val) {
    setStatus(val);
    if (val === 'sold') setSale('all');
  }

  function clearFilters() {
    setTier('all');
    setStatus('all');
    setSale('all');
  }

  return (
    <div>
      <div className="browse-top">
        <div className="browse-titles">
          <p className="eyebrow">The Collection</p>
          <h1 className="col-title">The Collection</h1>
          <p className="sub">Every piece in one place. Tap an artist, or filter the lot.</p>
        </div>
        <div className="browse-arow-wrap">
          <div className="arowlabel">Artists</div>
          <div className="browse-arow">
        {collections.map(function (c) {
          return (
            <button
              className={'browse-ai' + (artist === c.handle ? ' active' : '')}
              key={c.handle}
              onClick={function () { setArtist(c.handle); }}
            >
              {c.image
                ? <img className="bavimg" src={c.image.url} alt={c.title} />
                : <span className="bav">{initials(c.title)}</span>
              }
              <span className="blbl">{c.title}</span>
            </button>
          );
        })}
        <button
          className={'browse-ai' + (artist === 'all' ? ' active' : '')}
          onClick={function () { setArtist('all'); }}
        >
          <span className="bav allav">◆</span>
          <span className="blbl">All</span>
        </button>
          </div>
        </div>
      </div>

      {artist === null && (
        <div className="empty-state">
          <p>Select an artist or <strong>All</strong> to browse the collection.</p>
        </div>
      )}

      {(artist === null || artist === 'all') && (
      <div className="tier-strip">
        {TIERS.map(function (t, i) {
          return (
            <button
              type="button"
              key={t.key}
              className={'tier-box' + (tier === t.key ? ' active' : '')}
              onClick={function () { if (artist === null) setArtist('all'); setTier(tier === t.key ? 'all' : t.key); }}
              title={tier === t.key ? 'Show all editions' : 'Show only ' + t.label}
            >
              {i > 0 && <span className="tier-plus" aria-hidden="true">+</span>}
              <TierPill tier={t} />
              <span className="tier-line">{t.line}</span>
            </button>
          );
        })}
      </div>
      )}

      {artist !== null && artist !== 'all' && (function () {
        var col = collections.find(function (c) { return c.handle === artist; });
        if (!col) return null;
        return (
          <div className="artist-header">
            {col.image && <img className="artist-header-img" src={col.image.url} alt={col.title} />}
            <div className="artist-header-text">
              <div className="artist-header-name">{col.title}</div>
              {col.descriptionHtml
                ? <div className="artist-bio" dangerouslySetInnerHTML={{ __html: col.descriptionHtml }} />
                : col.description && <p className="artist-bio">{col.description}</p>
              }
            </div>
          </div>
        );
      })()}

      {artist !== null && (
        <>
          <div className="controls">
            <div className="sel">
              <select value={tier} onChange={function (e) { setTier(e.target.value); }}>
                <option value="all">All Editions</option>
                <option value="plain">Raw</option>
                <option value="ordinal">RWA</option>
                <option value="signed">Scripted</option>
              </select>
            </div>
            <div className="sel">
              <select value={status} onChange={function (e) { handleStatus(e.target.value); }}>
                <option value="all">All Status</option>
                <option value="for-sale">For Sale</option>
                <option value="sold">Sold</option>
              </select>
            </div>
            <div className={'sel' + (status === 'sold' ? ' sel-disabled' : '')}>
              <select value={sale} disabled={status === 'sold'} onChange={function (e) { setSale(e.target.value); }}>
                <option value="all">All Sales</option>
                <option value="buy-now">Buy Now</option>
                <option value="auction">Auction</option>
              </select>
            </div>
            <button className="clear-btn" onClick={clearFilters}>Clear</button>
          </div>
          <p className="bcount"><b>{shown.length}</b> works</p>
          <div className="pgrid">
            {shown.map(function (p) {
              var img = p.images.edges[0] ? p.images.edges[0].node.url : null;
              return (
                <button className="pcard" key={p.handle} onClick={function () { setModal(p); }}>
                  <div className="pimg">
                    {img ? <img src={img} alt={p.title} /> : <span className="ph">PM</span>}
                    {!p.availableForSale && <div className="sold-badge">SOLD</div>}
                    <TierDot tier={tierOf(p)} />
                  </div>
                  <div className="pm">
                    <div className="pt">{p.title}</div>
                    <div className="pfoot">
                      <span className="pp">{bidLabel(p) ? bidLabel(p) : <>{wasPrice(p) && <s className="pp-was">{money(wasPrice(p))}</s>}{money(p.priceRange.minVariantPrice)}</>}</span>
                      <span className={'btag' + (!p.availableForSale ? ' btag-sold' : '')}>
                        {!p.availableForSale ? 'Sold' : (p.tags.includes('sale:auction') || liveAuctionFor(p)) ? 'Auction' : 'Buy Now'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* How every piece is made — facts from the About page ("The Work") */}
      <section className="made">
        <p className="eyebrow">How It&rsquo;s Made</p>
        <h2 className="made-title">Every piece starts <span>RAW</span>.</h2>
        <p className="made-intro">
          <strong>Every PocketMountz is made this way first</strong>, whether it ends up RAW, RWA or SCRIPTED.
          Built, not printed. Each one is a hand-finished fine art object, made with real
          artists and built to last. The result holds up under a loupe.
        </p>
        <div className="made-steps">
          {[
            { t: 'Archival Ink', b: 'The artwork is reproduced in archival pigmented ink on metallic pearl paper.' },
            { t: 'Museum Glass', b: 'The print is face-mounted to museum glass.' },
            { t: 'Cotton Backing', b: 'Backed with duck-woven cotton watercolor paper.' },
            { t: 'Diamond Edge', b: 'Finished by hand with a diamond edge.' },
          ].map(function (s, i) {
            return (
              <div className="made-step" key={s.t}>
                <div className="made-num">0{i + 1} — {s.t}</div>
                <p>{s.b}</p>
              </div>
            );
          })}
        </div>
        <h3 className="made-sub">Inside every <span>RWA</span> and <span>SCRIPTED</span> piece</h3>
        <p className="made-intro" style={{ marginBottom: 16 }}>
          On top of everything above, these pieces are embedded with a Bitcoin Ordinal Inscription: a permanent, public, on-chain record of the
          piece that anyone can verify. Two things sealed inside the piece connect the object to that record.
        </p>
        <div className="made-steps made-steps-2">
          <div className="made-step">
            <div className="made-num">NFC Tag</div>
            <p>An archival, library-grade NFC tag, built to last for centuries, like the piece itself. Tap it with
              your phone and it opens the piece&rsquo;s actual Ordinal Inscription on-chain.</p>
          </div>
          <div className="made-step">
            <div className="made-num">SeedPod</div>
            <p>The SeedPod holds the seed phrase to the Bitcoin wallet that holds the inscription, sealed inside the
              piece. The art and the keys to its on-chain record travel together.</p>
          </div>
        </div>
      </section>

      {modal && (
        <div className="modal-overlay" onClick={function () { setModal(null); }}>
          <div className="modal-box" onClick={function (e) { e.stopPropagation(); }}>
            <button className="modal-close" onClick={function () { setModal(null); }}>✕</button>
            <div className="modal-img">
              {modal.images.edges[0]
                ? <img src={modal.images.edges[0].node.url} alt={modal.title} />
                : <span className="ph">PM</span>
              }
              {!modal.availableForSale && <div className="modal-sold-banner">SOLD</div>}
              {tierOf(modal) && <div className="modal-tier"><TierPill tier={tierOf(modal)} /></div>}
            </div>
            <div className="modal-info">
              <h2>{modal.title}</h2>
              <div className="modal-price">{bidLabel(modal) ? bidLabel(modal) : <>{wasPrice(modal, picked) && <s className="pp-was">{money(wasPrice(modal, picked))}</s>}{money(picked && picked.price ? picked.price : modal.priceRange.minVariantPrice)}</>}</div>
              {modal.availableForSale && optionsOf(modal).length > 0 && !liveAuctionFor(modal) && !modal.tags.includes('sale:auction') && (
                <div className="modal-options">
                  <div className="modal-options-label">Choose your number{picked ? ': ' + picked.title : ''}</div>
                  <div className="modal-options-grid" role="radiogroup" aria-label="Choose an option">
                    {optionsOf(modal).map(function (v) {
                      var soldOut = v.availableForSale === false;
                      return (
                        <button
                          type="button"
                          key={v.id}
                          role="radio"
                          aria-checked={pick === v.id}
                          disabled={soldOut}
                          title={soldOut ? v.title + ' — sold' : v.title}
                          className={'modal-option' + (pick === v.id ? ' active' : '') + (soldOut ? ' sold' : '')}
                          onClick={function () { setPick(v.id); }}
                        >{v.title}</button>
                      );
                    })}
                  </div>
                </div>
              )}
              {modal.availableForSale
                ? modal.description && <p className="modal-desc">{modal.description}</p>
                : modal.tags.includes('tier:ordinal') && (
                    <a className="modal-vault-link" href="https://pocketmounts.com" target="_blank" rel="noopener noreferrer">View on the Ordinal Vault →</a>
                  )
              }
              {modal.tags.filter(function (t) { return t.indexOf('tier:') !== 0; }).length > 0 && (
                <div className="modal-tags">
                  {modal.tags.filter(function (t) { return t.indexOf('tier:') !== 0; }).map(function (t) {
                    return <span className="modal-tag" key={t}>{t.replace(':', ' · ')}</span>;
                  })}
                </div>
              )}
              {modal.availableForSale && (
                (modal.tags.includes('sale:auction') || liveAuctionFor(modal))
                  ? <a className="btn gold modal-btn" href={liveAuctionFor(modal) ? '/auction/' + encodeURIComponent(liveAuctionFor(modal)) : '/auctions'}>View Auction</a>
                  : <button
                      className="btn gold modal-btn"
                      disabled={cartLoading}
                      onClick={function () {
                        // the number chosen in the picker (or the only option)
                        var variantId = pick || (modal.variants && modal.variants.edges[0] ? modal.variants.edges[0].node.id : null);
                        if (variantId) { addToCart(variantId); setModal(null); }
                      }}
                    >
                      {cartLoading ? 'Adding…' : 'Add to Cart'}
                    </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
