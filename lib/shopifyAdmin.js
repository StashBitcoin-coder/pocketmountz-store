// Shopify ADMIN access for the PocketMountz store (qwgc1w-vx), used to bill auction
// winners their exact winning bid via a draft order + invoice link.
// Needs ONE of these in Vercel (from a Shopify app on THIS store with write_draft_orders):
//  - SHOPIFY_ADMIN_TOKEN (Admin API access token, starts "shpat_", from Settings > Apps > Develop apps), or
//  - SHOPIFY_ADMIN_CLIENT_ID + SHOPIFY_ADMIN_CLIENT_SECRET (Dev Dashboard app installed on this store).
const STORE = process.env.SHOPIFY_ADMIN_STORE || 'qwgc1w-vx.myshopify.com';
const API = '2025-10';

export function adminConfigured() {
  return !!(process.env.SHOPIFY_ADMIN_TOKEN ||
    (process.env.SHOPIFY_ADMIN_CLIENT_ID && process.env.SHOPIFY_ADMIN_CLIENT_SECRET));
}

async function getToken() {
  if (process.env.SHOPIFY_ADMIN_TOKEN) return process.env.SHOPIFY_ADMIN_TOKEN.trim();
  const form = new URLSearchParams();
  form.set('grant_type', 'client_credentials');
  form.set('client_id', process.env.SHOPIFY_ADMIN_CLIENT_ID.trim());
  form.set('client_secret', process.env.SHOPIFY_ADMIN_CLIENT_SECRET.trim());
  const res = await fetch(`https://${STORE}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form.toString(),
    cache: 'no-store',
  });
  const text = await res.text();
  let j = null;
  try { j = JSON.parse(text); } catch (e) {}
  if (!res.ok || !j || !j.access_token) {
    const why = (j && (j.error_description || j.error)) || text.slice(0, 200);
    throw new Error('Shopify admin sign-in failed (' + res.status + '): ' + why);
  }
  return j.access_token;
}

async function admin(token, query, variables) {
  const res = await fetch(`https://${STORE}/admin/api/${API}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query, variables }),
    cache: 'no-store',
  });
  const text = await res.text();
  let j = null;
  try { j = JSON.parse(text); } catch (e) {}
  if (!res.ok || !j) throw new Error('Shopify admin request failed (' + res.status + '): ' + text.slice(0, 200));
  if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 300));
  return j.data;
}

const CREATE = `mutation($input: DraftOrderInput!) {
  draftOrderCreate(input: $input) { draftOrder { id name invoiceUrl } userErrors { field message } }
}`;

// Creates a draft order for the auction piece at the winning price; returns its invoice (pay) link.
export async function createWinnerInvoice({ variantId, title, amount, email, name, auctionId }) {
  const token = await getToken();
  const price = Number(amount).toFixed(2);
  const common = {
    email,
    note: `PocketMountz auction #${auctionId} — winning bid $${price} by ${name || email}`,
    tags: ['auction', 'auction-' + auctionId],
  };

  // Preferred: the real product variant (keeps inventory right) with its price set to the winning bid
  let d = await admin(token, CREATE, {
    input: { ...common, lineItems: [{ variantId, quantity: 1, priceOverride: { amount: price, currencyCode: 'USD' } }] },
  });
  let r = d.draftOrderCreate;

  // Fallback: a custom line item at the winning price (if price override isn't accepted)
  if (!r.draftOrder) {
    d = await admin(token, CREATE, {
      input: {
        ...common,
        lineItems: [{
          title: title + ' (auction win)',
          quantity: 1,
          originalUnitPriceWithCurrency: { amount: price, currencyCode: 'USD' },
          requiresShipping: true,
          taxable: true,
        }],
      },
    });
    r = d.draftOrderCreate;
  }
  if (!r.draftOrder) throw new Error('Draft order failed: ' + JSON.stringify(r.userErrors).slice(0, 300));
  return { invoiceUrl: r.draftOrder.invoiceUrl, name: r.draftOrder.name };
}

// Setup check for the admin "Test invoice setup" button: creates a $1 draft order for the
// given variant, then deletes it. Returns { ok, invoiceUrl, name } or throws with the reason.
export async function testInvoiceSetup(variantId) {
  const token = await getToken();
  const d = await admin(token, CREATE, {
    input: {
      note: 'PocketMountz setup test — safe to ignore (auto-deleted)',
      tags: ['setup-test'],
      lineItems: [{ variantId, quantity: 1, priceOverride: { amount: '1.00', currencyCode: 'USD' } }],
    },
  });
  const r = d.draftOrderCreate;
  if (!r.draftOrder) throw new Error('Draft order not created: ' + JSON.stringify(r.userErrors).slice(0, 300));
  await admin(token, `mutation($input: DraftOrderDeleteInput!) { draftOrderDelete(input: $input) { deletedId userErrors { message } } }`, { input: { id: r.draftOrder.id } });
  return { ok: true, name: r.draftOrder.name, invoiceUrl: r.draftOrder.invoiceUrl };
}
