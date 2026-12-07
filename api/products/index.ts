// api/products/index.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db, mapProductRow } from '../_lib/products.js';
import { defaultProducts } from '../_lib/catalog.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Bypass edge cache when explicitly requested (e.g. after admin edits or checkout verification)
  // Otherwise cache at Vercel CDN Edge for 60s with must-revalidate so price updates propagate promptly
  const isFresh = req.query.fresh === '1' || req.query.fresh === 'true';
  if (isFresh) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  } else {
    res.setHeader('Cache-Control', 'public, s-maxage=60, must-revalidate');
  }

  const variety = req.query.variety as string | undefined;

  try {
    const sql = db();
    const rows = variety
      ? await sql`select * from products where variety = ${variety} order by created_at`
      : await sql`select * from products order by created_at`;

    if (rows && rows.length > 0) {
      return res.status(200).json(rows.map(mapProductRow));
    }
  } catch (err: unknown) {
    console.warn('Database error in products handler, falling back to static catalog:', err);
  }

  const filtered = variety
    ? defaultProducts.filter((p) => p.variety.toLowerCase() === variety.toLowerCase())
    : defaultProducts;

  return res.status(200).json(filtered);
}
