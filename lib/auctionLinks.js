import { shopify } from './shopify';

// Looks up the Shopify product handle for an auction's variant, so the auction image can
// open that piece on the Collection page (/collection?piece=<handle>).
export async function productHandleForVariant(variantId) {
  if (!variantId) return null;
  try {
    const d = await shopify(
      `query($id: ID!) { node(id: $id) { ... on ProductVariant { product { handle } } } }`,
      { id: variantId }
    );
    return d?.node?.product?.handle || null;
  } catch (e) {
    return null;
  }
}

// Adds shop_handle and removes variant_id (not needed publicly) from an auction row.
export async function withShopHandle(row) {
  if (!row) return row;
  const { variant_id, ...rest } = row;
  return { ...rest, shop_handle: await productHandleForVariant(variant_id) };
}
