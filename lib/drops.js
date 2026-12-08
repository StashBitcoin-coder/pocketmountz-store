// Drops: one row per drop (set up on /admin/drop), entries in drop_entries.
// Entry is free with an email code; the $1 "Drop Registration" payment can be switched on per drop.
import { getDb } from './db';

export const STORE_DOMAIN = 'qwgc1w-vx.myshopify.com';
export const STOREFRONT_TOKEN = '8cd7493b55b1de0d87a7fbdd991fae1a';
// Shopify product "Drop Registration" ($1) — used only when a drop has the $1 switch on
export const DROP_REGISTRATION_VARIANT = 'gid://shopify/ProductVariant/68404854128939';

let ready = false;
export async function ensureDropTables(sql) {
  if (ready) return;
  await sql`
    CREATE TABLE IF NOT EXISTS drops (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT,
      description TEXT,
      product_handle TEXT,
      image_url TEXT,
      price NUMERIC,
      edition INTEGER,
      opens_at TIMESTAMPTZ NOT NULL,
      closes_at TIMESTAMPTZ NOT NULL,
      published BOOLEAN NOT NULL DEFAULT false,
      entry_fee BOOLEAN NOT NULL DEFAULT false,
      drawn_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS drop_entries (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      drop_id TEXT NOT NULL DEFAULT 'drop-1',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE drop_entries ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE drop_entries ADD COLUMN IF NOT EXISTS won BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE drop_entries ADD COLUMN IF NOT EXISTS edition_label TEXT`;
  await sql`ALTER TABLE drop_entries ADD COLUMN IF NOT EXISTS variant_id TEXT`;
  await sql`ALTER TABLE drop_entries ADD COLUMN IF NOT EXISTS checkout_url TEXT`;
  ready = true;
}

// Where a drop is right now: draft | upcoming | open | closed | drawn
export function phaseOf(d, now) {
  now = now || Date.now();
  if (!d.published) return 'draft';
  if (d.drawn_at) return 'drawn';
  if (now < new Date(d.opens_at).getTime()) return 'upcoming';
  if (now < new Date(d.closes_at).getTime()) return 'open';
  return 'closed';
}

// The drop the public page shows: an open one first, then the next upcoming, then the latest finished.
export async function getCurrentDrop() {
  const sql = getDb();
  await ensureDropTables(sql);
  const rows = await sql`SELECT * FROM drops WHERE published = true ORDER BY opens_at DESC`;
  if (!rows.length) return null;
  const now = Date.now();
  const withPhase = rows.map(function (r) { return Object.assign({}, r, { phase: phaseOf(r, now) }); });
  const pick =
    withPhase.find(function (r) { return r.phase === 'open'; }) ||
    withPhase.filter(function (r) { return r.phase === 'upcoming'; })
      .sort(function (a, b) { return new Date(a.opens_at) - new Date(b.opens_at); })[0] ||
    withPhase[0];
  const out = publicDrop(pick);
  // the drop price is always the live Shopify price (what winners pay)
  out.shop_price = null;
  if (pick.product_handle) {
    try {
      const p = await storefront('query($h:String!){ product(handle:$h){ priceRange{ minVariantPrice{ amount } maxVariantPrice{ amount } } compareAtPriceRange{ maxVariantPrice{ amount } } } }', { h: pick.product_handle });
      if (p && p.product) {
        out.shop_price = Number(p.product.priceRange.minVariantPrice.amount);
        // if edition numbers have different prices, show the range
        out.shop_price_max = Number(p.product.priceRange.maxVariantPrice.amount);
        // Shopify "compare at" price (shown crossed out when higher)
        const was = p.product.compareAtPriceRange ? Number(p.product.compareAtPriceRange.maxVariantPrice.amount) : 0;
        out.shop_compare = was > out.shop_price ? was : null;
      }
    } catch (e) {}
  }
  return out;
}

export function publicDrop(d) {
  return {
    id: d.id,
    title: d.title,
    subtitle: d.subtitle || '',
    description: d.description || '',
    product_handle: d.product_handle || '',
    image_url: d.image_url || '',
    price: d.price != null ? Number(d.price) : null,
    edition: d.edition != null ? Number(d.edition) : null,
    opens_at: new Date(d.opens_at).toISOString(),
    closes_at: new Date(d.closes_at).toISOString(),
    entry_fee: !!d.entry_fee,
    phase: d.phase || phaseOf(d),
  };
}

export async function storefront(query, variables) {
  const res = await fetch(`https://${STORE_DOMAIN}/api/2024-01/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': STOREFRONT_TOKEN },
    body: JSON.stringify({ query, variables }),
    cache: 'no-store',
  });
  const j = await res.json();
  return j.data;
}

// A Shopify checkout link for one variant, with the buyer's email filled in
export async function checkoutFor(variantId, email) {
  const d = await storefront(
    'mutation($input:CartInput!){cartCreate(input:$input){cart{checkoutUrl}userErrors{message}}}',
    { input: { lines: [{ merchandiseId: variantId, quantity: 1 }], buyerIdentity: email ? { email } : undefined } }
  );
  const url = d && d.cartCreate && d.cartCreate.cart && d.cartCreate.cart.checkoutUrl;
  return url ? url.replace(/^https?:\/\/[^/]+/, `https://${STORE_DOMAIN}`) : null;
}

// Fair shuffle using the crypto random generator
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

// Shopify handles of products currently on the Drop page (switched on in the admin).
// These are hidden from the Collection and Home pages so nobody can buy around the draw.
export async function dropProductHandles() {
  const sql = getDb();
  await ensureDropTables(sql);
  const rows = await sql`SELECT product_handle FROM drops WHERE published = true AND product_handle IS NOT NULL`;
  return new Set(rows.map(function (r) { return r.product_handle; }));
}
