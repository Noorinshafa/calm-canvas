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
// To add a product: put its Printify product id in SALE_IDS, but only if it
// really was sold at WAS_PRICE before. (Ids, not web addresses: renaming a
// product in Printify changes its address, and on 8 Dec 2026 that silently
// removed the tag from two of these.)
//
// Price drops (added 4 Dec 2026, sweatshirts 8 Dec, hoodies updated 9 Dec): products
// whose price the owner really lowered in Printify after 30 Nov 2026. PRICE_DROPS holds each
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
// Last day of the Christmas sale. Also given to Google with the crossed-out
// prices (src/utils/seoShared.js), so they stop showing after this day even
// if the site is not rebuilt.
export const SALE_END_DATE = "2026-12-26";
const SALE_ENDS = new Date(`${SALE_END_DATE}T23:59:59`); // 26 December 2026, local time

// The sweatshirts the owner confirmed were listed at $60. The listing
// 68a8925e689ce577fb0a0c85 was confirmed as "Fall Leaves and Mushrooms"; its
// artwork has since changed ("Memory Graphic"), but it is the same listing,
// garment and regular price, so it keeps the sale (owner's request, 9 Dec).
export const SALE_IDS = new Set([
  "6af86ae6f82bf2acb409bc08", // Ugly Christmas Sweater Sweatshirt
  "6adcfa25a01c71b40b093595", // Botanical Bloom Floral Crewneck Sweatshirt
  "6adcf73a5f46552c0d082ce4", // Vintage Radio Cassette Collage Sweatshirt
  "6ad72a0cca090505ac06c76a", // Cozy Christmas Cat Sweatshirt
  "6a838bf0eccf2edda50667a1", // Vintage Cat with Glasses Sweatshirt
  "6a803a2d544d1332da0ca945", // You Are So BOOtiful Skeleton Sweatshirt
  "6a8043c86b09edaab404ff2a", // Do You Believe in Humans? Ghost Duo Sweatshirt
  "68a8925e689ce577fb0a0c85", // Memory Graphic Sweatshirt (was Fall Leaves and Mushrooms)
]);

// Smallest saving worth a tag.
const MIN_PERCENT = 5;

// Product id -> previous price in dollars (see "Price drops" above).
export const PRICE_DROPS = new Map([
  // Phone cases (prices lowered again on 9 Dec 2026). Same rule as the
  // hoodies and bags: the previous price is the LOWEST price seen since
  // 30 Nov (30 Nov, 4 Dec and 9 Dec checks). No tag for cases now at or
  // above that price, or less than MIN_PERCENT below it: Pink Strawberry
  // Daisy, Purple Lavender, Pink Tulip Bouquet, Watercolor Butterflies
  // Magnetic, Vintage Floral Mandala, Black Dog Face, Haunted House,
  // Crowned Skull, Pink Tulips Watercolor.
  ["6a80e732ec7356aec308de79", 29.99], // autumn-maple-leaves-phone-case
  ["6a89b5d0b28bfd90fd000c59", 28.25], // autumn-pumpkin-patch-phone-case
  ["6a80e38f8646a44df20891b5", 30.99], // autumn-pumpkins-and-daisies-phone-case
  ["6a80e43e510b14394902935b", 29.99], // black-and-white-bat-pattern-phone-case
  ["6a80e9d8324694249300920a", 22.82], // black-floral-vine-pattern-impact-resis
  ["6a80e800ec7356aec308def1", 28.25], // black-spider-and-web-phone-case
  ["6a8997fc6c33d751760708a4", 28.25], // blue-watercolor-floral-phone-case
  ["6a80e8a47877c14b58039012", 30.99], // boo-halloween-ghost-pumpkin-phone-case
  ["6a8994ae6c33d75176070646", 28.25], // colorful-gemstone-pattern-phone-case
  ["6a88dd8fb920c1dbda0e3e92", 28.99], // floral-protective-phone-case
  ["6a88decfdfc5e4a6b9075485", 28.25], // mint-ribbon-bow-phone-case
  ["688b1fbd0c944a87a0050406", 25.99], // mustard-yellow-sport-motorcycle-tough-
  ["6a80e69aec7356aec308de16", 29.99], // pastel-alcohol-ink-art-phone-case
  ["688a2611a68dbed5830fde8a", 23.25], // pastel-watercolor-floral-tough-phone-c
  ["6a8995f47d03cca2e4068e64", 22.99], // pink-cherry-blossom-tree-phone-case
  ["6a89ba2c484994129f03c031", 28.25], // pink-watercolor-floral-tough-phone-cas
  ["6a80e1b29a12f41c460bc788", 29.99], // red-glitter-drip-phone-case
  ["6a88d93db01e727a0f032f33", 30.99], // romantic-couple-holding-hands-magnetic
  ["6a888966a9520d71fa0e90a1", 29.25], // sunflower-field-tough-phone-case
  ["6a80e5112bfafb4db404be91", 29.99], // tough-dog-artwork-protective-case
  ["6a89971b7d03cca2e4068f24", 28.25], // vintage-pink-car-on-coastal-road-phone
  // Hoodies (prices lowered again on 9 Dec 2026). Each previous price is the
  // LOWEST price the hoodie was seen selling at on this site since 30 Nov
  // (30 Nov, 4 Dec and 8 Dec checks): e.g. the all-over-print hoodies sold
  // at $85 from 4 Dec, so their tag is measured from $85, not $95. The $85
  // the owner had planned for other hoodies was never charged, so it is not
  // used. Left out (no real drop of MIN_PERCENT): Floral Love Graphic,
  // Christmas Gnome Trio, Pumpkin Keeps Me Nice, Cat Mom, Vintage Rose,
  // Red and Green Snowflake, Autumn Maple Leaves Zip.
  ["6a80cbc7fbbfe7338a01c754", 35.97], // Halloween Gnome with Skull Hat Hoodie
  ["6a9dd0687f05b87d4e079d6f", 46.65], // Faith Script Hoodie
  ["6a8380412e7ea0b0a803ce53", 46.18], // Silhouette Couple Holding Hands Black Hoodie
  ["6a834d632d33e52a730471ae", 45.99], // Halloween Night Bat Silhouette Hoodie
  ["6a9dcc22d7087f41d50db1ab", 49.5], // Minimal Ants Illustration Hoodie
  ["6a83826441def4ea4e01c743", 49.59], // Meow Paw Print Hoodie
  ["6a765066e2e829b81c0b8e7c", 46.5], // Black Spider and Web Hoodie
  ["6a834fc8b53d5a10bc0e98d3", 47.72], // Jack-o'-Lantern Face Zip Hoodie
  ["6a9dcec026f77624df0e71d5", 53.63], // Flying Bats and Hanging Spider Hoodie
  ["6a89d95a69582237f506903f", 50.83], // Blue Tropical Fish and Jellyfish Hoodie
  ["6a89c23558ae23311105c09d", 50.83], // Royal Skull with Crown Graphic Hoodie
  ["6a7653cdfa4015c40208cb20", 50.83], // Teal Crown Silhouette Mermaid Hoodie
  ["6a8a08a6346a01c09106e0c3", 55.55], // Pastel Watercolor Butterflies Hoodie
  ["6a89d4437087bb9709071f9d", 55.55], // Pink Ribbon Bow Hoodie
  ["6a80a45d2f435256d20046c5", 55.39], // Halloween Boo Graphic Hoodie
  ["6a80a1d32f435256d20044d6", 55.55], // Falling For You and Bow Design Hoodie
  ["6a88c2c5f4cb4a55f8060887", 81.82], // Watercolor Floral Pattern Hoodie
  ["6a8a034482fd9fafc801fc31", 85], // Tiger Stripe Allover Print Hoodie
  ["6a88d58e08274c014000eb5c", 85], // Yellow Watercolor Sunflower Pattern Hoodie
  ["6a809fb7854b11d74d08c809", 85], // Black Spider Web Pattern Hoodie
  ["6a809c90d65de173b8099548", 85], // Falling Autumn Leaves Hoodie
  ["6a809aa9d9cfa70ce30ac4fa", 85], // Autumn Watercolor Gradient Hoodie
  // Published 14 Dec 2026 and listed on this site at $60.82; the owner then
  // lowered it to $47.82 the same day (checked live: 60.82 in the catalog,
  // 47.82 from Printify).
  ["6b2020f37bb9d3cf9900a991", 60.82], // Love Heart and Ribbon Design Hoodie
  // Published 15 Dec 2026 and shown on their live product pages at these
  // prices; the owner lowered them the same afternoon (checked live, 15 Dec).
  ["6b21576a6fd166f1f801cc7a", 65], // Butterfly Floral Trail Full Zip Hoodie
  ["6b2155557c9928e2230f4e3b", 68.05], // Gorgeous Script Dark-Haired Woman Heart Details Hoodie
  ["6b215354ecd9f9b9720931a2", 65], // Full Zip Sunflower Be Kind Hoodie
  ["6b215023d1ae93d093095e05", 56.58], // Game Day Football Graphic Hoodie
  ["6b214972afc5677c1c00c921", 68.05], // Samurai Warrior Hoodie, Japanese Character Artwork
  ["6b214788ca13597a690214e0", 68.05], // Love Script Heart Hoodie
  // Sweatshirts (prices lowered on 8 Dec 2026; their short-lived higher
  // prices of 4 Dec are NOT used as the previous price). Left out: the 8
  // Christmas sweatshirts (they have the $60 sale above), the ones whose
  // price did not drop by MIN_PERCENT. Believe Typography is the listing that
  // was "Ghost and Vampire Window" ($50.13 on 30 Nov); same listing and
  // garment, new artwork.
  ["6a83925141def4ea4e01d50a", 50.99], // Ghosts at the Window Sweatshirt
  ["6ab695c564a7a404040564d3", 45.78], // Mona Lisa Portrait Sweatshirt
  ["6a887b180bb8aed7d50dcf95", 40.78], // Watercolor Samurai Illustration Sweatshirt
  ["6a80404e544d1332da0cad9e", 40.78], // Schnauzer and Pack of Dogs Crewneck Sweatshirt
  ["6a803e80544d1332da0cac13", 41.95], // Australian Shepherd in Witch Hat Sweatshirt
  ["6a839359eeb440bb160c92ed", 45.28], // Dancing Ghosts Crewneck Sweater
  ["6ab68cb6bd3a000e1706fce1", 40.28], // Pumpkin Love Crewneck Sweatshirt
  ["6a862c3d79c3d6bf2a098d7f", 40.28], // Blue Dolphins Crewneck Sweatshirt
  ["6a8395c037d7fe02a30a86dd", 40.28], // Black Cat 'Meow' Sign Sweatshirt
  ["6a80428b8fde26feb80b6abe", 40.28], // Red Spider Mask Sweatshirt
  ["6a8491586cbe98faa20894ed", 46.13], // Step Out of Your Comfort Zone Sweatshirt
  ["6adf8247c392daed6500d74f", 45.2], // Christmas Penguin and Tree Sweatshirt
  ["6a8a0dd23ca68b402a0fd6e0", 45.2], // Watercolor Purple and Pink Butterflies Sweatshirt
  ["6a848f905b2598a3e1059e0c", 50.2], // Sunflower Bouquet Crewneck Sweatshirt
  ["6a83908feccf2edda5066beb", 50.2], // Cute Ghost Duo Halloween Sweatshirt
  ["6a848d6c54baac2309065208", 50.07], // Don't Stop, Stay Proud Sweatshirt
  ["6a67d7b17c9666b6bb0ec923", 45.99], // Black Spider Graphic Sweatshirt
  ["6a8394918a57c4820d0af637", 50.13], // Believe Typography Sweatshirt
  ["6b214a1769fc437c3b0ef7ac", 60.23], // Dark theme Memory Graphic Sweatshirt (new 15 Dec, lowered same day)
  // Tote bags (prices lowered again on 9 Dec 2026). As for hoodies, each
  // previous price is the LOWEST price seen since 30 Nov (30 Nov, 4 Dec and
  // 8-9 Dec checks). Totes now at or above that price get no tag: Plaid Bow,
  // Rustic Fall, Autumn Pumpkin Floral, Thanksgiving Harvest, Botanical; the
  // Yellow Wildflower, Vintage Butterflies, Orange Leaf and Cute Skull totes
  // dropped by less than MIN_PERCENT.
  ["6a72491f61fa4a6c1c076111", 30.83], // Pink Blossoms All-Over Print Tote Bag
  ["6a834995b6a28817990062f2", 28.63], // Schnauzer Pattern Tote Bag
  ["6a8347dbcbd26c16d5016008", 28.63], // Autumn Pumpkin Wreath Tote Bag
  // T-shirts
  ["6a8a115b3ca68b402a0fd9e7", 30.83], // Gothic Rock Skull T-Shirt
  ["6a9dbffe7f05b87d4e078ede", 30.13], // Japanese Hairpin Woman Graphic Tee
  ["6a9dbdcc7f05b87d4e078c90", 30.13], // Blue Orange Dragon T-Shirt
  ["6a8a151333aae0b9f70dcdca", 30.47], // Horror Skull Graphic T-Shirt
  ["6a9d49d9909caf83240ddf8f", 30.33], // Red-Eyed Pitbull Illustration T-Shirt
  ["6a9dc80cc46cb584ca0d1c5f", 30.99], // Romantic Couple Graphic Tee
  // Weekender bags (same rule; lowered again on 9 Dec 2026). No tag:
  // Autumn Theme Thanksgiving (now above its 30 Nov price) and Emerald Green
  // (same price).
  ["6a88ac7ed0d27ba8d9055cfb", 52.68], // Vintage Persian Rug Pattern Weekender Bag
  ["6a88a9318fa6d8bef70aadf6", 56.68], // Pink Wildflower Meadow Weekender Bag
  ["6a80ebded0972160f107a6e2", 51.68], // Pink Watercolor Floral Travel Weekender Bag
  ["6a80eb74c30f5740040cce9f", 51.68], // Yellow Sunflower Pattern Weekender Bag
  ["6a97273f5aee31114905b88f", 52.72], // Watercolor Abstract Floral Weekender Bag
  ["6a97239837981fb1f80eff38", 50.72], // Blue Floral Watercolor Weekender Bag
  ["6a9721dd37981fb1f80efd06", 52.72], // Blue Floral Poppy Illustration Weekender Bag
  ["6a971e88c522c385e7047593", 52.72], // Teal Floral Illustration Weekender Bag
  ["6a971d1accd0b7756c03677e", 52.72], // Red Black Stripe Floral Pattern Weekender Bag
  ["6a971858e030ae64c00a0f24", 52.72], // Gold Glitter Wave Weekender Bag
  ["6a9714b07e59fdd12e020eff", 52.72], // Red Rose Pattern Weekender Bag
  ["6a80eccac9ee4a94a50cd80c", 51.68], // Teal Floral Pattern Weekender Bag
]);

// From this price up, a price drop is shown in dollars ("$10 OFF").
const PRICE_DROP_DOLLARS = 80;

// Real savings of this many percent or less are labelled "Special Christmas
// Offer" instead of a percentage (owner's choice, 9 Dec 2026). The old price
// is still shown crossed out, so the real saving stays visible.
const SMALL_SAVING_MAX = 10;
const SMALL_SAVING_LABEL = "Special Christmas Offer";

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

  return { wasPrice, label, percent };
}

// Sweatshirts at or below this price show "Special Price".
const SPECIAL_COLLECTION = "sweatshirts";
const SPECIAL_MAX = 50;

// Other products that show "Special Price" (no earlier price or percentage
// is claimed): hoodies at $46.39 whose price did not really drop, so they
// cannot honestly show "16% OFF" like the others at that price (9 Dec 2026).
const SPECIAL_IDS = new Set([
  "6b03363ed0494fc130011b37", // Floral Love Graphic Hoodie
  "6ade114f9760402ba10b2058", // Christmas Gnome Trio Hoodie
]);

// New products that show the words "Special Christmas Offer" (owner's choice,
// 14 Dec 2026). They are new, so they have no earlier price: like "Special
// Price", this tag claims no saving, shows no crossed-out price and no
// percentage, and is not sent to Google as a sale price. It ends with the sale.
const CHRISTMAS_OFFER_IDS = new Set([
  "6b20184855e78fc262078093", // Colorful Floral Pattern Tote Bag
  "6b2017739c31bec6f5044d50", // Colorful Bow and Country Blessings Zippered Canvas Tote
  "6b20166694e22dd21806301f", // Pink Floral Pattern Tote Bag
  "6b20148abbeaf79c7f06899b", // Watercolor Floral Garden Tote Bag
  "6b2013b294e22dd218062be6", // Vintage Floral Bouquet Zippered Canvas Tote
]);

// { wasPrice, percent } for a product on sale at `price` (a number, in
// dollars), or null when it is not on sale, the sale is over, or the price is
// not below the previous price (e.g. a larger size that costs more).
export function saleInfo(id, price, now = new Date()) {
  if (!id || !SALE_IDS.has(String(id)) || now > SALE_ENDS) return null;

  const value = Number(price);
  if (!Number.isFinite(value) || value <= 0 || value >= WAS_PRICE) return null;

  const percent = Math.floor(((WAS_PRICE - value) / WAS_PRICE) * 100);
  if (percent < MIN_PERCENT) return null;

  return { wasPrice: WAS_PRICE, percent };
}

// The tag to show on a product, worked out from its current price:
//   { type: "sale", label: "50% OFF", wasPrice: 60, percent: 50 }  real reduction
//   { type: "sale", label: "$15 OFF", wasPrice: 95, percent: 15 }  real price drop
//   { type: "sale", label: "Special Christmas Offer", wasPrice: 85, percent: 10 }
//                                                     real saving of 10% or less
//   { type: "special", label: "Special Price" }       low-priced sweatshirt
//   { type: "special", label: "Special Christmas Offer" }
//                                                     new product, no price claim
//   null                                              no tag
// `collectionKey` is the product's collection ("sweatshirts", "mugs", ...);
// `id` is its Printify product id (for PRICE_DROPS).
export function priceTag(slug, price, collectionKey, { id = "", now = new Date() } = {}) {
  const sale = saleInfo(id, price, now);
  if (sale) {
    return {
      type: "sale",
      label: sale.percent <= SMALL_SAVING_MAX ? SMALL_SAVING_LABEL : `${sale.percent}% OFF`,
      wasPrice: sale.wasPrice,
      percent: sale.percent,
    };
  }

  const drop = priceDropInfo(id, price, now);
  if (drop) {
    return {
      type: "sale",
      label: drop.percent <= SMALL_SAVING_MAX ? SMALL_SAVING_LABEL : drop.label,
      wasPrice: drop.wasPrice,
      percent: drop.percent,
    };
  }

  const value = Number(price);
  if (id && SPECIAL_IDS.has(String(id)) && now <= SALE_ENDS) {
    return { type: "special", label: "Special Price" };
  }
  if (id && CHRISTMAS_OFFER_IDS.has(String(id)) && now <= SALE_ENDS) {
    return { type: "special", label: SMALL_SAVING_LABEL };
  }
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

// True while the Christmas sale tags can show (until SALE_ENDS).
export function saleActive(now = new Date()) {
  return now <= SALE_ENDS;
}

// The products that are really on sale right now, with their tag, and the
// biggest real saving among them (for "up to N% off"). Worked out from the
// same rules as the tags, so the claim always matches what the cards show.
// `collectionKeyOf(product)` returns the product's collection key.
export function saleSummary(products, collectionKeyOf, now = new Date()) {
  const items = [];
  let maxPercent = 0;

  for (const product of products || []) {
    const tag = priceTag(product.slug, product.priceValue, collectionKeyOf(product), {
      id: product.id,
      now,
    });
    if (tag?.type !== "sale") continue;
    items.push(product);
    maxPercent = Math.max(maxPercent, tag.percent || 0);
  }

  return { items, maxPercent };
}
