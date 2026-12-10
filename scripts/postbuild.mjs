// Runs automatically after `vite build` (see the "build" script in
// package.json). Plain Node, no packages.
//
// WHAT IT DOES
//   The site is a React single-page app, so the file Vite builds
//   (dist/index.html) is an empty shell: until JavaScript runs, there is no
//   page title, no text, no links. Search engines, link-preview bots and AI
//   crawlers that do not run JavaScript see nothing. This script fixes that
//   by writing a real HTML file for every public page, containing that page's
//   title, description, canonical address, social-sharing tags, structured
//   data and its main text. When the page loads in a browser, React starts as
//   usual and replaces that content, so visitors still get the normal
//   interactive site.
//
//   Step 1 (must succeed): keep an untouched copy of the app shell as
//           dist/app.html. vercel.json sends any address that has no ready-
//           made file (for example a product added after the last deploy) to
//           this file, so the site keeps working for every address.
//   Step 2 (best effort):  write the per-page HTML files. If anything goes
//           wrong here the build still succeeds and the site simply behaves
//           like before (client-rendered), and a warning is printed.
//   Step 3 (best effort):  refresh sitemap.xml and tell IndexNow-supporting
//           search engines about the pages (production deploys only).
//   Also (best effort):    write llms.txt, a short plain-text guide to the
//           site for AI assistants, built from the same page list.
//
// Product pages need the product list from Printify, which needs the
// PRINTIFY_API_TOKEN environment variable at build time (Vercel provides it
// during builds). Without it, only the non-product pages are generated.

import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");

const log = (message) => console.log(`[postbuild] ${message}`);

// One short line for an error. Printify's gateway errors are whole HTML pages,
// which would otherwise flood the build log.
const briefError = (error) =>
  String(error?.message || error)
    .replace(/\s+/g, " ")
    .slice(0, 160);

// --------------------------------------------------------------------------
// Step 1: the app shell
// --------------------------------------------------------------------------
let template;

try {
  template = await readFile(path.join(DIST, "index.html"), "utf8");
  await writeFile(path.join(DIST, "app.html"), template);
  log("saved the app shell as dist/app.html");
} catch (error) {
  // Fail the build: deploying without this file would leave unknown-address
  // routes broken, and a failed build keeps the previous deploy live.
  console.error("[postbuild] could not create dist/app.html:", error);
  process.exit(1);
}

// --------------------------------------------------------------------------
// Steps 2 and 3
// --------------------------------------------------------------------------
try {
  await prerender();
} catch (error) {
  console.warn(
    "[postbuild] WARNING: page pre-generation failed; the site will fall back to client-side rendering.",
    error
  );
}

async function load(relativePath) {
  return import(pathToFileURL(path.join(ROOT, relativePath)).href);
}

async function prerender() {
  const config = await load("src/config/site.js");
  const seo = await load("src/utils/seoShared.js");
  const blocks = await load("src/utils/blocks.js");
  const { POSTS } = await load("src/content/posts.js");
  const { PRODUCT_COPY } = await load("src/content/productCopy.js");
  const { TERMS, PRIVACY, parseLegalInline } = await load("src/content/legal.js");
  const { CHRISTMAS_PAGE, resolvePicks } = await load("src/content/christmas.js");
  const { THEME_PAGES, themeProducts, themesForProduct } = await load("src/content/themes.js");
  const { buildProductFaq } = await load("src/content/productFaq.js");
  const { optimizedImageUrl, crawlableImageUrl, optimizedSrcSet } = await load(
    "src/utils/imageUrl.js"
  );

  const {
    SITE_URL,
    SITE_NAME,
    CONTACT_EMAIL,
    DEFAULT_TITLE,
    DEFAULT_DESCRIPTION,
    DEFAULT_OG_IMAGE,
    COLLECTIONS,
    PAGES,
    ABOUT_SECTIONS,
    SHIPPING_SECTIONS,
    SHIPPING_FAQ,
    INDEXNOW_KEY,
    HANDLING_DAYS,
    CURRENCY,
  } = config;

  const {
    buildTitle,
    buildDescription,
    absoluteUrl,
    escapeHtml: esc,
    formatPrice,
    cleanProductName,
    productPath,
    productInCollection,
    findCollectionForProduct,
    relatedProducts,
    crossCollectionPicks,
    buildProductSeo,
    breadcrumbJsonLd,
    faqJsonLd,
    collectionJsonLd,
    productJsonLd,
    articleJsonLd,
  } = seo;

  const { parseInline, formatPostDate } = blocks;

  // ------------------------------------------------------------------
  // The product list (needs the Printify token)
  // ------------------------------------------------------------------
  let products = [];
  let mapProductCard = null;

  if (process.env.PRINTIFY_API_TOKEN) {
    const ATTEMPTS = 3;

    try {
      const shared = await load("api/_lib/printify-shared.js");
      mapProductCard = shared.mapProductCard;

      // Printify sometimes answers with a gateway time-out ("504"). That is
      // usually over in a minute or two, so try a few times before giving up.
      for (let attempt = 1; attempt <= ATTEMPTS && products.length === 0; attempt++) {
        try {
          products = await shared.getAllProductSummaries();
          log(`loaded ${products.length} products from Printify`);
        } catch (error) {
          console.warn(
            `[postbuild] could not load products (attempt ${attempt} of ${ATTEMPTS}): ${briefError(error)}`
          );

          if (attempt < ATTEMPTS) {
            await new Promise((resolve) => setTimeout(resolve, attempt * 10000));
          }
        }
      }
    } catch (error) {
      console.warn(
        `[postbuild] could not load products; product and collection listings will be left to the app: ${briefError(error)}`
      );
    }

    // Safeguard for the live site. Without products, none of the product
    // pages (or catalog.json) are generated, and a deploy built that way would
    // replace the working live site with one whose product addresses return
    // "page not found". So a PRODUCTION build that still has no products
    // stops here; a failed build leaves the current live site untouched, and
    // re-running the deploy later (when Printify is back) fixes it. Preview
    // builds carry on, as before. To deliberately deploy without products,
    // set ALLOW_BUILD_WITHOUT_PRODUCTS=1 in Vercel for that deploy.
    if (
      products.length === 0 &&
      process.env.VERCEL_ENV === "production" &&
      process.env.ALLOW_BUILD_WITHOUT_PRODUCTS !== "1"
    ) {
      console.error(
        "[postbuild] ERROR: the product list could not be loaded from Printify, so this production build is being stopped to keep the current live site. Redeploy in a few minutes."
      );
      process.exit(1);
    }
  } else {
    log("PRINTIFY_API_TOKEN is not set: skipping product pages");
  }

  const haveProducts = products.length > 0;
  const indexableProducts = products.filter((product) => product.indexable !== false);

  // ------------------------------------------------------------------
  // Small HTML helpers
  // ------------------------------------------------------------------
  const jsonForHtml = (data) => JSON.stringify(data).replace(/</g, "\\u003c");

  const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;

  function inline(text) {
    return parseInline(text)
      .map((part) => (part.href ? link(part.href, part.text) : esc(part.text)))
      .join("");
  }

  function crumbsHtml(items) {
    return (
      `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>` +
      items
        .map((item, index) =>
          index === items.length - 1
            ? `<li><span aria-current="page">${esc(item.name)}</span></li>`
            : `<li>${link(item.path, item.name)}</li>`
        )
        .join("") +
      `</ol></nav>`
    );
  }

  // Up to `count` products taking turns between the collections (hoodies,
  // T-shirts, sweatshirts, bags, cases, mugs...), so the home page's source
  // links to every kind of product, not mostly to the first ones in the list.
  function mixedPicks(list, count) {
    const groups = COLLECTIONS.map((collection) =>
      list.filter((item) => findCollectionForProduct(item) === collection)
    );
    const picks = [];
    for (let round = 0; picks.length < count; round += 1) {
      let added = false;
      for (const group of groups) {
        if (group[round] && picks.length < count) {
          picks.push(group[round]);
          added = true;
        }
      }
      if (!added) break;
    }
    return picks;
  }

  function productListHtml(list) {
    if (!list.length) return "";

    return (
      `<ul class="prerender-products">` +
      list
        .map((product) => {
          const name = cleanProductName(product.title);
          // A small resized copy, not Printify's full-size original, because a
          // browser starts downloading these before the app takes over.
          const image = product.image
            ? `<img src="${esc(optimizedImageUrl(product.image, 384))}" alt="${esc(name)}" width="300" height="300" loading="lazy" decoding="async">`
            : "";

          return `<li>${image}${link(productPath(product), name)} <span>${esc(
            formatPrice(product.priceValue)
          )}</span></li>`;
        })
        .join("") +
      `</ul>`
    );
  }

  function plainParagraphs(html, maxChars = 3000) {
    const text = String(html || "")
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|ul|ol)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;|&apos;/gi, "'")
      .slice(0, maxChars);

    return text
      .split(/\n+/)
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .filter(Boolean);
  }

  // ------------------------------------------------------------------
  // The <head> block, replacing everything between the seo:start and
  // seo:end comments in index.html
  // ------------------------------------------------------------------
  const HEAD_PATTERN = /<!--\s*seo:start[\s\S]*?<!--\s*seo:end\s*-->/;

  if (!HEAD_PATTERN.test(template)) {
    throw new Error("index.html has no seo:start / seo:end markers");
  }

  function headBlock({
    title,
    description,
    path: pagePath,
    canonicalPath,
    image,
    type = "website",
    noindex = false,
    jsonLd,
    preloads = [],
  }) {
    const fullTitle = title ? buildTitle(title) : DEFAULT_TITLE;
    const desc = description ? buildDescription(description) : DEFAULT_DESCRIPTION;
    const url = absoluteUrl(canonicalPath || pagePath);
    // Printify's own photo address is closed to crawlers (its robots.txt), so
    // those photos are given as a resized copy served from this site -- the
    // same address the product's structured data uses. Other images are
    // left exactly as they are. (Mirrored in src/hooks/useSEO.js.)
    const img = absoluteUrl(crawlableImageUrl(image || DEFAULT_OG_IMAGE, SITE_URL));
    const isDefaultImage = img === absoluteUrl(DEFAULT_OG_IMAGE) || img.startsWith(`${SITE_URL}/og/`);

    return [
      `<title>${esc(fullTitle)}</title>`,
      `<meta name="description" content="${esc(desc)}" />`,
      `<meta name="robots" content="${noindex ? "noindex, follow" : "index, follow"}" />`,
      `<link rel="canonical" href="${esc(url)}" />`,
      `<meta property="og:type" content="${esc(type)}" />`,
      `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
      `<meta property="og:title" content="${esc(fullTitle)}" />`,
      `<meta property="og:description" content="${esc(desc)}" />`,
      `<meta property="og:image" content="${esc(img)}" />`,
      ...(isDefaultImage
        ? [
            `<meta property="og:image:width" content="1200" />`,
            `<meta property="og:image:height" content="630" />`,
          ]
        : []),
      `<meta property="og:url" content="${esc(url)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${esc(fullTitle)}" />`,
      `<meta name="twitter:description" content="${esc(desc)}" />`,
      `<meta name="twitter:image" content="${esc(img)}" />`,
      // Early-fetch hints for the page's own resources (product pages only).
      ...preloads,
      // id="seo-jsonld" is the script the app's useSEO hook updates when a
      // visitor navigates, so it must be the only one with this id. Pages
      // without page-specific structured data get no script at all: an empty
      // JSON-LD block can be reported as unparsable by search engines.
      ...(jsonLd
        ? [`<script type="application/ld+json" id="seo-jsonld">${jsonForHtml(jsonLd)}</script>`]
        : []),
    ].join("\n    ");
  }

  // ------------------------------------------------------------------
  // The pages
  // ------------------------------------------------------------------
  const pages = []; // { path, head, body, rootData?, indexable }

  // The product page's code is split into its own files (the page, the
  // product card, breadcrumbs... and their stylesheets), named with a
  // fingerprint that changes on every build. The app only starts downloading
  // them once its main file has run. The main file records which ones the
  // product page needs, so read that list and let product pages start
  // downloading them straight away, alongside the main file. If anything
  // can't be found or understood the pages simply go without these hints.
  const productPreloadLinks = [];

  try {
    const assetFiles = new Set(await readdir(path.join(DIST, "assets")));
    const entry = template.match(
      /<script[^>]*type="module"[^>]*src="\/(assets\/index-[\w-]+\.js)"/
    )?.[1];

    if (entry) {
      const code = await readFile(path.join(DIST, entry), "utf8");

      const fileList = code.match(/\.f\s*=\s*\[([^\]]*)\]/)?.[1];
      const files = fileList
        ? [...fileList.matchAll(/["'`]([^"'`]+)["'`]/g)].map((match) => match[1])
        : [];

      const call = code.match(
        /import\(\s*[`"']\.\/ProductDetails-[\w-]+\.js[`"']\s*\)\s*,\s*__vite__mapDeps\(\s*\[([\d,\s]+)\]\s*\)/
      );

      const wanted = call
        ? call[1].split(",").map((index) => files[Number(index)])
        : [];

      for (const file of wanted) {
        if (!file || !/^assets\/[\w.-]+\.(js|css)$/.test(file)) continue;
        if (!assetFiles.has(file.slice("assets/".length))) continue;
        if (template.includes(`/${file}`)) continue; // already in every page

        productPreloadLinks.push(
          file.endsWith(".css")
            ? `<link rel="preload" as="style" crossorigin href="/${esc(file)}" />`
            : `<link rel="modulepreload" crossorigin href="/${esc(file)}" />`
        );
      }
    }
  } catch {
    // No built files (for example when testing the page generator alone).
  }

  // The home page's first banner is only found by the browser once the app has
  // started. Tell it about its largest picture in the home page's HTML
  // instead, so it downloads at the same time as the app's code, at top
  // priority: the model in black, the largest of the cut-outs in
  // src/components/sections/Hero.jsx. Phones and tablets get the 480px-tall
  // copy, computers the 900px one; the 1023px limit must match the
  // <source media> in Hero.jsx so nobody downloads a copy they will not use.
  //
  // The three fonts used in the first screen are fetched early too: Anton
  // (banner headings, src/styles/hero.css), Cormorant Garamond 600 (the shop
  // name in the menu) and Manrope 400 (body text). Without this they arrive
  // after the page is first drawn, the text swaps font and moves things
  // around (layout shift). Only these three: other weights stay on demand.
  const homePreloadLinks = [];

  try {
    const assetFiles = await readdir(path.join(DIST, "assets"));
    const find = (prefix, ext = "webp") =>
      assetFiles.find((name) => new RegExp(`^${prefix}-[\\w-]+\\.${ext}$`).test(name));
    const small = find("model-black-480");
    const large = find("model-black-900");

    if (small && large) {
      homePreloadLinks.push(
        `<link rel="preload" as="image" type="image/webp" fetchpriority="high" media="(max-width: 1023px)" href="/assets/${esc(small)}" />`,
        `<link rel="preload" as="image" type="image/webp" fetchpriority="high" media="(min-width: 1024px)" href="/assets/${esc(large)}" />`
      );
    } else {
      log("home banner picture not found in dist/assets: early download skipped");
    }

    for (const font of [
      "anton-latin-400-normal",
      "cormorant-garamond-latin-600-normal",
      "manrope-latin-400-normal",
    ]) {
      const file = find(font, "woff2");
      if (file) {
        homePreloadLinks.push(
          `<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${esc(file)}" />`
        );
      } else {
        log(`${font} not found in dist/assets: early download skipped`);
      }
    }
  } catch (error) {
    log(`home banner preload skipped: ${briefError(error)}`);
  }

  const collectionsCrumb = { name: "Collections", path: "/collections" };

  // ---- Home ----
  pages.push({
    path: "/",
    head: {
      title: PAGES.home.title,
      description: PAGES.home.description,
      path: "/",
      image: PAGES.home.ogImage,
      preloads: homePreloadLinks,
    },
    body: () =>
      `<h1>Aesthetic Hoodies &amp; Gifts Made From Original Art</h1>` +
      `<p>Original artwork on cozy hoodies, sweatshirts, tees, mugs, tote bags and phone cases. Every piece is printed to order, just for you.</p>` +
      `<p>${esc(DEFAULT_DESCRIPTION)}</p>` +
      `<nav aria-label="Shop by collection"><h2>Shop by collection</h2><ul>` +
      COLLECTIONS.map(
        (c) => `<li>${link(c.path, c.nav)}: ${esc(c.description)}</li>`
      ).join("") +
      `</ul></nav>` +
      (indexableProducts.length
        ? `<section><h2>Studio picks</h2>${productListHtml(
            mixedPicks(indexableProducts, 12)
          )}</section>`
        : "") +
      `<p>${link(CHRISTMAS_PAGE.path, "Christmas gifts")} · ${THEME_PAGES.map((theme) =>
        link(theme.path, theme.nav)
      ).join(" · ")} · ${link(
        "/about",
        "About ShopCalmCanvas"
      )} · ${link("/blog", "Gift & style ideas")} · ${link(
        "/shipping-returns",
        "Shipping & returns"
      )}</p>`,
  });

  // ---- Collections index ----
  {
    const crumbs = [{ name: "Home", path: "/" }, collectionsCrumb];

    pages.push({
      path: "/collections",
      head: {
        title: PAGES.collections.title,
        description: PAGES.collections.description,
        path: "/collections",
        image: PAGES.collections.ogImage,
        jsonLd: breadcrumbJsonLd(crumbs),
      },
      body: () =>
        crumbsHtml(crumbs) +
        `<h1>Our Products</h1>` +
        `<p>Discover original-art hoodies, sweatshirts, tees, mugs, tote bags and phone cases that match your vibe.</p>` +
        `<ul>` +
        COLLECTIONS.map(
          (c) => `<li>${link(c.path, c.nav)}: ${esc(c.description)}</li>`
        ).join("") +
        `</ul>`,
    });
  }

  // ---- Each collection ----
  for (const collection of COLLECTIONS) {
    const crumbs = [
      { name: "Home", path: "/" },
      collectionsCrumb,
      { name: collection.nav, path: collection.path },
    ];

    const items = products.filter((product) =>
      productInCollection(product, collection)
    );

    // Only pre-generate a collection page when the catalog loaded;
    // otherwise leave the page to the app rather than publish an empty list.
    if (haveProducts && items.length === 0) continue;

    pages.push({
      path: collection.path,
      head: {
        title: collection.title,
        description: collection.description,
        path: collection.path,
        image: collection.ogImage,
        jsonLd: [
          breadcrumbJsonLd(crumbs),
          collectionJsonLd(
            collection,
            items.filter((product) => product.indexable !== false)
          ),
        ],
      },
      body: () =>
        crumbsHtml(crumbs) +
        `<h1>${esc(collection.h1)}</h1>` +
        `<p>${esc(collection.tagline)}</p>` +
        productListHtml(items) +
        `<div class="collection-intro"><h2>About our ${esc(
          collection.nav.toLowerCase()
        )}</h2>${collection.intro.map((p) => `<p>${esc(p)}</p>`).join("")}</div>` +
        `<nav class="collection-links" aria-label="More collections"><h2>Keep browsing</h2><ul>` +
        COLLECTIONS.filter((c) => c.key !== collection.key)
          .map((c) => `<li>${link(c.path, c.nav)}</li>`)
          .join("") +
        `<li>${link("/blog", "Gift & style ideas")}</li></ul></nav>`,
    });
  }

  // ---- Christmas gifts ----
  {
    const crumbs = [
      { name: "Home", path: "/" },
      { name: "Christmas Gifts", path: CHRISTMAS_PAGE.path },
    ];

    const picks = resolvePicks(products).map((entry) => entry.product);

    pages.push({
      path: CHRISTMAS_PAGE.path,
      head: {
        title: CHRISTMAS_PAGE.title,
        description: CHRISTMAS_PAGE.description,
        path: CHRISTMAS_PAGE.path,
        image: CHRISTMAS_PAGE.ogImage,
        jsonLd: [breadcrumbJsonLd(crumbs), collectionJsonLd(CHRISTMAS_PAGE, picks)],
      },
      body: () =>
        crumbsHtml(crumbs) +
        `<h1>${esc(CHRISTMAS_PAGE.h1)}</h1>` +
        `<p>${esc(CHRISTMAS_PAGE.tagline)}</p>` +
        productListHtml(picks) +
        `<h2>Christmas gifts from ShopCalmCanvas</h2>` +
        CHRISTMAS_PAGE.intro.map((p) => `<p>${esc(p)}</p>`).join("") +
        CHRISTMAS_PAGE.sections
          .map(
            (s) =>
              `<h2>${esc(s.heading)}</h2>` +
              s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("") +
              (s.links
                ? `<ul>${s.links
                    .map((l) => `<li>${link(l.to, l.text)}</li>`)
                    .join("")}</ul>`
                : "")
          )
          .join(""),
    });
  }

  // ---- Theme gift pages (cat lovers, dog lovers, floral, Halloween) ----
  // Text and product matching live in src/content/themes.js, the same file
  // the app reads.
  for (const theme of THEME_PAGES) {
    const crumbs = [
      { name: "Home", path: "/" },
      { name: theme.nav, path: theme.path },
    ];

    const items = themeProducts(theme, products);

    // Only pre-generate the page when the catalog loaded; otherwise leave it
    // to the app rather than publish an empty list.
    if (haveProducts && items.length === 0) continue;

    pages.push({
      path: theme.path,
      head: {
        title: theme.title,
        description: theme.description,
        path: theme.path,
        image: theme.ogImage,
        jsonLd: [breadcrumbJsonLd(crumbs), collectionJsonLd(theme, items)],
      },
      body: () =>
        crumbsHtml(crumbs) +
        `<h1>${esc(theme.h1)}</h1>` +
        `<p>${esc(theme.tagline)}</p>` +
        productListHtml(items) +
        `<div class="collection-intro"><h2>${esc(
          theme.h1
        )}: what you will find here</h2>${theme.intro
          .map((p) => `<p>${esc(p)}</p>`)
          .join("")}</div>` +
        theme.sections
          .map(
            (s) =>
              `<div class="collection-intro"><h2>${esc(s.heading)}</h2>` +
              s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("") +
              (s.links
                ? `<ul>${s.links
                    .map((l) => `<li>${link(l.to, l.text)}</li>`)
                    .join("")}</ul>`
                : "") +
              `</div>`
          )
          .join("") +
        `<nav class="collection-links" aria-label="More gift ideas"><h2>Keep browsing</h2><ul>` +
        THEME_PAGES.filter((t) => t.key !== theme.key)
          .map((t) => `<li>${link(t.path, t.nav)}</li>`)
          .join("") +
        `<li>${link(CHRISTMAS_PAGE.path, "Christmas Gifts")}</li>` +
        COLLECTIONS.map((c) => `<li>${link(c.path, c.nav)}</li>`).join("") +
        `<li>${link("/blog", "Gift & style ideas")}</li></ul></nav>`,
    });
  }

  // ---- About ----
  {
    const crumbs = [
      { name: "Home", path: "/" },
      { name: "About", path: "/about" },
    ];

    pages.push({
      path: "/about",
      head: {
        title: PAGES.about.title,
        description: PAGES.about.description,
        path: "/about",
        image: PAGES.about.ogImage,
        jsonLd: breadcrumbJsonLd(crumbs),
      },
      body: () =>
        `<h1>More Than Accessories. Little Moments of Joy.</h1>` +
        `<p>ShopCalmCanvas is a place where elegance, creativity, and thoughtful design come together to make everyday moments feel special.</p>` +
        ABOUT_SECTIONS.map(
          (s) =>
            `<h2>${esc(s.heading)}</h2>` +
            s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")
        ).join("") +
        `<p>${link("/collections", "Browse all collections")} · ${link(
          "/shipping-returns",
          "Shipping & returns"
        )} · ${link("/contact", "Contact us")}</p>`,
    });
  }

  // ---- Contact ----
  pages.push({
    path: "/contact",
    head: {
      title: PAGES.contact.title,
      description: PAGES.contact.description,
      path: "/contact",
      image: PAGES.contact.ogImage,
    },
    body: () =>
      `<h1>We'd Love To Hear From You</h1>` +
      `<p>Whether you have a question, a collaboration idea, or simply want to say hello, feel free to reach out anytime.</p>` +
      `<h2>Complaints &amp; Support</h2>` +
      `<p>Have an issue with an order or our service? Email us at <a href="mailto:${esc(
        CONTACT_EMAIL
      )}">${esc(CONTACT_EMAIL)}</a> with your order number and a short description of the problem. We aim to respond within 2 business days and to resolve most complaints within 7 days. If you're not satisfied with how a complaint has been handled, you're welcome to reply and ask for it to be reviewed again.</p>`,
  });

  // ---- Shipping & returns ----
  {
    const crumbs = [
      { name: "Home", path: "/" },
      { name: "Shipping & Returns", path: "/shipping-returns" },
    ];

    pages.push({
      path: "/shipping-returns",
      head: {
        title: PAGES.shipping.title,
        description: PAGES.shipping.description,
        path: "/shipping-returns",
        image: PAGES.shipping.ogImage,
        jsonLd: [breadcrumbJsonLd(crumbs), faqJsonLd(SHIPPING_FAQ)],
      },
      body: () =>
        `<h1>Shipping, Returns &amp; Refunds</h1>` +
        `<p>Everything you need to know about order processing, shipping, cancellations, and returns.</p>` +
        SHIPPING_SECTIONS.map(
          (s) =>
            `<h2>${esc(s.heading)}</h2>` +
            s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")
        ).join("") +
        `<h2>Frequently Asked Questions</h2>` +
        SHIPPING_FAQ.map(
          (f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`
        ).join(""),
    });
  }

  // ---- Terms and privacy ----
  // The full text, from src/content/legal.js: the same wording the app shows,
  // so crawlers that do not run JavaScript can read the policies too.
  const legalInline = (text) =>
    parseLegalInline(text)
      .map((part) => {
        if (part.href) return `<a href="${esc(part.href)}">${esc(part.text)}</a>`;
        if (part.strong) return `<strong>${esc(part.text)}</strong>`;
        return esc(part.text);
      })
      .join("");

  const legalBody = (doc) =>
    `<h1>${esc(doc.h1)}</h1><p>${esc(doc.intro)}</p>` +
    doc.blocks
      .map((block) => {
        if (block.type === "h2") return `<h2>${esc(block.text)}</h2>`;
        if (block.type === "ul") {
          return `<ul>${block.items
            .map((item) => `<li>${legalInline(item)}</li>`)
            .join("")}</ul>`;
        }
        return `<p>${legalInline(block.text)}</p>`;
      })
      .join("");

  pages.push({
    path: "/terms",
    head: {
      title: PAGES.terms.title,
      description: PAGES.terms.description,
      path: "/terms",
      image: PAGES.terms.ogImage,
    },
    body: () => legalBody(TERMS),
  });

  pages.push({
    path: "/privacy-policy",
    head: {
      title: PAGES.privacy.title,
      description: PAGES.privacy.description,
      path: "/privacy-policy",
      image: PAGES.privacy.ogImage,
    },
    body: () => legalBody(PRIVACY),
  });

  // ---- Pages that must never be indexed (shell only) ----
  // Every address needs its own file here: Vercel does not fall back to
  // app.html for addresses without one (checked 9 Dec 2026), so a route
  // missing from this script shows the 404 page when opened directly.
  for (const [pagePath, name] of [
    ["/cart", "Cart"],
    ["/checkout", "Checkout"],
    ["/order-success", "Order Confirmed"],
    ["/sale", "Christmas Sale"],
  ]) {
    pages.push({
      path: pagePath,
      noindexPage: true,
      head: { title: name, path: pagePath, noindex: true },
      body: () => "",
    });
  }

  // ---- Blog ----
  const sortedPosts = [...POSTS].sort((a, b) => (a.date < b.date ? 1 : -1));

  {
    const crumbs = [
      { name: "Home", path: "/" },
      { name: "Journal", path: "/blog" },
    ];

    pages.push({
      path: "/blog",
      head: {
        title: PAGES.blog.title,
        description: PAGES.blog.description,
        path: "/blog",
        image: PAGES.blog.ogImage,
        jsonLd: breadcrumbJsonLd(crumbs),
      },
      body: () =>
        crumbsHtml(crumbs) +
        `<h1>Gift &amp; Style Ideas</h1>` +
        `<p>Gift guides, styling ideas and cozy-aesthetic inspiration to help you choose the right piece for someone you love, or for yourself.</p>` +
        `<ul>` +
        sortedPosts
          .map(
            (post) =>
              `<li><time datetime="${esc(post.date)}">${esc(
                formatPostDate(post.date)
              )}</time><h2>${link(`/blog/${post.slug}`, post.title)}</h2><p>${esc(
                post.excerpt
              )}</p></li>`
          )
          .join("") +
        `</ul>`,
    });
  }

  function blocksHtml(list) {
    return list
      .map((block) => {
        if (block.type === "h2") return `<h2>${inline(block.text)}</h2>`;
        if (block.type === "h3") return `<h3>${inline(block.text)}</h3>`;
        if (block.type === "ul")
          return `<ul>${block.items.map((i) => `<li>${inline(i)}</li>`).join("")}</ul>`;
        return `<p>${inline(block.text)}</p>`;
      })
      .join("");
  }

  for (const post of POSTS) {
    const postPath = `/blog/${post.slug}`;
    const crumbs = [
      { name: "Home", path: "/" },
      { name: "Journal", path: "/blog" },
      { name: post.title, path: postPath },
    ];

    const picks = (post.productPicks || [])
      .map((id) => products.find((product) => product.id === id))
      .filter(Boolean);

    pages.push({
      path: postPath,
      head: {
        title: post.seoTitle,
        description: post.description,
        path: postPath,
        image: picks[0]?.image,
        type: "article",
        jsonLd: [
          breadcrumbJsonLd(crumbs),
          articleJsonLd({ ...post, image: picks[0]?.image }),
        ],
      },
      body: () =>
        crumbsHtml(crumbs) +
        `<h1>${esc(post.title)}</h1>` +
        `<p class="blog-meta"><time datetime="${esc(post.date)}">${esc(
          formatPostDate(post.date)
        )}</time> · ${esc(post.category)} · ${esc(
          String(post.readingMinutes)
        )} min read</p>` +
        `<div class="blog-body">${blocksHtml(post.blocks)}</div>` +
        (picks.length
          ? `<h2>Designs mentioned in this guide</h2>${productListHtml(picks)}`
          : "") +
        `<h2>Keep reading</h2><ul>${POSTS.filter((p) => p.slug !== post.slug)
          .map((p) => `<li>${link(`/blog/${p.slug}`, p.title)}</li>`)
          .join("")}</ul>`,
    });
  }

  // ---- Products ----
  const SHIPPING_GLANCE =
    `<h2>Shipping &amp; returns at a glance</h2><ul>` +
    `<li>Made to order: each item is printed after you order it, so please allow around 2–7 business days to print and prepare, plus delivery.</li>` +
    `<li>Damaged, defective or incorrect items are replaced with a free reprint or fully refunded when you contact us within 14 days of delivery.</li>` +
    `<li>Because every item is custom printed, we can't accept returns for the wrong size or a change of mind, so check the size options above.</li>` +
    `<li>Secure checkout through Safepay. Read the full ${link(
      "/shipping-returns",
      "Shipping, Returns & Refunds"
    )} policy.</li></ul>`;

  for (const product of products) {
    if (!product.slug) continue;

    const seoInfo = buildProductSeo(product);
    const name = seoInfo.name;
    const collection = seoInfo.collection;
    const canonicalPath = productPath(product);
    const noindex = product.indexable === false;
    const paragraphs = plainParagraphs(product.description);
    const designCopy = PRODUCT_COPY[product.id];

    const crumbs = [
      { name: "Home", path: "/" },
      collectionsCrumb,
      ...(collection ? [{ name: collection.nav, path: collection.path }] : []),
      { name, path: canonicalPath },
    ];

    const images = (product.images || []).slice(0, 4);

    // The first photo is described exactly the way the app describes it
    // (src/components/ui/OptimizedImage.jsx with widths 768 and 1024), so the
    // browser picks the same file for both and downloads it only once.
    const firstPhotoSrcSet = images[0] ? optimizedSrcSet(images[0].src, [768, 1024]) : undefined;
    const related = relatedProducts(product, indexableProducts, 4);
    const otherCollections = crossCollectionPicks(product, indexableProducts, related);
    const themes = themesForProduct(product);
    // The same questions the product page shows (src/content/productFaq.js).
    const faq = buildProductFaq(product, collection?.key);

    const bodyHtml =
      crumbsHtml(crumbs) +
      `<h1>${esc(name)}</h1>` +
      `<p class="product-price">From ${esc(formatPrice(product.priceValue))}</p>` +
      images
        .map(
          (img, index) =>
            `<img src="${esc(
              optimizedImageUrl(img.src, index === 0 ? 768 : 384)
            )}"${
              index === 0 && firstPhotoSrcSet
                ? ` srcset="${esc(firstPhotoSrcSet)}" sizes="(max-width: 900px) 100vw, 50vw"`
                : ""
            } alt="${esc(name)}${
              index ? ` - view ${index + 1}` : ""
            }" width="800" height="800"${
              index === 0 ? ' fetchpriority="high"' : ' loading="lazy"'
            } decoding="async">`
        )
        .join("") +
      (paragraphs.length
        ? `<div class="product-description">${paragraphs
            .map((p) => `<p>${esc(p)}</p>`)
            .join("")}</div>`
        : "") +
      (designCopy
        ? `<section class="product-extra"><h2>About this design</h2>${designCopy
            .map((p) => `<p>${esc(p)}</p>`)
            .join("")}</section>`
        : "") +
      `<section class="product-extra">${SHIPPING_GLANCE}</section>` +
      (faq.length
        ? `<section class="product-extra product-faq"><h2>Frequently asked questions</h2><div class="faq-list">${faq
            .map(
              (entry) =>
                `<details><summary>${esc(entry.q)}</summary><p>${esc(entry.a)}</p></details>`
            )
            .join("")}</div></section>`
        : "") +
      // Links to the theme gift pages this design belongs to (the same ones
      // the product page shows after it loads, see themesForProduct).
      (themes.length
        ? `<section class="product-extra"><h2>More designs like this</h2><ul>${themes
            .map((theme) => `<li>${link(theme.path, theme.nav)}</li>`)
            .join("")}</ul></section>`
        : "") +
      // The same "You may also like" links the product page shows once the app
      // has loaded (chosen by the same helper, see relatedProducts in
      // src/utils/seoShared.js), so search engines can follow them from the
      // page source too.
      (related.length
        ? `<section class="product-extra"><h2>You may also like</h2>${productListHtml(
            related
          )}</section>`
        : "") +
      // One product from each other collection (crossCollectionPicks in
      // src/utils/seoShared.js, also shown by the app), so every product is
      // linked from pages of other collections.
      (otherCollections.length
        ? `<section class="product-extra"><h2>Explore other collections</h2>${productListHtml(
            otherCollections
          )}</section>`
        : "");

    const head = {
      title: name,
      description: seoInfo.description,
      path: canonicalPath,
      image: product.image,
      type: "product",
      noindex,
      // Start fetching the product's details, and the code of the product
      // page, while the browser is still downloading the rest of the page,
      // instead of waiting until that code has loaded and run.
      preloads: [
        `<link rel="preload" as="fetch" href="/api/product?id=${esc(
          encodeURIComponent(product.id)
        )}" crossorigin />`,
        ...productPreloadLinks,
      ],
      jsonLd: [
        breadcrumbJsonLd(crumbs),
        productJsonLd(product, {
          plainDescription: paragraphs.join(" ").slice(0, 500) || undefined,
        }),
      ],
    };

    const rootData = {
      "data-product-id": product.id,
      "data-product-slug": product.slug,
      // What the app shows first while it fetches the details (see
      // readPrerenderSeed in ProductDetails.jsx).
      ...(product.image
        ? {
            "data-product-seed": JSON.stringify({
              name,
              image: product.image,
              crumbs: crumbs.map((crumb) => ({ name: crumb.name, path: crumb.path })),
            }),
          }
        : {}),
    };

    pages.push({ path: canonicalPath, head, body: () => bodyHtml, rootData, noindex });

    // The old address (/product/<id>) keeps working; its canonical points to
    // the readable address so Google consolidates the two.
    pages.push({
      path: `/product/${product.id}`,
      head: { ...head, path: canonicalPath, canonicalPath },
      body: () => bodyHtml,
      rootData,
      noindex,
      legacy: true,
    });
  }

  // ------------------------------------------------------------------
  // The footer links (kept in step with src/components/sections/Footer.jsx)
  // ------------------------------------------------------------------
  const footerHtml = () => {
    const groups = [
      [
        "Shop",
        [
          ...COLLECTIONS.map((c) => [c.path, c.nav]),
          [CHRISTMAS_PAGE.path, "Christmas Gifts"],
        ],
      ],
      ["Gift collections", THEME_PAGES.map((theme) => [theme.path, theme.nav])],
      [
        "Customer care",
        [
          ["/contact", "Contact us"],
          ["/shipping-returns", "Shipping & returns"],
        ],
      ],
      [
        "About",
        [
          ["/about", "Our story"],
          ["/blog", "Gift & Style Journal"],
        ],
      ],
      [
        "Legal",
        [
          ["/privacy-policy", "Privacy policy"],
          ["/terms", "Terms & conditions"],
        ],
      ],
    ];
    const list = (items) =>
      `<ul>${items.map(([href, text]) => `<li>${link(href, text)}</li>`).join("")}</ul>`;

    return (
      `<footer class="prerender-footer"><nav aria-label="Footer">` +
      groups.map(([title, items]) => `<h2>${esc(title)}</h2>${list(items)}`).join("") +
      `</nav></footer>`
    );
  };

  // ------------------------------------------------------------------
  // Write the files
  // ------------------------------------------------------------------
  let written = 0;

  for (const page of pages) {
    const rootAttrs = Object.entries(page.rootData || {})
      .map(([key, value]) => ` ${key}="${esc(value)}"`)
      .join("");

    let html = template.replace(HEAD_PATTERN, () => headBlock(page.head));

    const rootPattern = /<div id="root"><\/div>/;

    if (!rootPattern.test(html)) {
      throw new Error('index.html has no empty <div id="root"></div>');
    }

    // The page content is the <main> landmark, followed by a footer with the
    // site-wide links (the same ones the app's footer shows), so every page
    // links to the policy and contact pages. Pages with no body (cart,
    // checkout...) stay an empty shell.
    html = html.replace(
      rootPattern,
      () =>
        `<div id="root"${rootAttrs}>${
          page.body()
            ? `<main class="prerendered" id="main-content">${page.body()}</main>${footerHtml()}`
            : ""
        }</div>`
    );

    // "/" -> dist/index.html, "/hoodies" -> dist/hoodies.html,
    // "/products/x" -> dist/products/x.html (vercel.json "cleanUrls" serves
    // these without the .html).
    const relative = page.path === "/" ? "index.html" : `${page.path.slice(1)}.html`;
    const target = path.join(DIST, relative);

    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, html);
    written += 1;
  }

  log(`wrote ${written} pre-generated pages`);

  // ------------------------------------------------------------------
  // llms.txt: a short plain-text guide to the site for AI assistants and
  // their crawlers (the format described at llmstxt.org). It is optional and
  // is not something Google uses for ranking. Everything in it comes from the
  // same settings the pages above are built from, so it cannot drift from
  // what the site really says. It never fails the build.
  // ------------------------------------------------------------------
  try {
    const item = (pagePath, name, note) =>
      `- [${name}](${absoluteUrl(pagePath)})${note ? `: ${note}` : ""}`;

    const llms = [
      `# ${SITE_NAME}`,
      "",
      `> ${SITE_NAME} is an online store for original-art hoodies, sweatshirts, T-shirts, tote bags, phone cases and mugs. Every item is printed on demand after it is ordered.`,
      "",
      `- Official website: ${SITE_URL}/`,
      `- Customer support: ${CONTACT_EMAIL}`,
      `- Prices are shown in ${CURRENCY}. Shipping is worked out at checkout from the items and the destination country.`,
      `- Items are made to order: allow around ${HANDLING_DAYS.min}-${HANDLING_DAYS.max} business days for printing and preparation, plus delivery.`,
      "- Returns are not accepted for the wrong size or a change of mind. Damaged, defective or incorrect items are reprinted free or refunded when reported within 14 days of delivery.",
      "",
      "## Collections",
      "",
      ...COLLECTIONS.map((c) => item(c.path, c.nav, c.description)),
      item(PAGES.collections.path, "All collections", PAGES.collections.description),
      "",
      "## Gift ideas and themes",
      "",
      item(CHRISTMAS_PAGE.path, "Christmas Gifts", CHRISTMAS_PAGE.description),
      ...THEME_PAGES.map((t) => item(t.path, t.nav, t.description)),
      "",
      "## Gift and style journal",
      "",
      ...POSTS.map((post) => item(`/blog/${post.slug}`, post.title, post.description)),
      "",
      "## Policies and company",
      "",
      item(PAGES.shipping.path, PAGES.shipping.title, PAGES.shipping.description),
      item(PAGES.about.path, PAGES.about.title, PAGES.about.description),
      item(PAGES.contact.path, PAGES.contact.title, PAGES.contact.description),
      item(PAGES.terms.path, PAGES.terms.title, PAGES.terms.description),
      item(PAGES.privacy.path, PAGES.privacy.title, PAGES.privacy.description),
      "",
      "## Optional",
      "",
      item("/sitemap-products.xml", "Product sitemap", "every product page, with photos"),
      "",
    ].join("\n");

    await writeFile(path.join(DIST, "llms.txt"), llms);
    log("wrote llms.txt");
  } catch (error) {
    console.warn("[postbuild] could not write llms.txt (harmless):", briefError(error));
  }

  // A small list of every product (name, price, one photo), served as a
  // plain static file. The website reads this first, so product lists appear
  // straight away instead of waiting on a live request to Printify (which can
  // take 10 seconds when nothing is cached), then quietly refreshes from the
  // live list in the background. Only written when the full catalog loaded.
  if (haveProducts && mapProductCard) {
    const catalog = JSON.stringify(products.map(mapProductCard));

    await writeFile(path.join(DIST, "catalog.json"), catalog);
    log(`wrote catalog.json (${(catalog.length / 1024).toFixed(0)} KB, ${products.length} products)`);
  }

  // ------------------------------------------------------------------
  // Step 3: sitemap index with today's date, and IndexNow
  // ------------------------------------------------------------------
  const today = new Date().toISOString().slice(0, 10);
  const sitemapIndex =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    ["pages", "collections", "products", "blog"]
      .map(
        (name) =>
          `  <sitemap>\n    <loc>${SITE_URL}/sitemap-${name}.xml</loc>\n    <lastmod>${today}</lastmod>\n  </sitemap>`
      )
      .join("\n") +
    `\n</sitemapindex>\n`;

  await writeFile(path.join(DIST, "sitemap.xml"), sitemapIndex);
  log("refreshed sitemap.xml");

  // The four sitemaps themselves, written as ready-made files. Vercel serves
  // a ready-made file before it looks at vercel.json, so crawlers get these
  // instantly instead of waiting for api/sitemap.js, which reads the products
  // live from Printify (about 12 seconds when nothing is cached, and the cache
  // is emptied at every deploy). The XML comes from the same code the
  // function uses (api/_lib/sitemap-xml.js). Without the product list, the
  // product and collection sitemaps are left to the function, as before. A
  // product published after this deploy still gets its own page (see
  // api/product-page.js) and is listed here at the next deploy.
  try {
    const { buildSitemapXml } = await load("api/_lib/sitemap-xml.js");
    const kinds = haveProducts ? ["pages", "blog", "collections", "products"] : ["pages", "blog"];

    for (const kind of kinds) {
      await writeFile(path.join(DIST, `sitemap-${kind}.xml`), buildSitemapXml(kind, products));
    }
    log(`wrote ${kinds.map((kind) => `sitemap-${kind}.xml`).join(", ")}`);
  } catch (error) {
    console.warn("[postbuild] could not write the sitemaps (the live function still serves them):", briefError(error));
  }

  if (process.env.VERCEL_ENV === "production" && INDEXNOW_KEY) {
    const urls = pages
      .filter((page) => !page.noindexPage && !page.noindex && !page.legacy)
      .map((page) => absoluteUrl(page.path));

    try {
      const response = await fetch("https://api.indexnow.org/indexnow", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          host: new URL(SITE_URL).host,
          key: INDEXNOW_KEY,
          keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
          urlList: urls.slice(0, 10000),
        }),
        signal: AbortSignal.timeout(10000),
      });

      log(`IndexNow: submitted ${urls.length} addresses (HTTP ${response.status})`);
    } catch (error) {
      console.warn("[postbuild] IndexNow ping failed (harmless):", error.message);
    }
  }
}
