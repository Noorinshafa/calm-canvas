import { getAllProductSummaries } from "./_lib/printify-shared.js";
import {
  SITE_URL,
  SITE_NAME,
  DEFAULT_DESCRIPTION,
  CURRENCY,
  COLLECTIONS,
  HANDLING_DAYS,
} from "../src/config/site.js";
import { FREE_SHIPPING } from "../src/config/shipping.js";
import { isInCategory } from "../src/utils/matchesCategory.js";
import { priceTag, SALE_END_DATE } from "../src/content/sale.js";
import { crawlableImageUrl } from "../src/utils/imageUrl.js";
import {
  productPath,
  cleanProductName,
  findCollectionForProduct,
  buildProductSeo,
} from "../src/utils/seoShared.js";

// A product feed in the Google Merchant Center / Pinterest catalog format
// (RSS 2.0 with the "g:" fields), available at /feed/google-products.xml.
//
// Google Merchant Center reads this file once a day (data source "PRODUCTS
// SOURCE 2", United States, free listings). A product feed is the strongest
// source Google uses: its values win over the Merchant Center settings and
// over the product pages' structured data.
//
// It lists each product once at its lowest price, with no tax or size values,
// because those depend on the variant. Shipping comes from the Merchant
// Center delivery settings (a flat US rate that is never lower than what the
// site charges), except for products that ship free in the US: those carry
// their own US shipping price of 0 (see freeUsShipping below), so Google
// shows them with free delivery. A product on a real sale (the same rule as
// the "% OFF" tag on the site, src/content/sale.js) is listed with its
// earlier price as `price` and the current price as `sale_price`, so Google
// can show the saving; the sale ends with the Christmas sale. Clothing (hoodies, sweatshirts, T-shirts) also gets the three
// details Google requires for apparel: gender, age group and colour. The
// colour is the colour of the main photo (see mainPhotoColor in
// _lib/printify-shared.js); all-over-print pieces have no single colour, so
// they are listed as "Multicolor".

// Google product category 212 = Apparel & Accessories > Clothing > Shirts & Tops.
const APPAREL_COLLECTIONS = new Set(["hoodies", "tshirts", "sweatshirts"]);
const APPAREL_CATEGORY_ID = "212";

// Products that ship free in the US: the same rule the checkout uses
// (api/_lib/shipping.js, isExcludedProduct): a product ships free unless it
// belongs to one of FREE_SHIPPING.excludeCollections. As there, a blueprint
// listed in a collection is matched by its number alone, and only a blueprint
// the shop has never used is matched by its title.
const EXCLUDED_COLLECTIONS = COLLECTIONS.filter((collection) =>
  FREE_SHIPPING.excludeCollections.includes(collection.key)
);
const KNOWN_BLUEPRINTS = new Set(
  COLLECTIONS.flatMap((collection) => collection.match.ids || []).map(Number)
);

function freeUsShipping(product) {
  if (FREE_SHIPPING.countryCode !== "US") return false;

  const blueprintId = Number(product.blueprint_id);
  const blueprintTitle = KNOWN_BLUEPRINTS.has(blueprintId) ? "" : product.blueprintTitle || "";

  return !EXCLUDED_COLLECTIONS.some((collection) =>
    isInCategory(
      { blueprint_id: blueprintId, blueprintTitle },
      collection.match.keywords,
      collection.match.ids,
      collection.match.exclude
    )
  );
}

// From when the earlier prices apply (the catalog they were measured from,
// 30 November) to the last day of the sale, in Google's date format.
const SALE_PERIOD = `2026-11-30T00:00+0000/${SALE_END_DATE}T23:59+0000`;

function xmlEscape(value) {
  return String(value ?? "").replace(/[<>&'"]/g, (char) => {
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

function plainText(html, max = 4500) {
  return String(html || "")
    .replace(/<\s*br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|ul|ol)>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export default async function handler(req, res) {
  try {
    const products = await getAllProductSummaries();

    const items = products
      .filter((product) => product.indexable !== false && product.slug && product.image)
      .map((product) => {
        const name = cleanProductName(product.title);
        const collection = findCollectionForProduct(product);
        const description =
          plainText(product.description) || buildProductSeo(product).description;

        const isApparel = Boolean(
          collection && APPAREL_COLLECTIONS.has(collection.key)
        );
        const isWomens = /\bwomen'?s\b/i.test(product.blueprintTitle || "");

        // Printify's own photo address is blocked for Google (see
        // crawlableImageUrl), so the extra photos are given the same way as
        // the main one.
        const extraImages = (product.images || [])
          .slice(1, 10)
          .map(
            (image) =>
              `      <g:additional_image_link>${xmlEscape(
                crawlableImageUrl(image.src, SITE_URL)
              )}</g:additional_image_link>`
          );

        const price = Number(product.priceValue);
        const tag = priceTag(product.slug, price, collection?.key, { id: product.id });
        const wasPrice = Number(tag?.wasPrice);
        const onSale = tag?.type === "sale" && Number.isFinite(wasPrice) && wasPrice > price;

        const priceLines = onSale
          ? [
              `      <g:price>${wasPrice.toFixed(2)} ${CURRENCY}</g:price>`,
              `      <g:sale_price>${price.toFixed(2)} ${CURRENCY}</g:sale_price>`,
              `      <g:sale_price_effective_date>${SALE_PERIOD}</g:sale_price_effective_date>`,
            ]
          : [`      <g:price>${price.toFixed(2)} ${CURRENCY}</g:price>`];

        // A product's own shipping replaces the Merchant Center setting for
        // that country, delivery time included, so the time is given too:
        // printed in HANDLING_DAYS (2-7 business days), then 2-5 business
        // days of US delivery (the same estimates the site shows).
        const shippingLines = freeUsShipping(product)
          ? [
              "      <g:shipping>",
              "        <g:country>US</g:country>",
              "        <g:service>Standard</g:service>",
              `        <g:price>0.00 ${CURRENCY}</g:price>`,
              "        <g:min_transit_time>2</g:min_transit_time>",
              "        <g:max_transit_time>5</g:max_transit_time>",
              "      </g:shipping>",
              `      <g:min_handling_time>${HANDLING_DAYS.min}</g:min_handling_time>`,
              `      <g:max_handling_time>${HANDLING_DAYS.max}</g:max_handling_time>`,
            ]
          : [];

        return [
          "    <item>",
          `      <g:id>${xmlEscape(product.id)}</g:id>`,
          `      <title>${xmlEscape(name.slice(0, 150))}</title>`,
          `      <description>${xmlEscape(description)}</description>`,
          `      <link>${xmlEscape(`${SITE_URL}${productPath(product)}`)}</link>`,
          // Printify's own photo address is blocked for Google (see crawlableImageUrl).
          `      <g:image_link>${xmlEscape(
            crawlableImageUrl(product.image, SITE_URL)
          )}</g:image_link>`,
          ...extraImages,
          "      <g:availability>in_stock</g:availability>",
          ...priceLines,
          ...shippingLines,
          "      <g:condition>new</g:condition>",
          `      <g:brand>${xmlEscape(SITE_NAME)}</g:brand>`,
          "      <g:identifier_exists>no</g:identifier_exists>",
          ...(collection
            ? [`      <g:product_type>${xmlEscape(collection.nav)}</g:product_type>`]
            : []),
          ...(isApparel
            ? [
                `      <g:google_product_category>${APPAREL_CATEGORY_ID}</g:google_product_category>`,
                `      <g:gender>${isWomens ? "female" : "unisex"}</g:gender>`,
                "      <g:age_group>adult</g:age_group>",
                `      <g:color>${xmlEscape(product.feedColor || "Multicolor")}</g:color>`,
              ]
            : []),
          "    </item>",
        ].join("\n");
      });

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n` +
      `  <channel>\n` +
      `    <title>${xmlEscape(SITE_NAME)}</title>\n` +
      `    <link>${SITE_URL}/</link>\n` +
      `    <description>${xmlEscape(DEFAULT_DESCRIPTION)}</description>\n` +
      `${items.join("\n")}\n` +
      `  </channel>\n` +
      `</rss>\n`;

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader(
      "Cache-Control",
      "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400"
    );
    return res.status(200).send(xml);
  } catch (error) {
    console.error("feed: failed:", error.message);
    res.setHeader("Retry-After", "3600");
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    return res.status(503).send("Feed temporarily unavailable.");
  }
}
