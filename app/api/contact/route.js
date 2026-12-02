import { getDb } from '../../../lib/db';
import { Resend } from 'resend';
import { EMAIL_FROM } from '../../../lib/email';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

export const dynamic = 'force-dynamic';

const resend = new Resend(process.env.RESEND_API_KEY);

// Where inquiries are emailed. Set CONTACT_TO in Vercel to change it.
const CONTACT_TO = process.env.CONTACT_TO || 'photosurfbud@gmail.com';

const TYPES = {
  general: 'General Question',
  media: 'Media',
  wholesale: 'Wholesale',
  artist: 'Artist Application',
};

// Extra fields allowed per inquiry type (label shown in the email)
const EXTRA = {
  media: { outlet: 'Outlet / publication' },
  wholesale: { business: 'Business name', website: 'Website' },
  artist: { portfolio: 'Portfolio link', instagram: 'Instagram' },
  general: {},
};

function clean(v, max) {
  return String(v || '').trim().slice(0, max);
}

function esc(s) {
  return s.replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

export async function POST(req) {
  try {
    const body = await req.json();

    // Hidden field real people never fill in — bots do. Pretend success.
    if (body.company_url) return Response.json({ success: true });

    const type = TYPES[body.type] ? body.type : 'general';
    const name = clean(body.name, 120);
    const email = clean(body.email, 200);
    const message = clean(body.message, 5000);

    if (!name) return Response.json({ error: 'Please enter your name.' }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: 'Please enter a valid email.' }, { status: 400 });
    if (!message) return Response.json({ error: 'Please write a message.' }, { status: 400 });

    const details = {};
    Object.keys(EXTRA[type]).forEach(function (k) {
      const v = clean(body[k], 500);
      if (v) details[k] = v;
    });

    // Save first so nothing is lost even if the email fails
    const sql = getDb();
    await sql`
      CREATE TABLE IF NOT EXISTS inquiries (
        id SERIAL PRIMARY KEY,
        type TEXT NOT NULL,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        message TEXT NOT NULL,
        details JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      INSERT INTO inquiries (type, name, email, message, details)
      VALUES (${type}, ${name}, ${email}, ${message}, ${JSON.stringify(details)})
    `;

    const rows = Object.keys(details).map(function (k) {
      return `<tr><td style="padding:4px 12px 4px 0;color:#888;">${esc(EXTRA[type][k])}</td><td style="padding:4px 0;">${esc(details[k])}</td></tr>`;
    }).join('');

    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: CONTACT_TO,
      reply_to: email,
      subject: `[${TYPES[type]}] ${name}`,
      html: `
        <div style="font-family:sans-serif;max-width:560px;">
          <h2 style="color:#C8A44A;margin:0 0 4px;">New ${esc(TYPES[type])} inquiry</h2>
          <p style="color:#888;margin:0 0 16px;">From the PocketMountz contact form — hit Reply to answer ${esc(name)} directly.</p>
          <table style="font-size:14px;margin-bottom:16px;">
            <tr><td style="padding:4px 12px 4px 0;color:#888;">Name</td><td style="padding:4px 0;">${esc(name)}</td></tr>
            <tr><td style="padding:4px 12px 4px 0;color:#888;">Email</td><td style="padding:4px 0;">${esc(email)}</td></tr>
            ${rows}
          </table>
          <div style="white-space:pre-wrap;font-size:15px;line-height:1.6;border-left:3px solid #C8A44A;padding-left:14px;">${esc(message)}</div>
        </div>
      `,
    });
    if (error) console.error('Contact email failed (inquiry was saved):', error);

    return Response.json({ success: true });
  } catch (e) {
    console.error('Contact form error:', e);
    return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
