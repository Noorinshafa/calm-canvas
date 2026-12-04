import { createSafepayClient, extractValue } from "./_lib/safepay-node-core.js";
import { createPrintifyOrder } from "./_lib/create-printify-order.js";
import { openOrderState } from "./_lib/order-cookie.js";
import { sendAlert } from "./_lib/notify.js";

export default async function handler(req, res) {
  const tracker = req.query.tracker;

  if (!tracker) {
    return res.status(400).json({ error: "Missing tracker." });
  }

  const safepay = createSafepayClient();

  if (!safepay) {
    return res
      .status(503)
      .json({ error: "Card payments aren't connected yet." });
  }

  try {
    // Never trust the redirect alone -- ask Safepay directly whether this
    // specific payment actually succeeded before we create anything. This
    // replaces the old SDK's signature check, which doesn't exist in this
    // newer SDK; asking Safepay for the tracker's real status directly is
    // just as safe (a customer can't fake this response).
    let statusResponse;
    try {
      statusResponse = await safepay.reporter.payments.fetch(tracker);
    } catch (error) {
      console.error(
        "confirm-order: reporter.payments.fetch failed:",
        error.message,
        error.status ? `(status ${error.status})` : ""
      );
      return res.status(402).json({ error: "Payment could not be verified." });
    }

    const state = extractValue(statusResponse, [
      "data.state",
      "state",
      "data.tracker.state",
    ]);

    if (state !== "TRACKER_ENDED") {
      console.error(
        "confirm-order: payment not completed for tracker",
        tracker,
        "-- state:",
        state,
        "raw:",
        JSON.stringify(statusResponse)
      );
      return res.status(402).json({ error: "Payment could not be verified." });
    }

    // Order details live in the cookie set by create-checkout-session.js --
    // not in the web address -- so a customer can't tamper with the price or
    // items by editing the address bar.
    const cookieHeader = req.headers.cookie || "";
    const cookieMatch = cookieHeader
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("cc_order="));

    if (!cookieMatch) {
      return res.status(400).json({
        error:
          "We couldn't find your order details. Please try checking out again.",
      });
    }

    // The cookie is signed by create-checkout-session.js. Anything that was
    // changed, unsigned, or damaged is refused here, so the cart and address
    // we create the order from are exactly the ones we priced and charged.
    // (If a real customer ever lands here, the Safepay webhook still creates
    // their order from the details Safepay holds, and we can confirm manually.)
    const savedOrder = openOrderState(cookieMatch.slice("cc_order=".length));

    if (!savedOrder) {
      console.error(
        "confirm-order: order cookie failed verification for tracker",
        tracker
      );
      return res.status(400).json({
        error:
          "We couldn't verify your order details. If you were charged, please contact us and we'll confirm your order.",
      });
    }

    // Make sure this cookie actually belongs to THIS payment, not a leftover
    // from a different checkout attempt in the same browser.
    if (savedOrder.tracker !== tracker) {
      return res.status(400).json({
        error:
          "Your order details don't match this payment. Please try checking out again.",
      });
    }

    const { cart, shipping } = savedOrder;

    const orderCart = (cart || []).map((item) => ({
      id: item.id,
      selectedVariant: { id: item.variantId },
      quantity: item.qty,
    }));

    try {
      const order = await createPrintifyOrder({
        cart: orderCart,
        shipping,
        externalId: `calmcanvas-card-${tracker}`,
        shippingMethod: savedOrder.shippingMethodId,
      });

      // Safety net: Printify's own shipping charge for this order should equal
      // the shipping Printify quoted at checkout (printifyShippingCents; the
      // customer may have paid less because of the free US shipping, see
      // api/_lib/shipping.js). Orders started before that field existed
      // only have shippingCents. If they ever differ, we want to know about
      // it (this only logs; the order is already paid and made).
      const quotedShippingCents = Number.isInteger(savedOrder.printifyShippingCents)
        ? savedOrder.printifyShippingCents
        : savedOrder.shippingCents;

      if (
        Number.isInteger(quotedShippingCents) &&
        Number.isInteger(order?.total_shipping) &&
        order.total_shipping !== quotedShippingCents
      ) {
        console.error(
          `confirm-order: shipping mismatch for tracker ${tracker} -- Printify quoted ${quotedShippingCents}, now charges ${order.total_shipping}, customer paid ${savedOrder.shippingCents} (cents)`
        );
      }

      // Only clear the cookie once the order has actually been created --
      // the customer already paid, so if Printify's call fails for any
      // reason we want to be able to retry with the same saved details
      // (e.g. by refreshing this page) instead of losing them forever.
      res.setHeader(
        "Set-Cookie",
        "cc_order=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax"
      );

      return res.status(200).json({ success: true, order });
    } catch (orderError) {
      // If this success page is loaded twice for the same payment (e.g. a
      // refresh), Printify will reject the second attempt because we reuse
      // the same external_id -- treat that as already-handled, not a
      // failure, so the customer doesn't see an error for something that
      // already worked.
      const message = (orderError.message || "").toLowerCase();
      const details = JSON.stringify(orderError.details || "").toLowerCase();

      if (
        (message.includes("external_id") &&
          (message.includes("already") ||
            message.includes("exist") ||
            message.includes("duplicate"))) ||
        (details.includes("external_id") &&
          (details.includes("already") ||
            details.includes("exist") ||
            details.includes("duplicate")))
      ) {
        res.setHeader(
          "Set-Cookie",
          "cc_order=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax"
        );
        return res.status(200).json({ success: true, alreadyProcessed: true });
      }

      console.error(
        "confirm-order: createPrintifyOrder failed for tracker",
        tracker,
        "-- status:",
        orderError.status,
        "message:",
        orderError.message,
        "details:",
        JSON.stringify(orderError.details)
      );

      // Tell the owner straight away: the customer has paid but no Printify
      // order exists yet. sendAlert never throws and gives up after 4 seconds,
      // so it cannot change what happens next.
      await sendAlert({
        title: "URGENT: paid order not sent to Printify",
        message: `A customer paid, but Printify refused the order.\nReason: ${orderError.message}\nSafepay tracker: ${tracker}\nCheck the payment in Safepay, then fix the order in Printify or refund the customer.`,
        priority: 5,
        tags: ["rotating_light"],
      });

      // Leave the cookie in place -- the payment succeeded, so a page
      // refresh (or the customer contacting support and us re-hitting this
      // endpoint) can retry order creation without asking them to pay again.
      throw orderError;
    }
  } catch (error) {
    return res.status(error.status || 500).json({
      error: error.message,
      details: error.details,
    });
  }
}
