import { getDb } from '../../../lib/db';
import Header from '../../Header';
import PageBackdrop from '../../PageBackdrop';
import AuctionClient from './AuctionClient';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AuctionPage({ params }) {
  const { handle } = await params;
  const sql = getDb();
  // Public page: no winner name/email or variant — see /api/auction/[handle] for the same rule
  const rows = await sql`SELECT id, product_handle, product_title, image_url, starting_bid, reserve_price, current_bid, bid_count, starts_at, ends_at, status FROM auctions WHERE product_handle = ${handle}`;
  if (!rows.length) notFound();
  const auction = rows[0];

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
