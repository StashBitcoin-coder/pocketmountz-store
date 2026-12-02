import { getDb } from '../../../../lib/db';
import { Resend } from 'resend';
import { EMAIL_FROM, EMAIL_REPLY_TO } from '../../../../lib/email';
import { adminConfigured, createWinnerInvoice } from '../../../../lib/shopifyAdmin';

// Who gets the "auction ended" summary
const OWNER_EMAIL = process.env.CONTACT_TO || process.env.EMAIL_REPLY_TO || 'photosurfbud@gmail.com';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';

const resend = new Resend(process.env.RESEND_API_KEY);
const DOMAIN = 'qwgc1w-vx.myshopify.com';
const TOKEN = '8cd7493b55b1de0d87a7fbdd991fae1a';

async function createCheckoutUrl(variantId) {
  const res = await fetch(`https://${DOMAIN}/api/2024-01/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': TOKEN },
    body: JSON.stringify({
      query: `mutation cartCreate($lines:[CartLineInput!]!){cartCreate(input:{lines:$lines}){cart{checkoutUrl}}}`,
      variables: { lines: [{ merchandiseId: variantId, quantity: 1 }] },
    }),
  });
  const data = await res.json();
  return data.data?.cartCreate?.cart?.checkoutUrl || null;
}

export async function GET(req) {
  // Verify this is called by Vercel cron
  const authHeader = req.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const sql = getDb();

    // Find all active auctions that have passed their end time
    const ended = await sql`
      SELECT id, product_handle, product_title, variant_id,
        current_bid, reserve_price, current_winner_email, current_winner_name, bid_count
      FROM auctions
      WHERE status = 'active' AND ends_at <= NOW()
    `;

    if (!ended.length) return Response.json({ processed: 0 });

    const results = [];

    for (const auction of ended) {
      const reserveMet = !auction.reserve_price || Number(auction.current_bid) >= Number(auction.reserve_price);
      const hasWinner = auction.current_winner_email && auction.bid_count > 0;

      if (hasWinner && reserveMet) {
        // Payment link for the winner, at their exact winning bid (Shopify draft-order invoice).
        // Falls back to a plain cart (charges the product's listed price) if admin access isn't set up.
        let checkoutUrl = null;
        let payNote = '';
        if (adminConfigured()) {
          try {
            const inv = await createWinnerInvoice({
              variantId: auction.variant_id,
              title: auction.product_title,
              amount: auction.current_bid,
              email: auction.current_winner_email,
              name: auction.current_winner_name,
              auctionId: auction.id,
            });
            checkoutUrl = inv.invoiceUrl;
            payNote = 'Shopify draft order ' + inv.name + ' at the winning bid.';
          } catch (e) {
            payNote = 'Draft order FAILED: ' + e.message;
            console.error('Auction ' + auction.id + ': ' + payNote);
          }
        }
        if (!checkoutUrl) {
          checkoutUrl = await createCheckoutUrl(auction.variant_id);
          payNote += (payNote ? ' ' : '') + (checkoutUrl
            ? 'Used a normal cart instead — it charges the Shopify listed price, NOT the winning bid. Adjust the price before the winner pays.'
            : 'No payment link could be created — contact the winner manually.');
        }

        // Mark auction as ended
        await sql`UPDATE auctions SET status = 'ended' WHERE id = ${auction.id}`;

        // Tell the owner how it ended
        if (OWNER_EMAIL) {
          await resend.emails.send({
            from: EMAIL_FROM,
            to: OWNER_EMAIL,
            subject: `Auction ended: ${auction.product_title} — $${Number(auction.current_bid).toFixed(2)}`,
            html: `<div style="font-family:sans-serif;max-width:520px;">
              <h2 style="color:#C8A44A;margin:0 0 8px;">Auction ended — sold</h2>
              <p><strong>${auction.product_title}</strong></p>
              <p>Winning bid: <strong>$${Number(auction.current_bid).toFixed(2)}</strong> (${auction.bid_count} bids)<br/>
              Winner: ${auction.current_winner_name} &lt;${auction.current_winner_email}&gt;</p>
              <p>Payment: ${payNote}</p>
              ${checkoutUrl ? `<p>Winner's payment link: <a href="${checkoutUrl}">${checkoutUrl}</a></p>` : ''}
            </div>`,
          }).catch(function (e) { console.error('Owner email failed:', e); });
        }

        // Email the winner
        if (checkoutUrl) {
          await resend.emails.send({
            from: EMAIL_FROM,
            reply_to: EMAIL_REPLY_TO,
            to: auction.current_winner_email,
            subject: `You won the auction for ${auction.product_title}!`,
            html: `
              <div style="font-family:sans-serif;max-width:480px;margin:0 auto;">
                <h2 style="color:#C8A44A;">Congratulations, ${auction.current_winner_name}!</h2>
                <p>You won the PocketMountz auction for:</p>
                <h3 style="color:#0C0C0C;">${auction.product_title}</h3>
                <p><strong>Winning bid: $${Number(auction.current_bid).toFixed(2)}</strong></p>
                <p>Click the button below to complete your purchase. Please pay within 48 hours to secure the piece.</p>
                <a href="${checkoutUrl}" style="display:inline-block;background:#C8A44A;color:#0C0C0C;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:700;margin:16px 0;">
                  Complete Purchase →
                </a>
                <p style="color:#888;font-size:12px;">Questions? Reply to this email or visit pocketmountz.com</p>
              </div>
            `,
          });
        }

        results.push({ id: auction.id, status: 'ended', winner: auction.current_winner_email, checkout: !!checkoutUrl });

      } else if (!hasWinner || !reserveMet) {
        // No bids or reserve not met — end without a winner
        const newStatus = !reserveMet ? 'reserve_not_met' : 'no_bids';
        await sql`UPDATE auctions SET status = ${newStatus} WHERE id = ${auction.id}`;
        if (OWNER_EMAIL) {
          await resend.emails.send({
            from: EMAIL_FROM,
            to: OWNER_EMAIL,
            subject: `Auction ended without a sale: ${auction.product_title}`,
            html: `<div style="font-family:sans-serif;max-width:520px;">
              <h2 style="color:#C8A44A;margin:0 0 8px;">Auction ended — no sale</h2>
              <p><strong>${auction.product_title}</strong></p>
              <p>${newStatus === 'reserve_not_met'
                ? 'Reserve not met. Highest bid: $' + Number(auction.current_bid).toFixed(2) + ' (' + auction.bid_count + ' bids), reserve $' + Number(auction.reserve_price).toFixed(2) + '.'
                : 'No bids were placed.'}</p>
            </div>`,
          }).catch(function (e) { console.error('Owner email failed:', e); });
        }
        results.push({ id: auction.id, status: newStatus });
      }
    }

    return Response.json({ processed: results.length, results });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
