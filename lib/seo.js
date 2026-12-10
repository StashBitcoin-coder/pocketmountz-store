// Search engine + link-preview settings shared by every page.
// The official address is www.pocketmountz.com; the .vercel.app address still works
// (printed QR codes), and the "canonical" tag tells Google they're the same site.
export const SITE_URL = 'https://www.pocketmountz.com';
const OG_IMAGE = { url: '/og.png', width: 1200, height: 630, alt: 'PocketMountz' };

export function pageMeta(path, title, description, image) {
  const img = image ? [{ url: image }] : [OG_IMAGE];
  const full = title ? title + ' | PocketMountz' : 'PocketMountz';
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: 'PocketMountz', url: path, title: full, description, images: img },
    twitter: { card: 'summary_large_image', title: full, description, images: img.map(function (i) { return i.url; }) },
  };
}
