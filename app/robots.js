import { SITE_URL } from '../lib/seo';

// Tells search engines what to read (everything public) and skip (admin + behind-the-scenes).
export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api'] },
    sitemap: SITE_URL + '/sitemap.xml',
  };
}
