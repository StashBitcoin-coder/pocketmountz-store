import { getDb } from '../../../../lib/db';
import { Resend } from 'resend';
import { EMAIL_FROM, EMAIL_REPLY_TO } from '../../../../lib/email';
import { ensureDropTables, phaseOf, storefront, checkoutFor, shuffle } from '../../../../lib/drops';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

const SECRET = process.env.ADMIN_SECRET;
const OWNER_EMAIL = process.env.CONTACT_TO || process.env.EMAIL_REPLY_TO || 'photosurfbud@gmail.com';
const SITE = process.env.SITE_URL || 'https://pocketmountz-store.vercel.app';
const PAY_HOURS = 48;
const resend = new Resend(process.env.RESEND_API_KEY);

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// One admin endpoint for the Drop page: { secret, action, ... }
export async function POST(req) {
  try {
    const body = await req.json();
    if (!SECRET || body.secret !== SECRET) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const sql = getDb();
    await ensureDropTables(sql);
    const a = body.action;

    if (a === 'list') {
      const drops = await sql`
        SELECT d.*,
          (SELECT COUNT(*) FROM drop_entries e WHERE e.drop_id = d.id::text AND e.verified = true)::int AS entry_count,
          (SELECT COUNT(*) FROM drop_entries e WHERE e.drop_id = d.id::text AND e.won = true)::int AS winner_count
        FROM drops d ORDER BY d.opens_at DESC
      `;
      return Response.json({ drops: drops.map(function (d) { return Object.assign({}, d, { phase: phaseOf(d) }); }) });
    }

    // Products tagged "drop" in Shopify, with their numbered editions
    if (a === 'products') {
      const d = await storefront(`{
        products(first: 100, query: "tag:drop") { edges { node {
          id title handle description tags
          images(first: 1) { edges { node { url } } }
          variants(first: 100) { edges { node { id title availableForSale price { amount } } } }
        } } }
      }`);
      const products = ((d && d.products && d.products.edges) || []).map(function (e) {
        const p = e.node;
        const vs = p.variants.edges.map(function (x) { return x.node; });
        return {
          title: p.title, handle: p.handle, admin_id: String(p.id).split('/').pop(), description: p.description || '',
          image_url: p.images.edges[0] ? p.images.edges[0].node.url : '',
          price: vs.length ? Math.min.apply(null, vs.map(function (v) { return Number(v.price.amount); })) : null,
          price_max: vs.length ? Math.max.apply(null, vs.map(function (v) { return Number(v.price.amount); })) : null,
          edition: vs.length,
          available: vs.filter(function (v) { return v.availableForSale; }).length,
          tagged: (p.tags || []).includes('drop'),
        };
      }).sort(function (x, y) { return (y.tagged ? 1 : 0) - (x.tagged ? 1 : 0); });
      return Response.json({ products });
    }

    if (a === 'save') {
      const f = body.drop || {};
      if (!f.title || !f.opens_at || !f.closes_at) return Response.json({ error: 'Title, opens and closes are required.' }, { status: 400 });
      if (new Date(f.closes_at) <= new Date(f.opens_at)) return Response.json({ error: 'Closing time must be after opening time.' }, { status: 400 });
      const price = f.price === '' || f.price == null ? null : Number(f.price);
      const edition = f.edition === '' || f.edition == null ? null : parseInt(f.edition, 10);
      if (f.id) {
        await sql`
          UPDATE drops SET title = ${f.title}, subtitle = ${f.subtitle || null}, description = ${f.description || null},
            product_handle = ${f.product_handle || null}, image_url = ${f.image_url || null}, price = ${price}, edition = ${edition},
            opens_at = ${f.opens_at}, closes_at = ${f.closes_at}, published = ${!!f.published}, entry_fee = ${!!f.entry_fee}
          WHERE id = ${f.id}
        `;
      } else {
        await sql`
          INSERT INTO drops (title, subtitle, description, product_handle, image_url, price, edition, opens_at, closes_at, published, entry_fee)
          VALUES (${f.title}, ${f.subtitle || null}, ${f.description || null}, ${f.product_handle || null}, ${f.image_url || null},
            ${price}, ${edition}, ${f.opens_at}, ${f.closes_at}, ${!!f.published}, ${!!f.entry_fee})
        `;
      }
      return Response.json({ success: true });
    }

    if (a === 'delete') {
      await sql`DELETE FROM drop_entries WHERE drop_id = ${String(body.id)}`;
      await sql`DELETE FROM drops WHERE id = ${body.id}`;
      return Response.json({ success: true });
    }

    if (a === 'entries') {
      const entries = await sql`
        SELECT name, email, created_at, won, edition_label, checkout_url FROM drop_entries
        WHERE drop_id = ${String(body.id)} AND verified = true ORDER BY won DESC, created_at ASC
      `;
      return Response.json({ entries });
    }

    // The draw: random winners, each given a random still-available edition number,
    // emailed a checkout link for exactly that number. Runs once per drop, after entry closes.
    if (a === 'draw') {
      const rows = await sql`SELECT * FROM drops WHERE id = ${body.id}`;
      if (!rows.length) return Response.json({ error: 'Drop not found.' }, { status: 404 });
      const drop = rows[0];
      const phase = phaseOf(drop);
      if (phase === 'drawn') return Response.json({ error: 'This drop has already been drawn.' }, { status: 400 });
      if (phase !== 'closed') return Response.json({ error: 'Entry must be closed before the draw (and the drop must be live).' }, { status: 400 });
      if (!drop.product_handle) return Response.json({ error: 'Pick the Shopify product for this drop first.' }, { status: 400 });

      const pd = await storefront(
        'query($h:String!){ product(handle:$h){ variants(first:100){ edges{ node{ id title availableForSale price { amount } } } } } }',
        { h: drop.product_handle }
      );
      const variants = pd && pd.product ? pd.product.variants.edges.map(function (e) { return e.node; }).filter(function (v) { return v.availableForSale; }) : [];
      if (!variants.length) return Response.json({ error: 'No edition numbers are still for sale on that product.' }, { status: 400 });

      const entries = await sql`SELECT id, name, email FROM drop_entries WHERE drop_id = ${String(drop.id)} AND verified = true`;
      if (!entries.length) return Response.json({ error: 'No entries yet.' }, { status: 400 });

      // lock the draw first so it can't run twice
      const locked = await sql`UPDATE drops SET drawn_at = NOW() WHERE id = ${drop.id} AND drawn_at IS NULL RETURNING id`;
      if (!locked.length) return Response.json({ error: 'This drop has already been drawn.' }, { status: 400 });

      const winners = shuffle(entries).slice(0, variants.length);
      const numbers = shuffle(variants);
      const results = [];
      for (let i = 0; i < winners.length; i++) {
        const w = winners[i];
        const v = numbers[i];
        let url = null;
        try { url = await checkoutFor(v.id, w.email); } catch (e) {}
        await sql`UPDATE drop_entries SET won = true, edition_label = ${v.title}, variant_id = ${v.id}, checkout_url = ${url} WHERE id = ${w.id}`;
        let sent = false;
        try {
          await resend.emails.send({
            from: EMAIL_FROM,
            reply_to: EMAIL_REPLY_TO,
            to: w.email,
            subject: 'You were drawn — ' + drop.title,
            html: `
              <div style="background:#0C0C0C;color:#C9C9C9;font-family:sans-serif;font-size:15px;line-height:1.6;max-width:560px;margin:0 auto;padding:40px 24px;">
                <div style="font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:#C8A44A;margin-bottom:16px;">PocketMountz ◆ Drop Winner</div>
                <h1 style="font-weight:800;font-size:28px;color:#F1F1F1;line-height:1.1;margin:0 0 20px;">You were drawn, ${esc(w.name)}.</h1>
                <p style="margin:0 0 16px;">Your name came up in the <strong style="color:#F1F1F1;">${esc(drop.title)}</strong> drop.
                  Your edition number is <strong style="color:#C8A44A;">${esc(v.title)}</strong>.</p>
                ${url
                  ? `<p style="margin:0 0 24px;"><a href="${esc(url)}" style="display:inline-block;background:#C8A44A;color:#000;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:8px;">Buy edition ${esc(v.title)}${v.price ? ' — $' + Number(v.price.amount).toLocaleString() : ''}</a></p>`
                  : `<p style="margin:0 0 24px;">We'll email your checkout link shortly.</p>`}
                <p style="margin:0 0 8px;font-size:13px;color:#7E7E7E;">Please complete your purchase within <strong style="color:#C9C9C9;">${PAY_HOURS} hours</strong>. Unclaimed pieces may be offered to other entrants.</p>
                <div style="margin-top:32px;padding-top:20px;border-top:1px solid #2A2A2A;font-size:11px;color:#7E7E7E;">PocketMountz · Questions? Reply to this email.</div>
              </div>
            `,
          });
          sent = true;
        } catch (e) {}
        results.push({ name: w.name, email: w.email, edition: v.title, sent, checkout: !!url });
      }

      // Summary to the owner
      try {
        await resend.emails.send({
          from: EMAIL_FROM,
          reply_to: EMAIL_REPLY_TO,
          to: OWNER_EMAIL,
          subject: 'Drop drawn — ' + drop.title + ' (' + results.length + ' winners)',
          html: `<div style="font-family:sans-serif;font-size:14px;">
            <p><strong>${esc(drop.title)}</strong>: ${entries.length} entries, ${results.length} winners.</p>
            <table cellpadding="6" style="border-collapse:collapse;">${results.map(function (r) {
              return `<tr><td>${esc(r.edition)}</td><td>${esc(r.name)}</td><td>${esc(r.email)}</td><td>${r.sent ? 'emailed' : 'EMAIL FAILED'}</td></tr>`;
            }).join('')}</table>
            <p><a href="${SITE}/admin/drop">Open Drop admin</a></p></div>`,
        });
      } catch (e) {}

      return Response.json({ success: true, totalEntries: entries.length, results });
    }

    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
