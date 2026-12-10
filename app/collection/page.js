import { shopify } from '../../lib/shopify';
import Header from '../Header';
import { pageMeta } from '../../lib/seo';

export const metadata = pageMeta('/collection', 'The Collection', 'Every PocketMountz piece in one place: officially licensed Stephen Curry fine art collectibles in RAW, RWA and SCRIPTED editions.');
import PageBackdrop from '../PageBackdrop';
import Browse from '../Browse';
import { getDb } from '../../lib/db';
import { dropProductHandles } from '../../lib/drops';

export const fetchCache = 'force-no-store';

export const dynamic = 'force-dynamic';

async function fetchAllProducts(collectionHandle) {
  var products = [];
  var cursor = null;
  var hasMore = true;
  while (hasMore) {
    var after = cursor ? `, after: "${cursor}"` : '';
    var d = await shopify(`{
      collection(handle: "${collectionHandle}") {
        products(first: 250${after}) {
          pageInfo { hasNextPage endCursor }
          edges {
            node {
              title handle description tags availableForSale createdAt
              priceRange { minVariantPrice { amount currencyCode } }
              compareAtPriceRange { maxVariantPrice { amount currencyCode } }
              images(first: 1) { edges { node { url } } }
              variants(first: 100) { edges { node { id title availableForSale price { amount currencyCode } compareAtPrice { amount currencyCode } } } }
            }
          }
        }
      }
    }`);
    var page = d.collection.products;
    products = products.concat(page.edges.map(function (e) { return e.node; }));
    hasMore = page.pageInfo.hasNextPage;
    cursor = page.pageInfo.endCursor;
  }
  return products;
}

export default async function Collection() {
  let collections = [];
  try {
    const d = await shopify(`{
      collections(first: 20) {
        edges {
          node {
            title handle description descriptionHtml
            image { url }
            metafield(namespace: "custom", key: "sort_order") { value }
          }
        }
      }
    }`);
    collections = d.collections.edges.map(function (e) { return e.node; });
    collections.sort(function (a, b) {
      var ao = a.metafield ? parseInt(a.metafield.value) : 999;
      var bo = b.metafield ? parseInt(b.metafield.value) : 999;
      return ao - bo;
    });
    var hidden = new Set();
    try { hidden = await dropProductHandles(); } catch (e) {}
    collections = await Promise.all(collections.map(async function (c) {
      // products on the Drop page are hidden here until the drop is switched off
      var products = (await fetchAllProducts(c.handle)).filter(function (p) { return !hidden.has(p.handle); });
      return Object.assign({}, c, { products: { edges: products.map(function (p) { return { node: p }; }) } });
    }));
  } catch (e) {}

  // Live auctions, keyed by Shopify variant, so "View Auction" opens our auction page
  let auctionByVariant = {};
  // the bid to show instead of the Shopify price while a piece is on auction
  let auctionBid = {};
  try {
    const rows = await getDb()`SELECT variant_id, product_handle, current_bid, starting_bid, starts_at FROM auctions WHERE status = 'active' AND ends_at > NOW()`;
    rows.forEach(function (r) {
      if (r.variant_id) auctionByVariant[r.variant_id] = r.product_handle;
      auctionBid[r.product_handle] = {
        amount: Number(r.current_bid) > 0 ? Number(r.current_bid) : Number(r.starting_bid),
        upcoming: !!r.starts_at && new Date(r.starts_at) > new Date(),
      };
    });
  } catch (e) {}

  return (
    <>
      <PageBackdrop />
      <Header />
      <div className="wrap collection-wrap">
        <Browse collections={collections} auctionByVariant={auctionByVariant} auctionBid={auctionBid} />
      </div>
    </>
  );
}
