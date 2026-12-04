// Christmas sale: "% OFF" tags with the previous price crossed out.
//
// Honesty rules (US FTC "former price" guide, UK DMCC/CMA pricing rules, EU
// Price Indication Directive art. 6a):
// - Only products that really were on sale at WAS_PRICE on this site before
//   their price was lowered are listed here. The owner confirmed this on
//   15 Nov 2026 for the sweatshirts below (regular price $60, lowered to
//   $29.78 / $30.78 for Christmas).
// - The tag shows the previous price as well as the percentage, and the
//   percentage is always rounded DOWN, so it never claims more than the real
//   saving.
// - The sale ends by itself after SALE_ENDS: a "sale" that never ends would
//   turn the old price into a fake reference price.
//
// Nothing here changes a real price: the cart, checkout and Safepay always use
// the product's actual price from Printify.
//
// To add a product: put its slug (the last part of its /products/... address)
// in SALE_SLUGS, but only if it really was sold at WAS_PRICE before.
//
// Price drops (added 4 Dec 2026): products whose price the owner really
// lowered in Printify between 30 Nov and 4 Dec 2026. PRICE_DROPS holds each
// one's previous price (its lowest price, as listed on this site on 30 Nov
// 2026, from the catalog snapshot of that day). Only drops of MIN_PERCENT or
// more are listed, and mugs are left out (the owner did not ask for them).
// Products whose price went UP get no tag: a "% off" measured from a price
// that was never charged would be a fake reference price.
// Keyed by Printify product id, not by slug, so renaming a product in
// Printify (which changes its web address) does not lose its tag. Prices at
// or above PRICE_DROP_DOLLARS show a dollar saving ("$10 OFF"), cheaper ones a
// percentage. Both round DOWN. They end with the sale (SALE_ENDS).
//
// "Special Price": other sweatshirts priced at SPECIAL_MAX or less get a
// "Special Price" tag instead (the owner lowered their profit on them). It
// makes no claim about an earlier price, so it shows no crossed-out price and
// no percentage.

export const WAS_PRICE = 60;

// Last day of the sale (inclusive, the visitor's own time zone).
const SALE_ENDS = new Date(2026, 11, 26, 23, 59, 59); // 26 December 2026

export const SALE_SLUGS = new Set([
  "ugly-christmas-sweater-sweatshirt-unisex-christmas-crewneck-with-retro-reindeer",
  "botanical-bloom-floral-crewneck-sweatshirt-for-woman",
  "vintage-radio-cassette-collage-sweatshirt",
  "cozy-christmas-cat-sweatshirt-burgundy-holiday-graphic-pullover",
  "vintage-cat-with-glasses-sweatshirt",
  "you-are-so-bootiful-skeleton-illustration-sweatshirt",
  "do-you-believe-in-humans-ghost-duo-sweatshirt",
  "fall-leaves-and-mushrooms-crewneck-sweatshirt",
]);

// Smallest saving worth a tag.
const MIN_PERCENT = 5;

// Product id -> previous price in dollars (see "Price drops" above).
export const PRICE_DROPS = new Map([
  // Phone cases
  ["6a89ba2c484994129f03c031", 30.99], // Pink Watercolor Floral Tough Phone Case
  ["6a89b5d0b28bfd90fd000c59", 30.99], // Autumn Pumpkin Patch Phone Case
  ["6a8997fc6c33d751760708a4", 30.99], // Blue Watercolor Floral Phone Case
  ["6a89971b7d03cca2e4068f24", 30.99], // Vintage Pink Car on Coastal Road Phone Case
  ["6a8994ae6c33d75176070646", 30.99], // Colorful Gemstone Pattern Phone Case
  ["6a88decfdfc5e4a6b9075485", 30.99], // Mint Ribbon Bow Phone Case
  ["6a80e800ec7356aec308def1", 30.99], // Black Spider and Web Phone Case
  ["6a88dd8fb920c1dbda0e3e92", 30.99], // Floral Protective Phone Case
  ["6a888966a9520d71fa0e90a1", 30.99], // Sunflower Field Tough Phone Case
  ["6a80e43e510b14394902935b", 33.99], // Black and White Bat Pattern Phone Case
  ["6a80e1b29a12f41c460bc788", 33.99], // Red Glitter Drip Phone Case
  // Hoodies
  ["6a834d632d33e52a730471ae", 50.99], // Halloween Night Bat Silhouette Hoodie
  ["6a8380412e7ea0b0a803ce53", 50.18], // Silhouette Couple Holding Hands Black Hoodie
  ["6a9dd0687f05b87d4e079d6f", 55.43], // Faith Script Hoodie
  ["6a9dcc22d7087f41d50db1ab", 55.15], // Minimal Ants Illustration Hoodie
  ["6a88c2c5f4cb4a55f8060887", 95.27], // Watercolor Floral Pattern Hoodie
  ["6a8a034482fd9fafc801fc31", 95], // Tiger Stripe Allover Print Hoodie
  ["6a88d58e08274c014000eb5c", 95], // Yellow Watercolor Sunflower Pattern Hoodie
  ["6a809fb7854b11d74d08c809", 95], // Black Spider Web Pattern Hoodie
  ["6a809c90d65de173b8099548", 95], // Falling Autumn Leaves Hoodie
  ["6a809aa9d9cfa70ce30ac4fa", 95], // Autumn Watercolor Gradient Hoodie
  // Sweatshirts
  ["6a83925141def4ea4e01d50a", 50.99], // Ghosts at the Window Sweatshirt
  // Tote bags
  ["6a72491f61fa4a6c1c076111", 42.63], // Pink Blossoms All-Over Print Tote Bag
  // T-shirts
  ["6a8a115b3ca68b402a0fd9e7", 30.83], // Gothic Rock Skull T-Shirt
  ["6a9dbffe7f05b87d4e078ede", 30.13], // Japanese Hairpin Woman Graphic Tee
  ["6a9dbdcc7f05b87d4e078c90", 30.13], // Blue Orange Dragon T-Shirt
  ["6a8a151333aae0b9f70dcdca", 30.47], // Horror Skull Graphic T-Shirt
  ["6a9d49d9909caf83240ddf8f", 30.33], // Red-Eyed Pitbull Illustration T-Shirt
  ["6a9dc80cc46cb584ca0d1c5f", 30.99], // Romantic Couple Graphic Tee
  // Weekender bags
  ["6a88ac7ed0d27ba8d9055cfb", 60.68], // Vintage Persian Rug Pattern Weekender Bag
  ["6a88a9318fa6d8bef70aadf6", 60.68], // Pink Wildflower Meadow Weekender Bag
]);

// From this price up, a price drop is shown in dollars ("$10 OFF").
const PRICE_DROP_DOLLARS = 80;

// { wasPrice, label } for a product whose price really dropped, or null.
// The comparison is with the product's previous LOWEST price, so a bigger
// size that costs more shows a smaller saving, or none, never a bigger one.
export function priceDropInfo(id, price, now = new Date()) {
  if (!id || now > SALE_ENDS) return null;

  const wasPrice = PRICE_DROPS.get(String(id));
  const value = Number(price);
  if (!wasPrice || !Number.isFinite(value) || value <= 0 || value >= wasPrice) {
    return null;
  }

  const percent = Math.floor(((wasPrice - value) / wasPrice) * 100);
  if (percent < MIN_PERCENT) return null;

  const label =
    value >= PRICE_DROP_DOLLARS
      ? `$${Math.floor(wasPrice - value)} OFF`
      : `${percent}% OFF`;

  return { wasPrice, label };
}

// Sweatshirts at or below this price show "Special Price".
const SPECIAL_COLLECTION = "sweatshirts";
const SPECIAL_MAX = 50;

// { wasPrice, percent } for a product on sale at `price` (a number, in
// dollars), or null when it is not on sale, the sale is over, or the price is
// not below the previous price (e.g. a larger size that costs more).
export function saleInfo(slug, price, now = new Date()) {
  if (!slug || !SALE_SLUGS.has(slug) || now > SALE_ENDS) return null;

  const value = Number(price);
  if (!Number.isFinite(value) || value <= 0 || value >= WAS_PRICE) return null;

  const percent = Math.floor(((WAS_PRICE - value) / WAS_PRICE) * 100);
  if (percent < MIN_PERCENT) return null;

  return { wasPrice: WAS_PRICE, percent };
}

// The tag to show on a product, worked out from its current price:
//   { type: "sale", label: "50% OFF", wasPrice: 60 }  real reduction
//   { type: "sale", label: "$10 OFF", wasPrice: 95 }  real price drop
//   { type: "special", label: "Special Price" }       low-priced sweatshirt
//   null                                              no tag
// `collectionKey` is the product's collection ("sweatshirts", "mugs", ...);
// `id` is its Printify product id (for PRICE_DROPS).
export function priceTag(slug, price, collectionKey, { id = "", now = new Date() } = {}) {
  const sale = saleInfo(slug, price, now);
  if (sale) return { type: "sale", label: `${sale.percent}% OFF`, wasPrice: sale.wasPrice };

  const drop = priceDropInfo(id, price, now);
  if (drop) return { type: "sale", label: drop.label, wasPrice: drop.wasPrice };

  const value = Number(price);
  if (
    collectionKey === SPECIAL_COLLECTION &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= SPECIAL_MAX
  ) {
    return { type: "special", label: "Special Price" };
  }

  return null;
}
