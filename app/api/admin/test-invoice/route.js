import { getDb } from '../../../../lib/db';
import { adminConfigured, testInvoiceSetup } from '../../../../lib/shopifyAdmin';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';
export const dynamic = 'force-dynamic';

const SECRET = process.env.ADMIN_SECRET;

// Admin "Test invoice setup": proves the site can bill winners their exact bid.
export async function POST(req) {
  try {
    const { secret } = await req.json();
    if (!SECRET || secret !== SECRET) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!adminConfigured()) {
      return Response.json({ error: 'Not set up: add SHOPIFY_ADMIN_TOKEN (or SHOPIFY_ADMIN_CLIENT_ID + SHOPIFY_ADMIN_CLIENT_SECRET) in Vercel.' }, { status: 400 });
    }
    const rows = await getDb()`SELECT variant_id FROM auctions WHERE variant_id IS NOT NULL ORDER BY id DESC LIMIT 1`;
    if (!rows.length) return Response.json({ error: 'No auction with a product to test against.' }, { status: 400 });
    const r = await testInvoiceSetup(rows[0].variant_id);
    return Response.json({ success: true, message: 'Invoice setup works — created test bill ' + r.name + ' for $1.00 and deleted it.' });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
