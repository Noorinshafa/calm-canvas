// Delivery options a customer can choose, shared by the website (checkout and
// product pages) and the server (api/_lib/shipping.js). Plain JavaScript with
// no imports on purpose.
//
// The PRICE of each option is never written here. It always comes from
// Printify's own shipping calculator for the exact items and country in the
// cart (POST /v1/shops/{shop}/orders/shipping.json), so it can't go out of
// date. Only the names, Printify's method numbers and the delivery estimates
// live here.
//
// `methodId` is the `shipping_method` number Printify expects when the order
// is created (1 = standard).
//
// Only Standard is offered. Priority (methodId 2) was removed on 30 November
// 2026 at the owner's request because its rates were too high; to bring it
// back, add { key: "priority", methodId: 2, label: "Priority" } here and its
// delivery estimate below. The server only accepts options listed here, so a
// checkout can never be created with a method that is not offered.
//
// Printify also has Economy (US only) and Printify Express (a few T-shirts,
// US only). They are left out on purpose: Printify submits those through
// different order settings, and they save or cost very little.
export const SHIPPING_METHODS = [
  { key: "standard", methodId: 1, label: "Standard" },
];

export const PRINT_TIME_TEXT = "2–7 business days";

// Free shipping offer (owner's decision, 4 December 2026; sweatshirts left
// out on 8 December; hoodies, bags and phone cases on 9 December 2026): US
// addresses pay no shipping on T-shirts. Everything else pays normal
// shipping; in a US cart that mixes T-shirts with other items, the customer
// pays only the shipping for the other items (never more than Printify
// charges for the whole order). Applied
// on the server in api/_lib/shipping.js (the price the customer pays and the
// price shown come from there); the wording on the site uses
// FREE_SHIPPING_TEXT. To end the offer, set countryCode to "" (and update
// the wording that uses it).
export const FREE_SHIPPING = {
  countryCode: "US",
  excludeCollections: ["mugs", "sweatshirts", "hoodies", "totebags", "phonecases"],
};

export const FREE_SHIPPING_TEXT =
  "Free US shipping on T-shirts";

// Delivery estimates from Printify's Help Center ("What are Printify's
// shipping options?"). They count from when the order leaves production and
// depend on the supplier and carrier, so they are shown as estimates.
export function deliveryEstimate(key, countryCode) {
  const domestic = countryCode === "US";

  return domestic
    ? "About 2–5 business days after printing"
    : "About 10–30 business days after printing";
}

// Limits so one request can't be used to hammer Printify's calculator.
export const MAX_CART_LINES = 30;
export const MAX_LINE_QUANTITY = 100;
