import { getDb } from '../../../../lib/db';
import { withShopHandle } from '../../../../lib/auctionLinks';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

export const dynamic = 'force-dynamic';

// PUBLIC endpoint — the auction page polls this. Only send what the page shows:
// never bidder emails, max (auto-bid) amounts, or the winner's identity.
export async function GET(req, { params }) {
  const { handle } = await params;
  try {
    const sql = getDb();
    const rows = await sql`
      SELECT id, product_handle, product_title, variant_id, image_url,
        starting_bid, reserve_price, current_bid, bid_count, starts_at, ends_at, status,
        (SELECT json_agg(json_build_object(
            'id', b.id,
            'bidder_name', split_part(b.bidder_name, ' ', 1),
            'amount', b.amount,
            'created_at', b.created_at
          ) ORDER BY b.created_at DESC)
         FROM bids b WHERE b.auction_id = auctions.id AND b.verified = true) as bids
      FROM auctions WHERE product_handle = ${handle}
    `;
    if (!rows.length) return Response.json({ error: 'Auction not found' }, { status: 404 });
    // variant_id is swapped for the public Shopify product handle (for the image link)
    return Response.json(await withShopHandle(rows[0]), {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
  } catch (e) {
    console.error('Auction lookup error:', e);
    return Response.json({ error: 'Could not load auction' }, { status: 500 });
  }
}
