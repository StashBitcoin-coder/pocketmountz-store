'use client';
import { useState, useEffect } from 'react';
import AuctionClient from '../auction/[handle]/AuctionClient';
import AuctionCard from './AuctionCard';

function Header({ eyebrow }) {
  return (
    <div className="page-hed">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="col-title">Auction</h1>
      <p className="sub">One piece. Highest bid wins.</p>
    </div>
  );
}

export default function AuctionsClient() {
  var [auctions, setAuctions] = useState([]);
  var [lastEnded, setLastEnded] = useState(null);
  var [loading, setLoading] = useState(true);
  var [featuredEnded, setFeaturedEnded] = useState(false);

  useEffect(function () {
    fetch('/api/auctions')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.auctions) setAuctions(data.auctions);
        if (data.last_ended) setLastEnded(data.last_ended);
        setLoading(false);
      })
      .catch(function () { setLoading(false); });
  }, []);

  if (loading) {
    return <div className="auctions-page"><Header /><p className="auctions-empty">Loading…</p></div>;
  }

  if (auctions.length === 0) {
    if (lastEnded) {
      return (
        <div className="auctions-page">
          <Header eyebrow="Last Auction" />
          <p className="auctions-empty">No live auction right now. Check back soon — here's how the last one finished.</p>
          <AuctionClient auction={lastEnded} />
        </div>
      );
    }
    return (
      <div className="auctions-page">
        <Header />
        <p className="auctions-empty">No active auctions right now. Check back soon.</p>
      </div>
    );
  }

  var featured = auctions[0];
  var rest = auctions.slice(1);
  var featuredUpcoming = featured.starts_at && new Date(featured.starts_at) > new Date();

  return (
    <div className="auctions-page">
      <Header eyebrow={featuredEnded ? 'Auction Ended' : featuredUpcoming ? 'Coming Up' : 'Live Now'} />
      <AuctionClient auction={featured} onEnded={function () { setFeaturedEnded(true); }} />
      {rest.length > 0 && (
        <div className="auctions-more">
          <h2 className="auctions-more-title">More Auctions</h2>
          <div className="auctions-grid">
            {rest.map(function (a) { return <AuctionCard key={a.id} auction={a} />; })}
          </div>
        </div>
      )}
    </div>
  );
}
