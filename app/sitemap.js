import { SITE_URL } from '../lib/seo';

// The list of pages handed to Google (submit SITE_URL/sitemap.xml in Search Console).
export default function sitemap() {
  const now = new Date();
  return [
    { url: SITE_URL + '/', changeFrequency: 'daily', priority: 1 },
    { url: SITE_URL + '/collection', changeFrequency: 'daily', priority: 0.9 },
    { url: SITE_URL + '/drop', changeFrequency: 'daily', priority: 0.8 },
    { url: SITE_URL + '/auctions', changeFrequency: 'daily', priority: 0.8 },
    { url: SITE_URL + '/about', changeFrequency: 'monthly', priority: 0.6 },
    { url: SITE_URL + '/contact', changeFrequency: 'yearly', priority: 0.4 },
  ].map(function (p) { return Object.assign({ lastModified: now }, p); });
}
