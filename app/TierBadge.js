// Edition labels. Shopify tags stay tier:plain / tier:ordinal / tier:signed;
// customers see them as RAW / RWA / SCRIPTED.
export const TIERS = [
  { key: 'plain', label: 'RAW', btc: false, line: 'RAW: the PocketMountz piece.' },
  { key: 'ordinal', label: 'RWA', btc: true, line: 'Real World Asset: the piece, embedded with a Bitcoin Ordinal Inscription.' },
  { key: 'signed', label: 'SCRIPTED', btc: true, line: 'Scripted: the piece AUTOGRAPHED and embedded with a Bitcoin Ordinal Inscription.' },
];

export function tierOf(p) {
  if (!p || !p.tags) return null;
  // highest tier wins if a product somehow has more than one
  for (var i = TIERS.length - 1; i >= 0; i--) {
    if (p.tags.includes('tier:' + TIERS[i].key)) return TIERS[i];
  }
  // no tier tag in Shopify = the plain piece = RAW
  return TIERS[0];
}

// Bitcoin "B" mark, drawn so it doesn't depend on the font having ₿
export function BtcLogo({ size }) {
  return (
    <svg className="btc-logo" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <g transform="rotate(14 12 12)">
        <path d="M8 6h5.2a3 3 0 0 1 0 6H8zM8 12h6a3 3 0 0 1 0 6H8zM6.5 6H8M6.5 18H8M10 4v2M13 4v2M10 18v2M13 18v2" />
      </g>
    </svg>
  );
}

// Full pill: label (+ BTC logo for RWA / SCRIPTED). Used in the popup and the explainer strip.
export function TierPill({ tier }) {
  if (!tier) return null;
  return (
    <span className={'tier-pill tier-' + tier.key}>
      {tier.btc && <BtcLogo size={20} />}
      {tier.label}
    </span>
  );
}

// Thumbnail dot: just the BTC logo in the coloured circle (RWA / SCRIPTED only)
export function TierDot({ tier }) {
  if (!tier || !tier.btc) return null;
  return (
    <span className={'tier-dot tier-' + tier.key} title={tier.label} aria-label={tier.label}>
      <BtcLogo size={18} />
    </span>
  );
}
