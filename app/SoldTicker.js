'use client';
import { useState, useEffect } from 'react';
import { SOLD_COMPS } from '../lib/soldComps';

// Rotating "recently sold" banner in the header. One sale at a time, fades every 4s,
// pauses on hover, each links to its eBay listing.
export default function SoldTicker() {
  var comps = SOLD_COMPS.filter(function (c) { return c.url; });
  var [i, setI] = useState(0);
  var [paused, setPaused] = useState(false);

  useEffect(function () {
    if (paused || comps.length < 2) return;
    var t = setInterval(function () {
      setI(function (n) { return (n + 1) % comps.length; });
    }, 4000);
    return function () { clearInterval(t); };
  }, [paused, comps.length]);

  if (!comps.length) return null;

  return (
    <div
      className="sold-ticker"
      onMouseEnter={function () { setPaused(true); }}
      onMouseLeave={function () { setPaused(false); }}
      aria-label="Recent PocketMountz sales"
    >
      {comps.map(function (c, n) {
        return (
          <a
            key={n}
            href={c.url}
            target="_blank"
            rel="noopener noreferrer"
            className={'st-item' + (n === i ? ' on' : '')}
            aria-hidden={n !== i}
            tabIndex={n === i ? 0 : -1}
          >
            <span className="st-pill">Sold</span>
            <span className="st-title">{c.title || 'PocketMountz on eBay'}</span>
            {c.price && <span className="st-price">{c.price}</span>}
            <span className="st-arrow" aria-hidden="true">↗</span>
          </a>
        );
      })}
    </div>
  );
}
