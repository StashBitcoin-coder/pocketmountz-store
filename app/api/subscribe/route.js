import { getDb } from '../../../lib/db';

export const dynamic = 'force-dynamic';

// Adds the email to Shopify customers (subscribed to email marketing), the same way
// the coming-soon page (pocketmountz-site/api/subscribe.js) does. Needs these settings
// in Vercel: SHOPIFY_STORE, SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET.
async function addToShopify(email) {
  const STORE = process.env.SHOPIFY_STORE;
  const CID = process.env.SHOPIFY_CLIENT_ID;
  const SECRET = process.env.SHOPIFY_CLIENT_SECRET;
  if (!STORE || !CID || !SECRET) return { ok: false, reason: 'Shopify settings missing' };

  const form = new URLSearchParams();
  form.set('grant_type', 'client_credentials');
  form.set('client_id', CID);
  form.set('client_secret', SECRET);
  const tokRes = await fetch(`https://${STORE}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form.toString(),
  });
  const tok = await tokRes.json().catch(() => null);
  if (!tokRes.ok || !tok || !tok.access_token) return { ok: false, reason: 'Shopify auth failed (' + tokRes.status + ')' };

  const cRes = await fetch(`https://${STORE}/admin/api/2025-10/customers.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': tok.access_token, Accept: 'application/json' },
    body: JSON.stringify({
      customer: {
        email,
        tags: 'pocketmountz-store',
        email_marketing_consent: { state: 'subscribed', opt_in_level: 'single_opt_in' },
      },
    }),
  });
  if (cRes.ok) return { ok: true };
  const text = await cRes.text();
  if (cRes.status === 422 && text.toLowerCase().includes('taken')) return { ok: true, existing: true };
  return { ok: false, reason: 'Shopify create failed (' + cRes.status + '): ' + text.slice(0, 200) };
}

export async function POST(req) {
  try {
    const body = await req.json();

    // Hidden spam trap — real visitors never fill it in
    if (body.website) return Response.json({ success: true });

    const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
    }
    const source = String(body.source || 'home').slice(0, 50);

    // Backup copy in our own database, so no sign-up is lost if Shopify hiccups
    let savedLocally = false;
    try {
      const sql = getDb();
      await sql`
        CREATE TABLE IF NOT EXISTS subscribers (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          source TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        INSERT INTO subscribers (email, source)
        VALUES (${email}, ${source})
        ON CONFLICT (email) DO NOTHING
      `;
      savedLocally = true;
    } catch (e) {
      console.error('Subscribe: database save failed:', e);
    }

    let shopify = { ok: false, reason: 'not attempted' };
    try {
      shopify = await addToShopify(email);
    } catch (e) {
      shopify = { ok: false, reason: String(e) };
    }
    if (!shopify.ok) console.error('Subscribe: Shopify add failed:', shopify.reason);

    if (!savedLocally && !shopify.ok) {
      return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
    return Response.json({ success: true });
  } catch (e) {
    console.error('Subscribe error:', e);
    return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
