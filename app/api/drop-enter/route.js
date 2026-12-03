import { getDb } from '../../../lib/db';
import { Resend } from 'resend';
import { EMAIL_FROM, EMAIL_REPLY_TO } from '../../../lib/email';
import { ensureDropTables, phaseOf, checkoutFor, DROP_REGISTRATION_VARIANT } from '../../../lib/drops';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

const resend = new Resend(process.env.RESEND_API_KEY);

// Free entry, two steps:
//  { action:'send-code', drop_id, email }            → emails a 6-digit code
//  { action:'enter', drop_id, name, email, code }    → checks the code, records the entry
export async function POST(req) {
  try {
    const body = await req.json();
    const action = body.action;
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const dropId = Number(body.drop_id);
    if (!email || !email.includes('@') || email.length > 200) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
    if (!dropId) return Response.json({ error: 'Missing drop.' }, { status: 400 });

    const sql = getDb();
    await ensureDropTables(sql);
    const rows = await sql`SELECT * FROM drops WHERE id = ${dropId}`;
    if (!rows.length) return Response.json({ error: 'Drop not found.' }, { status: 404 });
    const drop = rows[0];
    if (phaseOf(drop) !== 'open') return Response.json({ error: 'Entry for this drop is not open.' }, { status: 400 });

    const existing = await sql`SELECT id FROM drop_entries WHERE drop_id = ${String(dropId)} AND email = ${email} AND verified = true`;

    if (action === 'send-code') {
      if (existing.length) return Response.json({ success: true, already: true });
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expires = new Date(Date.now() + 10 * 60 * 1000);
      await sql`INSERT INTO email_verifications (email, code, expires_at) VALUES (${email}, ${code}, ${expires})`;
      await resend.emails.send({
        from: EMAIL_FROM,
        reply_to: EMAIL_REPLY_TO,
        to: email,
        subject: 'PocketMountz — Your drop entry code',
        html: `
          <div style="font-family:sans-serif;max-width:400px;margin:0 auto;">
            <h2 style="color:#C8A44A;">PocketMountz Drop</h2>
            <p>Your code to enter the <strong>${escapeHtml(drop.title)}</strong> drop is:</p>
            <div style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#0C0C0C;background:#f5f5f5;padding:20px;text-align:center;border-radius:8px;">${code}</div>
            <p style="color:#888;font-size:13px;">Expires in 10 minutes. Do not share this code.</p>
          </div>
        `,
      });
      return Response.json({ success: true });
    }

    if (action === 'enter') {
      if (!name || name.length > 100) return Response.json({ error: 'Please enter your name.' }, { status: 400 });
      if (existing.length) return Response.json({ success: true, already: true });
      const code = String(body.code || '').trim();
      const v = await sql`
        SELECT id FROM email_verifications
        WHERE email = ${email} AND code = ${code} AND expires_at > NOW() AND used = false
        ORDER BY created_at DESC LIMIT 1
      `;
      if (!v.length) return Response.json({ error: 'That code is wrong or expired.' }, { status: 400 });
      await sql`UPDATE email_verifications SET used = true WHERE id = ${v[0].id}`;
      await sql`INSERT INTO drop_entries (name, email, drop_id, verified) VALUES (${name}, ${email}, ${String(dropId)}, true)`;

      // Optional $1 registration (switched on per drop in the admin)
      let checkoutUrl = null;
      if (drop.entry_fee) {
        try { checkoutUrl = await checkoutFor(DROP_REGISTRATION_VARIANT, email); } catch (e) {}
      }
      return Response.json({ success: true, checkout_url: checkoutUrl });
    }

    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
