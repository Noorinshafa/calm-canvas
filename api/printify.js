import { createHash } from "node:crypto";
import { getAllProductSummaries, mapProductCard } from "./_lib/printify-shared.js";

export default async function handler(req, res) {
  try {
    const products = await getAllProductSummaries();
    const cards = products.map(mapProductCard);

    // `max-age` lets the customer's own browser reuse this for 5 minutes
    // without any network request at all (previously missing, so every
    // single page navigation re-fetched from scratch no matter what).
    // `s-maxage` + `stale-while-revalidate` do the same for Vercel's CDN.
    res.setHeader(
      "Cache-Control",
      "public, max-age=300, s-maxage=300, stale-while-revalidate=86400"
    );

    // /api/printify?version=1 answers with a short fingerprint of the list
    // instead of the list itself (a few dozen bytes instead of about 120 KB).
    // The website already has the list from catalog.json (made when the site
    // was built, in exactly this format), so it only downloads the full list
    // below when the fingerprints differ, i.e. when a product or price really
    // changed since then (see src/context/ProductsContext.jsx).
    if (req.query?.version !== undefined) {
      const version = createHash("sha256").update(JSON.stringify(cards)).digest("hex");

      return res.status(200).json({ version });
    }

    return res.status(200).json(cards);
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message });
  }
}
