import { neon } from '@neondatabase/serverless';

// cache: 'no-store' — Next.js otherwise saves database replies (they travel over fetch)
// and serves stale copies, e.g. ended auctions still showing and new ones missing.
export function getDb() {
  return neon(process.env.DATABASE_URL, { fetchOptions: { cache: 'no-store' } });
}
