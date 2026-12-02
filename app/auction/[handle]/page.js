import { getDb } from '../../../lib/db';
import Header from '../../Header';
import PageBackdrop from '../../PageBackdrop';
import AuctionClient from './AuctionClient';
import { notFound } from 'next/navigation';
import { withShopHandle } from '../../../lib/auctionLinks';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

export const dynamic = 'force-dynamic';

export default async function AuctionPage({ params }) {
  const { handle: rawHandle } = await params;
  // Addresses with spaces/brackets arrive encoded (%20 etc.) — decode before looking up
  let handle = rawHandle;
  try { handle = decodeURIComponent(rawHandle); } catch (e) {}
  const sql = getDb();
  // Public page: no winner name/email — see /api/auction/[handle] for the same rule.
  // variant_id is only used here to find the Shopify product link, then dropped.
  const rows = await sql`SELECT id, product_handle, product_title, variant_id, image_url, starting_bid, reserve_price, current_bid, bid_count, starts_at, ends_at, status FROM auctions WHERE product_handle = ${handle}`;
  if (!rows.length) notFound();
  const auction = await withShopHandle(rows[0]);

  return (
    <>
      <PageBackdrop />
      <Header />
      <div className="wrap">
        <AuctionClient auction={auction} />
      </div>
    </>
  );
}
