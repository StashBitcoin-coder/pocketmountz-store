'use client';
import { useState, useEffect } from 'react';
import { tierOf, TierPill } from './TierBadge';

// "View the piece" popup used on auction pages — same look as the Collection popup,
// opens in place (no page change). Loads the piece from /api/piece/<shopify handle>.
export default function PieceModal({ handle, onClose, backLabel }) {
  var [piece, setPiece] = useState(null);
  var [error, setError] = useState('');

  useEffect(function () {
    fetch('/api/piece/' + encodeURIComponent(handle))
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d.error) setError(d.error); else setPiece(d); })
      .catch(function () { setError('Could not load piece'); });
  }, [handle]);

  useEffect(function () {
    function onKey(e) { if (e.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKey);
    return function () { window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  var img = piece && piece.images.edges[0] ? piece.images.edges[0].node.url : null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={function (e) { e.stopPropagation(); }} role="dialog" aria-modal="true" aria-label={piece ? piece.title : 'Piece details'}>
        <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        <div className="modal-img">
          {img ? <img src={img} alt={piece.title} /> : <span className="ph">PM</span>}
          {piece && <div className="modal-tier"><TierPill tier={tierOf(piece)} /></div>}
        </div>
        <div className="modal-info">
          {!piece && !error && <p className="modal-desc">Loading…</p>}
          {error && <p className="modal-desc">{error}</p>}
          {piece && (
            <>
              <h2>{piece.title}</h2>
              {piece.description && <p className="modal-desc">{piece.description}</p>}
              {piece.tags.includes('tier:ordinal') && (
                <a className="modal-vault-link" href="https://pocketmounts.com" target="_blank" rel="noopener noreferrer">View on the Ordinal Vault →</a>
              )}
              {piece.tags.filter(function (t) { return t.indexOf('tier:') !== 0; }).length > 0 && (
                <div className="modal-tags">
                  {piece.tags.filter(function (t) { return t.indexOf('tier:') !== 0; }).map(function (t) {
                    return <span className="modal-tag" key={t}>{t.replace(':', ' · ')}</span>;
                  })}
                </div>
              )}
              <button className="btn gold modal-btn" onClick={onClose}>{backLabel || 'Back to the auction'}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
