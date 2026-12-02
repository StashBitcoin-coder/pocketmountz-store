import { shopify } from '../../../../lib/shopify';

// Never reuse saved replies from the database, email or Shopify — always ask fresh.
export const fetchCache = 'force-no-store';
export const dynamic = 'force-dynamic';

// Public product details for the "View the piece" popup on auction pages.
export async function GET(req, { params }) {
  const { handle } = await params;
  try {
    const d = await shopify(
      `query($h: String!) { product(handle: $h) {
        title handle description tags availableForSale
        images(first: 1) { edges { node { url } } }
      } }`,
      { h: handle }
    );
    if (!d.product) return Response.json({ error: 'Piece not found' }, { status: 404 });
    return Response.json(d.product, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('Piece lookup error:', e);
    return Response.json({ error: 'Could not load piece' }, { status: 500 });
  }
}
