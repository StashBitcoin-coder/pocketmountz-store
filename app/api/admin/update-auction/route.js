import { getDb } from '../../../../lib/db';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

const SECRET = process.env.ADMIN_SECRET;

// '' or null from the form means "clear it" for optional number fields
function numOrNull(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function POST(req) {
  try {
    const { secret, original_handle, product_handle, ...fields } = await req.json();

    if (!SECRET || secret !== SECRET) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Which auction to change: its handle before any edits (so renaming the handle works)
    const target = original_handle || product_handle;
    if (!target) return Response.json({ error: 'product_handle required' }, { status: 400 });

    const sql = getDb();
    const found = await sql`SELECT id FROM auctions WHERE product_handle = ${target}`;
    if (!found.length) return Response.json({ error: 'Auction not found: ' + target }, { status: 404 });
    const id = found[0].id;

    if (fields.image_url !== undefined) {
      await sql`UPDATE auctions SET image_url = ${fields.image_url} WHERE id = ${id}`;
    }
    if (fields.product_title !== undefined && fields.product_title !== '') {
      await sql`UPDATE auctions SET product_title = ${fields.product_title} WHERE id = ${id}`;
    }
    if (fields.variant_id !== undefined && fields.variant_id !== '') {
      await sql`UPDATE auctions SET variant_id = ${fields.variant_id} WHERE id = ${id}`;
    }
    if (fields.starting_bid !== undefined && numOrNull(fields.starting_bid) !== null) {
      await sql`UPDATE auctions SET starting_bid = ${numOrNull(fields.starting_bid)} WHERE id = ${id}`;
    }
    if (fields.reserve_price !== undefined) {
      // blank = no reserve
      await sql`UPDATE auctions SET reserve_price = ${numOrNull(fields.reserve_price)} WHERE id = ${id}`;
    }
    if (fields.starts_at) {
      await sql`UPDATE auctions SET starts_at = ${new Date(fields.starts_at)} WHERE id = ${id}`;
    }
    if (fields.ends_at) {
      await sql`UPDATE auctions SET ends_at = ${new Date(fields.ends_at)} WHERE id = ${id}`;
    }
    if (fields.status !== undefined) {
      await sql`UPDATE auctions SET status = ${fields.status} WHERE id = ${id}`;
    }
    if (product_handle && product_handle !== target) {
      const clash = await sql`SELECT id FROM auctions WHERE product_handle = ${product_handle} AND id <> ${id}`;
      if (clash.length) return Response.json({ error: 'Another auction already uses the handle "' + product_handle + '"' }, { status: 400 });
      await sql`UPDATE auctions SET product_handle = ${product_handle} WHERE id = ${id}`;
    }

    const rows = await sql`SELECT * FROM auctions WHERE id = ${id}`;
    return Response.json({ success: true, auction: rows[0] });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
