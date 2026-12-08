import { getDb } from '../../../lib/db';
import { withShopHandle } from '../../../lib/auctionLinks';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

export const dynamic = 'force-dynamic';

// How a finished auction turned out. Mirrors the rules in /api/cron/end-auctions.
function outcomeOf(a) {
  if (!a.bid_count || Number(a.bid_count) === 0) return 'no_bids';
  if (a.reserve_price && Number(a.current_bid) < Number(a.reserve_price)) return 'reserve_not_met';
  return 'sold';
}

export async function GET() {
  try {
    const sql = getDb();

    const settingRows = await sql`SELECT value FROM site_settings WHERE key = 'multi_auction_mode'`.catch(() => []);
    const multiMode = settingRows[0]?.value === 'true';

    // Live = marked active AND its end time hasn't passed yet.
    const auctions = await sql`
      SELECT id, product_handle, product_title, variant_id, image_url,
        starting_bid, reserve_price, current_bid, bid_count, starts_at, ends_at, status
      FROM auctions
      WHERE status = 'active' AND ends_at > NOW()
      ORDER BY (starts_at > NOW()) ASC, ends_at ASC
    `;

    // variant_id is swapped for the public Shopify product handle (for the image link)
    const result = await Promise.all((multiMode ? auctions : auctions.slice(0, 1)).map(withShopHandle));

    // Nothing live: send back the most recently finished auction instead.
    // Includes auctions whose time ran out but the cron job hasn't closed yet.
    // Winner name/email are deliberately NOT selected — this is public.
    let lastEnded = null;
    if (result.length === 0) {
      const rows = await sql`
        SELECT id, product_handle, product_title, variant_id, image_url,
          starting_bid, reserve_price, current_bid, bid_count, starts_at, ends_at, status
        FROM auctions
        WHERE status IN ('ended', 'no_bids', 'reserve_not_met')
           OR (status = 'active' AND ends_at <= NOW())
        ORDER BY ends_at DESC
        LIMIT 1
      `;
      if (rows[0]) lastEnded = { ...(await withShopHandle(rows[0])), status: 'ended', outcome: outcomeOf(rows[0]) };
    }

    return Response.json({ auctions: result, last_ended: lastEnded, multi_mode: multiMode }, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
