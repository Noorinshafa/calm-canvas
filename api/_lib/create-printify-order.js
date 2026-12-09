// Printify requires a 2-letter ISO country code in address_to.country. The
// checkout page now sends the country NAME chosen from a worldwide dropdown;
// countryCodeFor() (src/config/countries.js) turns it into that code. If the
// value isn't recognised it is passed through unchanged, exactly as before.
import { countryCodeFor } from "../../src/config/countries.js";

// shippingMethod is Printify's number for the delivery speed the customer paid
// for (1 = standard, 2 = priority; see src/config/shipping.js). Orders saved
// before shipping options existed have none and use standard, as before.
export async function createPrintifyOrder({
  cart,
  shipping,
  externalId,
  shippingMethod = 1,
}) {
  const line_items = cart.map((item) => ({
    product_id: item.id,
    variant_id: item.selectedVariant?.id,
    quantity: item.quantity || 1,
  }));

  const missingVariant = line_items.find((li) => !li.variant_id);

  if (missingVariant) {
    const error = new Error(
      "One of the items in this order is missing a selected size/color option."
    );
    error.status = 400;
    throw error;
  }

  const payload = {
    external_id:
      externalId || `calmcanvas-${Math.random().toString(36).slice(2)}`,
    line_items,
    shipping_method: Number.isInteger(shippingMethod) ? shippingMethod : 1,
    send_shipping_notification: false,
    address_to: {
      first_name: shipping.firstName,
      last_name: shipping.lastName,
      email: shipping.email,
      phone: shipping.phone,
      country: countryCodeFor(shipping.country) || shipping.country,
      // The state/province chosen at checkout (e.g. "NY"). Countries without
      // one, and orders started before the field existed, send the city as
      // before.
      region: shipping.state || shipping.city,
      city: shipping.city,
      address1: shipping.address,
      // Apartment, suite, etc. Orders started before that field existed
      // carried the old "Order Notes" box here instead, so they still do.
      address2:
        shipping.address2 !== undefined ? shipping.address2 : shipping.notes || "",
      zip: shipping.postalCode || "00000",
    },
  };

  const response = await fetch(
    "https://api.printify.com/v1/shops/23619549/orders.json",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PRINTIFY_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    const message =
      (result && (result.message || result.error)) ||
      "Printify could not accept this order.";
    const error = new Error(message);
    error.details = result;
    error.status = response.status;
    throw error;
  }

  return result;
}
