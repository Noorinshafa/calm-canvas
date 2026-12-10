// The XML for the site's sitemaps, shared by the live sitemap function
// (api/sitemap.js) and the build script (scripts/postbuild.mjs), so both
// always produce exactly the same files.
//
//   buildSitemapXml(type, products)
//     type      "index" | "pages" | "collections" | "products" | "blog"
//     products  the product list from getAllProductSummaries() (only needed
//               for "collections" and "products")
//
// Plain JavaScript, no packages.
import { SITE_URL, COLLECTIONS } from "../../src/config/site.js";
import { POSTS } from "../../src/content/posts.js";
import { THEME_PAGES } from "../../src/content/themes.js";
import { productPath, productInCollection } from "../../src/utils/seoShared.js";


const NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

const STATIC_PAGES = [
  "/",
  "/collections",
  "/christmas-gifts",
  ...THEME_PAGES.map((theme) => theme.path),
  "/about",
  "/contact",
  "/shipping-returns",
  "/terms",
  "/privacy-policy",
  "/blog",
];

function xmlEscape(value) {
  return String(value).replace(/[<>&'"]/g, (char) => {
    switch (char) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      default:
        return "&quot;";
    }
  });
}

function dateOnly(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function urlEntry(path, { lastmod, images = [] } = {}) {
  const parts = [`    <loc>${xmlEscape(`${SITE_URL}${path}`)}</loc>`];

  const modified = dateOnly(lastmod);
  if (modified) parts.push(`    <lastmod>${modified}</lastmod>`);

  for (const image of images) {
    parts.push(
      `    <image:image>\n      <image:loc>${xmlEscape(image)}</image:loc>\n    </image:image>`
    );
  }

  return `  <url>\n${parts.join("\n")}\n  </url>`;
}

function urlset(entries, { withImages = false } = {}) {
  const namespaces = withImages
    ? `${NS} xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"`
    : NS;

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${namespaces}>\n${entries.join(
    "\n"
  )}\n</urlset>\n`;
}

function sitemapIndex() {
  const entries = ["pages", "collections", "products", "blog"].map(
    (name) =>
      `  <sitemap>\n    <loc>${SITE_URL}/sitemap-${name}.xml</loc>\n  </sitemap>`
  );

  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex ${NS}>\n${entries.join(
    "\n"
  )}\n</sitemapindex>\n`;
}

function latest(dates) {
  const valid = dates.map(dateOnly).filter(Boolean).sort();
  return valid.length ? valid[valid.length - 1] : "";
}


export const SITEMAP_TYPES = ["pages", "collections", "products", "blog"];

export function buildSitemapXml(type, products = []) {
  if (type === "pages") return urlset(STATIC_PAGES.map((path) => urlEntry(path)));

  if (type === "blog") {
    return urlset(
      POSTS.map((post) => urlEntry(`/blog/${post.slug}`, { lastmod: post.updated || post.date }))
    );
  }

  const indexable = products.filter((product) => product.indexable !== false);

  if (type === "collections") {
    return urlset(
      COLLECTIONS.map((collection) =>
        urlEntry(collection.path, {
          lastmod: latest(
            indexable
              .filter((product) => productInCollection(product, collection))
              .map((product) => product.updatedAt)
          ),
        })
      )
    );
  }

  if (type === "products") {
    return urlset(
      indexable.map((product) =>
        urlEntry(productPath(product), {
          lastmod: product.updatedAt,
          images: (product.images || [])
            .map((image) => image.src)
            .filter(Boolean)
            .slice(0, 5),
        })
      ),
      { withImages: true }
    );
  }

  return sitemapIndex();
}
