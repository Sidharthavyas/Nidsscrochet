// pages/api/search-index.js
// The catalogue as small search records (lib/searchRecords.js) for the navbar's
// instant search. Fetched once per visit, then searched in memory, so typing
// never waits on the network. Cached at the edge for 5 minutes, so a new or
// edited product shows up in search within about 5 minutes.

import connectDB from '../../lib/mongodb';
import { loadSearchRecords } from '../../lib/searchRecords';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await connectDB();
    const products = await loadSearchRecords();
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
    return res.status(200).json({ products });
  } catch (error) {
    console.error('[search-index]', error?.message || error);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ products: [] });
  }
}
