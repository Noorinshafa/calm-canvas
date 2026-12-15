import { assignSlugs, hasGenericTitle } from "./product-slug.js";

const PRINTIFY_SHOP_ID = "23619549";
const PRINTIFY_API_BASE = "https://api.printify.com/v1";

export function printifyHeaders() {
  return { Authorization: `Bearer ${process.env.PRINTIFY_API_TOKEN}` };
}

// Only variants Printify will actually accept an order for. Used both when
// computing a listing price (so we don't quote a price for something
// unbuyable) and when building the product-detail response (so a customer
// can never select -- and pay for -- an option Printify will reject).
function availableVariants(product) {
  const available = (product.variants || []).filter(
    (variant) => variant.is_enabled !== false && variant.is_available !== false
  );

  // If literally every variant is flagged unavailable, fall back to the
  // raw list -- better to show something than an empty product page.
  return available.length ? available : product.variants || [];
}

function computePrice(product) {
  const prices = availableVariants(product)
    .map((variant) => variant.price)
    .filter((price) => typeof price === "number");

  const lowestPriceCents = prices.length ? Math.min(...prices) : 0;

  return Number((lowestPriceCents / 100).toFixed(2));
}

// ---------------------------------------------------------------------------
// Blueprint titles
//
// Printify's product list only gives us a numeric `blueprint_id` (the
// physical product template, e.g. "which exact hoodie template"). To match
// products into categories by NAME (see src/utils/matchesCategory.js) --
// rather than only by a hand-maintained list of known IDs, which silently
// misses every new blueprint until someone notices a product is missing --
// we need that blueprint's title too, e.g. "Unisex Heavy Cotton Tee".
//
// Printify's blueprint catalog is one endpoint covering every blueprint
// that exists (not shop-specific), so we fetch it once and cache it in
// memory for the life of this serverless instance. Blueprint titles
// essentially never change, so a 24h cache is generous, not risky, and it
// avoids an extra Printify round-trip on every single request.
// ---------------------------------------------------------------------------
let blueprintTitleCache = null;
let blueprintTitleCacheAt = 0;
const BLUEPRINT_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h

export async function getBlueprintTitleMap() {
  const isFresh =
    blueprintTitleCache &&
    Date.now() - blueprintTitleCacheAt < BLUEPRINT_CACHE_TTL_MS;

  if (isFresh) return blueprintTitleCache;

  try {
    const response = await fetch(`${PRINTIFY_API_BASE}/catalog/blueprints.json`, {
      headers: printifyHeaders(),
    });

    if (!response.ok) {
      // Don't fail the whole product list over this -- category matching
      // just falls back to the hardcoded ID lists, same as it does today.
      console.error("getBlueprintTitleMap: Printify returned", response.status);
      return blueprintTitleCache || new Map();
    }

    const blueprints = await response.json();
    const map = new Map();

    for (const blueprint of blueprints || []) {
      if (blueprint?.id != null && blueprint?.title) {
        map.set(Number(blueprint.id), blueprint.title);
      }
    }

    blueprintTitleCache = map;
    blueprintTitleCacheAt = Date.now();

    return map;
  } catch (error) {
    console.error("getBlueprintTitleMap: fetch failed:", error.message);
    return blueprintTitleCache || new Map();
  }
}

// The garment colour shown in the product's FIRST photo (the one used as the
// main picture in the product feed), e.g. "Black". Printify records a
// product's colours in its `options` list (type "color"); each variant's own
// `options` are value IDs pointing into it, and each photo lists the variants
// it shows in `variant_ids`.
//
// Returns null (the feed then says "Multicolor") whenever a single colour
// cannot be named with confidence: the product has no colour option (all-over
// print clothing, mugs, phone cases), the option is not the garment colour
// (seam, thread, handle colour...), the first photo is shared by several
// colours, or anything looks unexpected. So a mistake here can only ever leave
// the specific colour out of the feed, never break it.
function mainPhotoColor(product) {
  try {
    const colorOption = (product.options || []).find(
      (option) =>
        option.type === "color" &&
        !/seam|thread|stitch|handle|trim|lining|strap|zip/i.test(option.name || "")
    );
    if (!colorOption) return null;

    const titlesById = new Map(
      (colorOption.values || []).map((value) => [value.id, value.title])
    );

    const photoVariantIds = product.images?.[0]?.variant_ids;
    if (!Array.isArray(photoVariantIds) || photoVariantIds.length === 0) {
      return null;
    }

    const colors = new Set();
    for (const variant of availableVariants(product)) {
      if (!photoVariantIds.includes(variant.id)) continue;

      for (const valueId of variant.options || []) {
        const title = titlesById.get(valueId);
        if (typeof title === "string" && title.trim()) colors.add(title.trim());
      }
    }

    return colors.size === 1 ? [...colors][0] : null;
  } catch {
    return null;
  }
}

// The variant in the product's main colour. Printify marks the variant the
// owner chose as the default (`is_default`); if that one can't be sold right
// now, the first sellable variant shown in the product's first photo (the
// photo Printify puts first is the default colour's), and failing that the
// first sellable variant. Before 14 Dec 2026 the cards simply used the first
// sellable variant, which is the first colour in Printify's list (often
// white), not the colour the owner chose.
function mainVariant(product, images = product.images || []) {
  const variants = availableVariants(product);
  const chosen = variants.find((variant) => variant.is_default === true);
  if (chosen) return chosen;

  const firstPhotoIds = images[0]?.variant_ids;
  const inFirstPhoto = Array.isArray(firstPhotoIds)
    ? variants.find((variant) => firstPhotoIds.includes(variant.id))
    : null;

  return inFirstPhoto || variants[0] || null;
}

// Printify's generated product photos ("mockups") say which camera made them
// in the address, e.g. ...jpg?camera_label=front or ?camera_label=person-1.
// Photos the shop uploaded itself have no label (returns "").
function cameraLabel(src) {
  try {
    return new URL(src).searchParams.get("camera_label") || "";
  } catch {
    return "";
  }
}

// The two photos a product card uses:
//   cardImage   Printify's plain "front" photo of the product on a white
//               background. The card shows it on a light grey field (the
//               white turns into that grey), so every product in a grid sits
//               on the same studio background.
//   backImage   Printify's plain "back" photo (the back of a hoodie, tee or
//               sweatshirt), shown when the card is hovered.
//   modelImage  a photo of a real model wearing or carrying the product
//               ("person" photos), shown on hover when there is no back photo.
// All three show the product's main colour: the one the owner chose as the
// default in Printify, which is also the colour of the product's first photo
// and the colour the product page opens on. null when the product has no such
// photo (for example products that only have photos uploaded by the shop):
// the card then uses the product's main photo, exactly as before.
function cardPhotos(product) {
  try {
    const images = (product.images || []).filter(
      (image) => typeof image?.src === "string" && image.src
    );
    const mainVariantId = mainVariant(product, images)?.id;
    const showsMainVariant = (image) =>
      Array.isArray(image.variant_ids) && image.variant_ids.includes(mainVariantId);

    // Only photos of the main colour. If Printify made no such photo (for
    // example no plain "front" photo in that colour), the card uses the
    // product's main photo instead, which is always in the main colour,
    // rather than a photo of another colour. Only when the main colour can't
    // be worked out at all is any photo with the right camera used.
    const find = (matches) =>
      mainVariantId === undefined
        ? images.find((image) => matches(cameraLabel(image.src)))
        : images.find((image) => matches(cameraLabel(image.src)) && showsMainVariant(image));

    const front = find((label) => label === "front");
    const back = find((label) => label === "back");
    const model = find((label) => label.startsWith("person"));

    return {
      cardImage: front?.src || null,
      backImage: back?.src || null,
      modelImage: model?.src || null,
    };
  } catch {
    return { cardImage: null, backImage: null, modelImage: null };
  }
}

// When the owner changes a design in Printify, Printify makes new photos but
// keeps their addresses. Vercel's image service caches each resized copy by
// its address (for weeks, and across deployments), so the website kept
// showing the OLD design (seen on 15 Dec 2026 with the Memory Graphic
// Sweatshirt). Adding the product's last-change time to each photo address
// ("&v=...") gives changed products new addresses, so fresh copies are made.
//
// Only products changed on or after IMAGE_VERSION_FROM get the extra part:
// every other product keeps exactly the address it has today, so its photos
// already in the cache are reused and nothing has to be resized again.
// Printify ignores the extra part. Photos not on Printify's mockup server
// (for example photos the shop uploaded itself) are left unchanged.
const IMAGE_VERSION_FROM = Date.parse("2026-12-15T00:00:00Z");

function imageVersion(updatedAt) {
  if (typeof updatedAt !== "string" || !updatedAt) return null;
  // Printify writes "2026-12-15 14:20:10+00:00" (a space, not a "T").
  const time = Date.parse(updatedAt.trim().replace(" ", "T"));
  if (!Number.isFinite(time) || time < IMAGE_VERSION_FROM) return null;
  return String(Math.floor(time / 1000));
}

function versionedSrc(src, version) {
  try {
    const url = new URL(src);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "images-api.printify.com" ||
      !url.pathname.startsWith("/mockup/")
    ) {
      return src;
    }
    url.searchParams.set("v", version);
    return url.toString();
  } catch {
    return src;
  }
}

function withImageVersion(product) {
  const version = imageVersion(product?.updated_at);
  if (!version || !Array.isArray(product.images)) return product;

  return {
    ...product,
    images: product.images.map((image) =>
      typeof image?.src === "string" && image.src
        ? { ...image, src: versionedSrc(image.src, version) }
        : image
    ),
  };
}

// Used for product LISTINGS (collections, homepage, search) -- these only
// ever show a title, price and thumbnail, never variant details, so we
// deliberately leave `variants` out. For 144 products, variants alone were
// making up 94% of the response (a real product measured at 5.47MB total,
// with over 41KB of that from one product's 181 variants) -- sending all of
// that on every single page load, on every visit, was the main reason pages
// were loading so slowly, especially on mobile.
export function mapProductSummary(rawProduct, blueprintTitle = "") {
  const product = withImageVersion(rawProduct);
  const priceValue = computePrice(product);
  const { cardImage, backImage, modelImage } = cardPhotos(product);

  return {
    id: product.id,
    title: product.title,
    description: product.description,
    image: product.images?.[0]?.src || null,
    cardImage,
    backImage,
    modelImage,
    images: (product.images || [])
      .filter((img) => img.src)
      .map((img) => ({ src: img.src })),
    price: `$${priceValue.toFixed(2)}`,
    priceValue,
    blueprint_id: product.blueprint_id,
    blueprintTitle,
    // false for products still carrying the supplier's default name (e.g.
    // "Tough Phone Cases") -- kept out of the sitemap and set to noindex.
    indexable: !hasGenericTitle(product.title, blueprintTitle),
    updatedAt: product.updated_at || null,
    // Used only by the product feed (api/feed.js).
    feedColor: mainPhotoColor(product),
  };
}

// The smallest version of a product, for the lists the website itself shows
// (collection pages, home page, search). A card needs only a name, price,
// one photo and the details used to sort it into a collection. Left out on
// purpose: the long description and all ~19 photos per product. Together
// those made the whole list about 700 KB; the list a visitor downloads is now
// a small fraction of that. The sitemap, product feed and page generator keep
// using the full summaries above.
export function mapProductCard(summary) {
  return {
    id: summary.id,
    slug: summary.slug,
    title: summary.title,
    image: summary.image,
    cardImage: summary.cardImage,
    backImage: summary.backImage,
    modelImage: summary.modelImage,
    price: summary.price,
    priceValue: summary.priceValue,
    blueprint_id: summary.blueprint_id,
    blueprintTitle: summary.blueprintTitle,
    indexable: summary.indexable,
  };
}

// Used for a single PRODUCT DETAIL page -- this is the only place that
// actually needs variants (to let a customer pick size/color and to know
// which variant ID to send to Printify at checkout). `cost` is stripped
// from each variant -- that's Printify's wholesale price to you, not
// something that should ever be visible in a customer's browser network tab.
//
// Only enabled/available variants are included, so a customer can never
// select -- and pay for -- a size/color Printify would reject once the
// order actually reaches them.
export function mapProductFull(rawProduct, blueprintTitle = "") {
  const product = withImageVersion(rawProduct);
  const summary = mapProductSummary(rawProduct, blueprintTitle);
  delete summary.feedColor; // feed-only, not needed by the product page
  // Card-only photos: the product page shows the full photo list instead.
  delete summary.cardImage;
  delete summary.backImage;
  delete summary.modelImage;

  const variants = availableVariants(product).map((variant) => {
    const { cost, ...rest } = variant;
    return rest;
  });

  // Printify describes the choices a shopper makes (colour, size, phone
  // model, finish...) in the product's `options` list, and each variant's own
  // `options` is a list of value IDs that point into it. The ORDER of those
  // IDs is not guaranteed, and a variant's title ("White / S" or "S / White")
  // follows whatever order the product happens to use -- so the website must
  // use this list, not the title, to know which part is the size and which is
  // the colour. Only the fields the page needs are passed on.
  const options = (product.options || []).map((option) => ({
    name: option.name,
    type: option.type,
    values: (option.values || []).map((value) => ({
      id: value.id,
      title: value.title,
    })),
  }));

  // Each product photo records which variants it shows (`variant_ids`) -- for
  // clothing, usually every size of one colour. Keeping that lets the product
  // page show the photos that match the colour a shopper picks. Photos with no
  // list belong to every variant.
  const images = (product.images || [])
    .filter((image) => image.src)
    .map((image) => ({
      src: image.src,
      variantIds: Array.isArray(image.variant_ids) ? image.variant_ids : [],
    }));

  return { ...summary, images, options, variants };
}

// ---------------------------------------------------------------------------
// Server-side cart pricing & validation
//
// Never trust a price the browser sends us. This re-fetches every product
// in the cart directly from Printify and prices the order from Printify's
// own numbers -- so editing `priceValue` in devtools, or POSTing a
// hand-crafted request straight to the checkout endpoint, can't change what
// a customer is actually charged. It also re-checks that each selected
// variant still exists and is still purchasable, so a stale/cached cart
// can't be used to buy something no longer available.
// ---------------------------------------------------------------------------
export async function priceAndValidateCart(cart) {
  const uniqueProductIds = [...new Set(cart.map((item) => item.id))];

  const entries = await Promise.all(
    uniqueProductIds.map(async (id) => {
      try {
        const response = await fetch(
          `${PRINTIFY_API_BASE}/shops/${PRINTIFY_SHOP_ID}/products/${id}.json`,
          { headers: printifyHeaders() }
        );
        if (!response.ok) return [id, null];
        return [id, await response.json()];
      } catch {
        return [id, null];
      }
    })
  );

  const productsById = new Map(entries);

  let totalCents = 0;
  const pricedCart = [];

  for (const item of cart) {
    const product = productsById.get(item.id);

    if (!product) {
      const error = new Error(
        "One of the items in your cart is no longer available."
      );
      error.status = 409;
      throw error;
    }

    const variantId = item.selectedVariant?.id;
    const variant = (product.variants || []).find((v) => v.id === variantId);

    if (!variant) {
      const error = new Error(
        "One of the selected options is no longer available. Please reselect it."
      );
      error.status = 409;
      throw error;
    }

    if (variant.is_enabled === false || variant.is_available === false) {
      const error = new Error(
        `"${product.title}" (${variant.title}) just sold out. Please remove it from your cart.`
      );
      error.status = 409;
      throw error;
    }

    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const priceCents = typeof variant.price === "number" ? variant.price : 0;

    totalCents += priceCents * quantity;

    pricedCart.push({
      id: item.id,
      variantId,
      qty: quantity,
      priceCents,
    });
  }

  if (!(totalCents > 0)) {
    const error = new Error("Your cart total looks invalid.");
    error.status = 400;
    throw error;
  }

  return { totalCents, pricedCart };
}

// ---------------------------------------------------------------------------
// Fetches every product in the shop, priced/summarized for listings, with
// blueprint titles attached. Shared by api/printify.js (the catalog
// endpoint the site itself uses) and api/sitemap.js (which needs every
// product's id/URL, not its own separate copy of this pagination logic).
// ---------------------------------------------------------------------------
export async function getAllProductSummaries() {
  const headers = printifyHeaders();

  // Get page 1 first to find out how many pages there are, then fetch the
  // rest in parallel instead of one-by-one -- on a cold serverless
  // invocation, fetching (say) 3 pages sequentially meant waiting on 3 full
  // round-trips to Printify back to back before anything could be sent back
  // to the browser. The blueprint title lookup (needed to match products
  // into categories by name -- see matchesCategory.js) runs in parallel
  // with these too, not after, since it doesn't depend on them.
  const firstPagePromise = fetch(
    `${PRINTIFY_API_BASE}/shops/${PRINTIFY_SHOP_ID}/products.json?limit=50&page=1`,
    { headers }
  );
  const blueprintTitlesPromise = getBlueprintTitleMap();

  const firstResponse = await firstPagePromise;

  if (!firstResponse.ok) {
    const errorText = await firstResponse.text();
    const error = new Error(errorText || "Failed to fetch products from Printify.");
    error.status = firstResponse.status;
    throw error;
  }

  const firstResult = await firstResponse.json();
  const lastPage = firstResult.last_page || 1;

  const remainingPages = [];
  for (let page = 2; page <= lastPage; page++) {
    remainingPages.push(
      fetch(
        `${PRINTIFY_API_BASE}/shops/${PRINTIFY_SHOP_ID}/products.json?limit=50&page=${page}`,
        { headers }
      ).then((r) => r.json())
    );
  }

  const [remainingResults, blueprintTitles] = await Promise.all([
    Promise.all(remainingPages),
    blueprintTitlesPromise,
  ]);

  const allProducts = [
    ...(firstResult.data || []),
    ...remainingResults.flatMap((result) => result.data || []),
  ];

  // Deliberately lightweight -- see mapProductSummary's comment. Product
  // detail pages fetch their own full data from /api/product instead of
  // this endpoint.
  const summaries = allProducts.map((product) =>
    mapProductSummary(
      product,
      blueprintTitles.get(Number(product.blueprint_id)) || ""
    )
  );

  // Clean, readable web address for each product (see product-slug.js).
  const slugs = assignSlugs(summaries);

  return summaries.map((summary) => ({
    ...summary,
    slug: slugs.get(String(summary.id)),
  }));
}

export { PRINTIFY_SHOP_ID };
