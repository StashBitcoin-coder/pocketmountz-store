// True if a media link is a video (any capitalization), e.g. Shopify Files videos
// (https://cdn.shopify.com/videos/...) or links ending in .mp4 / .mov / .webm / .m4v.
export function isVideoUrl(url) {
  if (!url) return false;
  return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(url) || /\/videos\//i.test(url);
}
