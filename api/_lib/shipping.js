// Asks Printify what shipping costs for a given cart and destination country.
//
// This is the single source of truth for shipping prices. It is used twice:
//   1. api/shipping-quote.js  -> shows the options to the customer, and
//   2. api/create-checkout-session.js -> works the price out AGAIN on the
//      server before taking payment, so the amount charged can never be
//      changed from the browser.
//
// Printify's calculator: POST /v1/shops/{shop_id}/orders/shipping.json
// Request:  { line_items: [{ product_id, variant_id, quantity }], address_to }
// Response: whole numbers in cents, for example
//           { standard: 475, priority: 900, ... } -- a method is missing or
//           not a number when Printify can't offer it for this cart.
//
// FREE US SHIPPING (owner's offer, 4 Dec 2026, FREE_SHIPPING in
// src/config/shipping.js): for US addresses the customer pays no shipping on
// T-shirts. Every other collection is listed in FREE_SHIPPING.excludeCollections
// (mugs, sweatshirts, hoodies, tote bags, phone cases) and pays its usual
// shipping. If the cart mixes T-shirts with those items, the customer pays only
// what Printify charges to ship those items on their own (never more than
// Printify's rate for the whole order). Printify still bills the shop its
// normal shipping for the whole order; each option keeps that amount as
// `printifyCents` (used only to check the order afterwards). Whether an item is
// left out is decided here from Printify's own product data (its blueprint),
// never from anything the browser sends.
import { countryCodeFor } from "../../src/config/countries.js";
import { FREE_SHIPPING, SHIPPING_METHODS } from "../../src/config/shipping.js";
import { COLLECTIONS } from "../../src/config/site.js";
import { isInCategory } from "../../src/utils/matchesCategory.js";
import {
  getBlueprintTitleMap,
  printifyHeaders,
  PRINTIFY_SHOP_ID,
} from "./printify-shared.js";

const PRINTIFY_API_BASE = "https://api.printify.com/v1";

function httpError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  if (details !== undefined) error.details = details;
  return error;
}

// Short-lived memory cache (per server instance) so a customer changing
// quantity or flicking between countries doesn't call Printify every time.
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX = 300;
const cache = new Map();

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.options;
}

function cacheSet(key, options) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), options });
}

// lines: [{ id, variantId, quantity }]
// Returns { countryCode, options: [{ key, methodId, label, cents,
// printifyCents, freeShipping }] }: `cents` is what the customer pays,
// `printifyCents` what Printify charges the shop, and `freeShipping` is
// "all", "partial" (only the left-out items are charged) or "none".
export async function quoteShipping({ lines, country }) {
  const countryCode = countryCodeFor(country);

  if (!countryCode) {
    throw httpError(
      400,
      "Please choose a country from the list so we can work out shipping."
    );
  }

  const lineItems = (lines || []).map((line) => ({
    product_id: String(line.id),
    variant_id: Number(line.variantId),
    quantity: Math.max(1, Math.floor(Number(line.quantity) || 1)),
  }));

  if (
    lineItems.length === 0 ||
    lineItems.some((item) => !item.product_id || !Number.isInteger(item.variant_id))
  ) {
    throw httpError(400, "Your cart is missing an item option. Please re-add it.");
  }

  const cacheKey = JSON.stringify([countryCode, lineItems]);
  const cached = cacheGet(cacheKey);
  if (cached) return { countryCode, options: cached };

  const offersFreeShipping = countryCode === FREE_SHIPPING.countryCode;

  // What Printify charges to ship the whole order and, for the US, which
  // items are left out of it (asked at the same time, to keep it quick).
  const [fullRates, excluded] = await Promise.all([
    printifyRates(lineItems, countryCode),
    offersFreeShipping ? excludedFromFreeShipping(lineItems) : null,
  ]);

  // What the customer pays: the same, unless the free US shipping applies.
  let customerRates = fullRates;
  let freeShipping = "none";

  if (offersFreeShipping) {
    const paidLines = lineItems.filter((_, index) => excluded[index]);

    if (paidLines.length === 0) {
      customerRates = Object.fromEntries(
        SHIPPING_METHODS.map((method) => [
          method.key,
          Number.isInteger(fullRates?.[method.key]) ? 0 : undefined,
        ])
      );
      freeShipping = "all";
    } else if (paidLines.length < lineItems.length) {
      const paidRates = await printifyRates(paidLines, countryCode);
      // Never more than Printify charges for the whole order: Printify
      // charges less for each extra item, so the charged items on their own
      // can cost more than the full mixed order.
      customerRates = Object.fromEntries(
        SHIPPING_METHODS.map((method) => {
          const paid = paidRates?.[method.key];
          const full = fullRates?.[method.key];
          return [
            method.key,
            Number.isInteger(paid) && Number.isInteger(full) ? Math.min(paid, full) : paid,
          ];
        })
      );
      freeShipping = "partial";
    }
  }

  const options = SHIPPING_METHODS.map((method) => ({
    key: method.key,
    methodId: method.methodId,
    label: method.label,
    cents: customerRates?.[method.key],
    printifyCents: fullRates?.[method.key],
    freeShipping,
  })).filter(
    (option) =>
      Number.isInteger(option.cents) &&
      option.cents >= 0 &&
      Number.isInteger(option.printifyCents) &&
      option.printifyCents >= 0
  );

  if (options.length === 0) {
    console.error(
      "quoteShipping: no usable rates in",
      JSON.stringify({ fullRates, customerRates })
    );
    throw httpError(
      422,
      "Sorry, we can't ship these items to that country right now. Please choose another country or contact us."
    );
  }

  cacheSet(cacheKey, options);
  return { countryCode, options };
}

// Printify's shipping rates in cents for these line items and country, e.g.
// { standard: 475, priority: 900 }. Throws a customer-friendly error when
// Printify can't be reached or can't ship there.
async function printifyRates(lineItems, countryCode) {
  let response;
  let result;

  try {
    response = await fetch(
      `${PRINTIFY_API_BASE}/shops/${PRINTIFY_SHOP_ID}/orders/shipping.json`,
      {
        method: "POST",
        headers: { ...printifyHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          line_items: lineItems,
          // Only the country decides the price. The rest is filler that
          // matches what order creation already sends (see
          // create-printify-order.js); no customer data is sent for a quote.
          address_to: {
            first_name: "Calm",
            last_name: "Canvas",
            email: "orders@shopcalmcanvas.com",
            phone: "0000000000",
            country: countryCode,
            region: "Quote",
            city: "Quote",
            address1: "Quote",
            zip: "00000",
          },
        }),
      }
    );
    result = await response.json().catch(() => null);
  } catch (error) {
    console.error("quoteShipping: could not reach Printify:", error.message);
    throw httpError(
      502,
      "We couldn't work out shipping just now. Please try again in a moment."
    );
  }

  if (!response.ok) {
    console.error(
      "quoteShipping: Printify said",
      response.status,
      JSON.stringify(result)
    );

    if (response.status >= 500 || response.status === 429 || response.status === 401 || response.status === 403) {
      throw httpError(
        502,
        "We couldn't work out shipping just now. Please try again in a moment."
      );
    }

    throw httpError(
      422,
      "Sorry, we can't ship these items to that country right now. Please choose another country or contact us."
    );
  }

  return result;
}

// Which line items do NOT get free shipping (mugs, sweatshirts): [true, ...] in the
// same order as lineItems. Each product's blueprint is read from Printify
// once and remembered, since a product's blueprint never changes.
const PRODUCT_KIND_TTL_MS = 24 * 60 * 60 * 1000;
const productKindCache = new Map();

const EXCLUDED_COLLECTIONS = COLLECTIONS.filter((collection) =>
  FREE_SHIPPING.excludeCollections.includes(collection.key)
);
const KNOWN_BLUEPRINTS = new Set(
  COLLECTIONS.flatMap((collection) => collection.match.ids || []).map(Number)
);

async function isExcludedProduct(productId) {
  const hit = productKindCache.get(productId);
  if (hit && Date.now() - hit.at < PRODUCT_KIND_TTL_MS) return hit.excluded;

  let product = null;
  try {
    const response = await fetch(
      `${PRINTIFY_API_BASE}/shops/${PRINTIFY_SHOP_ID}/products/${productId}.json`,
      { headers: printifyHeaders() }
    );
    if (response.ok) product = await response.json();
    else console.error("isExcludedProduct: Printify said", response.status, productId);
  } catch (error) {
    console.error("isExcludedProduct: could not reach Printify:", error.message);
  }

  if (!product) {
    throw httpError(
      502,
      "We couldn't work out shipping just now. Please try again in a moment."
    );
  }

  const blueprintId = Number(product.blueprint_id);

  // Blueprints already listed in a collection are matched by number alone.
  // Only a blueprint the shop has never used before needs its title.
  const blueprintTitle = KNOWN_BLUEPRINTS.has(blueprintId)
    ? ""
    : (await getBlueprintTitleMap()).get(blueprintId) || "";

  const excluded = EXCLUDED_COLLECTIONS.some((collection) =>
    isInCategory(
      { blueprint_id: blueprintId, blueprintTitle },
      collection.match.keywords,
      collection.match.ids,
      collection.match.exclude
    )
  );

  productKindCache.set(productId, { at: Date.now(), excluded });
  return excluded;
}

async function excludedFromFreeShipping(lineItems) {
  const ids = [...new Set(lineItems.map((item) => item.product_id))];
  const results = await Promise.all(ids.map((id) => isExcludedProduct(id)));
  const byId = new Map(ids.map((id, index) => [id, results[index]]));
  return lineItems.map((item) => byId.get(item.product_id));
}
