// `cache: "no-store"` here was telling the browser to ignore its own HTTP
// cache and always hit the network -- even though the server sends a
// Cache-Control header meant to let the browser reuse this for 5 minutes.
// That meant every single page navigation re-downloaded the full product
// list from scratch. Using the browser's normal caching now lets repeat
// page views (e.g. going from the homepage to a collection, or back) reuse
// what's already been downloaded instead of re-fetching every time.
export async function getProducts() {
  const response = await fetch("/api/printify");

  if (!response.ok) {
    const errorText = await response.text();

    throw new Error(errorText || "Failed to fetch products");
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("Printify API returned an invalid product list");
  }

  return data;
}

// A small list of every product, written to a plain file when the site is
// built (see scripts/postbuild.mjs). It comes straight from the CDN, so it
// arrives in a fraction of a second, unlike getProducts() above, which asks
// the server to fetch from Printify (up to about 10 seconds when nothing is
// cached). It can be a little out of date (it is only as new as the last
// deploy), so it is checked against the live list (see isSnapshotCurrent).
// Returns { products, text } (text: the file exactly as downloaded, used for
// that check), or null if the file is missing or unusable (for example while
// developing on your own computer).
export async function getCatalogSnapshot() {
  try {
    const response = await fetch("/catalog.json");

    if (!response.ok) return null;

    const text = await response.text();
    const data = JSON.parse(text);

    return Array.isArray(data) && data.length > 0 ? { products: data, text } : null;
  } catch {
    return null;
  }
}

// True when the live list is exactly the snapshot the visitor already has.
// Asks the server for a short fingerprint of the live list (api/printify.js,
// ?version=1) instead of downloading the whole list again, and compares it
// with the same fingerprint (SHA-256) of the snapshot's text. Resolves to
// false whenever it cannot tell (old browser, network error), so the caller
// then simply downloads the full live list as before.
export async function isSnapshotCurrent(snapshotText) {
  try {
    if (!globalThis.crypto?.subtle || typeof TextEncoder === "undefined") return false;

    const response = await fetch("/api/printify?version=1");

    if (!response.ok) return false;

    const { version } = await response.json();

    if (typeof version !== "string" || !version) return false;

    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(snapshotText)
    );
    const local = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0")
    ).join("");

    return local === version;
  } catch {
    return false;
  }
}

// Fetches just ONE product's full details (including variants, needed for
// size/color selection) instead of downloading the entire catalog to find
// it -- see api/product.js for why this exists.
export async function getProduct(id) {
  const response = await fetch(`/api/product?id=${encodeURIComponent(id)}`);

  if (!response.ok) {
    const errorText = await response.text();

    // The status travels with the error so the product page can tell a
    // product that genuinely doesn't exist (404) from a temporary hiccup.
    const error = new Error(errorText || "Failed to fetch product");
    error.status = response.status;

    throw error;
  }

  return response.json();
}
