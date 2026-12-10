import { getAllProductSummaries } from "./_lib/printify-shared.js";
import { buildSitemapXml } from "./_lib/sitemap-xml.js";

// Sitemaps for Google and Bing, split into four files that a small index
// (/sitemap.xml) points to:
//
//   /sitemap-pages.xml        the main pages
//   /sitemap-collections.xml  the six category pages
//   /sitemap-products.xml     every product (with its photos)
//   /sitemap-blog.xml         the journal posts
//
// vercel.json maps each of those addresses to this one function using the
// ?type= value. Every address uses the www version of the site, which is the
// version Google should index.
//
// "lastmod" dates are only given where we really know them (product edit
// time from Printify, blog post dates). Search engines ignore sitemaps that
// claim everything changed today, so we never invent dates.
//
// The XML itself is built in _lib/sitemap-xml.js. The build script
// (scripts/postbuild.mjs) writes the same four files as ready-made static
// files at every deploy, and Vercel serves a ready-made file before it looks
// at vercel.json, so this function only answers when a build could not load
// the products (for example while Printify was down). Reading the products
// live from Printify takes about 12 seconds when nothing is cached, which is
// why the ready-made files are preferred.

export default async function handler(req, res) {
  const type = String(req.query?.type || "index");

  const send = (xml, cache) => {
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", cache);
    return res.status(200).send(xml);
  };

  // An hour is plenty for a sitemap; a day of stale-while-revalidate means a
  // slow Printify response never makes this endpoint slow for crawlers.
  const CACHE = "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400";

  try {
    if (type === "collections" || type === "products") {
      const products = await getAllProductSummaries();
      return send(buildSitemapXml(type, products), CACHE);
    }

    // "pages", "blog", and by default (and the old /api/sitemap address) the index.
    return send(buildSitemapXml(type === "pages" || type === "blog" ? type : "index"), CACHE);
  } catch (error) {
    console.error("sitemap: failed:", error.message);

    // Tell crawlers to come back later rather than giving them an empty file.
    res.setHeader("Retry-After", "3600");
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    return res.status(503).send("Sitemap temporarily unavailable.");
  }
}
