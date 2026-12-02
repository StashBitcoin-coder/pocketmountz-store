import { getDb } from '../../../lib/db';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

export const dynamic = 'force-dynamic';

// Hands the email to the coming-soon site's sign-up service (pocketmountz-site/api/subscribe.js),
// which adds it to the Canvas Shopify customer list. One list for every sign-up.
// Uses the coming-soon project's permanent Vercel address (not pocketmountz.com), so this keeps
// working after pocketmountz.com is moved to point at this store.
const SIGNUP_FORWARD_URL = process.env.SIGNUP_FORWARD_URL || 'https://pocketmountz-site.vercel.app/api/subscribe';

async function addToShopify(email) {
  const res = await fetch(SIGNUP_FORWARD_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email }),
  });
  const text = await res.text();
  if (res.ok) return { ok: true };
  return { ok: false, reason: 'Sign-up service failed (' + res.status + '): ' + text.slice(0, 200) };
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
