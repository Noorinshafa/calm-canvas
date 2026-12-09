import { useState } from "react";
import { useCart } from "../../context/CartContext";
import useSEO from "../../hooks/useSEO";
import OptimizedImage from "../ui/OptimizedImage";
import { trackBeginCheckout } from "../../utils/analytics";
import { COUNTRIES, countryCodeFor } from "../../config/countries.js";
import { addressFieldsFor, checkRegionAndPostal } from "../../config/addressFormats.js";
import useShippingQuote from "../../hooks/useShippingQuote";
import { getSavedCountry } from "../../utils/shippingCountry";
import "../../styles/checkout.css";
import "../../styles/shipping.css";

// "ZIP code" -> "ZIP Code", "county" + optional -> "County (Optional)", to
// match the other field names on this form.
function fieldName(label, required) {
  const name = label.replace(/\b\w/g, (letter) => letter.toUpperCase());
  return required ? name : `${name} (Optional)`;
}

function Checkout() {
  useSEO({ title: "Checkout", path: "/checkout", noindex: true });

  const { cart } = useCart();

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    country: getSavedCountry(),
    city: "",
    state: "",
    postalCode: "",
    address: "",
    address2: "",
    agree: false,
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");

  const total = cart.reduce(
    (sum, item) => sum + (item.priceValue || 0) * item.quantity,
    0
  );

  // Shipping: the price for these exact items and this country comes from
  // Printify (via /api/shipping-quote) and is checked again on the server
  // before any payment is taken.
  const [shippingChoice, setShippingChoice] = useState("standard");

  const quote = useShippingQuote(
    cart.map((item) => ({
      id: item.id,
      variantId: item.selectedVariant?.id,
      quantity: item.quantity,
    })),
    formData.country
  );

  const chosenShipping =
    quote.status === "ready"
      ? quote.options.find((option) => option.key === shippingChoice) ||
        quote.options[0] ||
        null
      : null;

  const shippingCost = chosenShipping ? chosenShipping.cents / 100 : null;
  const orderTotal = total + (shippingCost || 0);

  // What the address asks for in the chosen country: a State (US), Province
  // (Canada, Italy, Spain) or County (Ireland), and what the postal code is
  // called ("ZIP code", "Postcode", "Eircode"...). See
  // src/config/addressFormats.js; the server checks the same rules.
  const countryCode = countryCodeFor(formData.country);
  const addressFields = addressFieldsFor(countryCode);
  const regionField = addressFields.region;
  const postalField = addressFields.postal;

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
      // A state from one country is never valid in another.
      ...(name === "country" ? { state: "" } : {}),
    });
  }

  function validateForm() {
    let newErrors = {};

    if (!formData.firstName.trim())
      newErrors.firstName = "First name is required.";

    if (!formData.lastName.trim())
      newErrors.lastName = "Last name is required.";

    if (!formData.phone.trim())
      newErrors.phone = "Phone number is required.";

    if (!formData.email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = "Enter a valid email address.";
    }

    if (!COUNTRIES.some((item) => item.name === formData.country))
      newErrors.country = "Please choose your country.";

    if (!formData.city.trim())
      newErrors.city = "City is required.";

    let address = null;
    if (countryCode) {
      address = checkRegionAndPostal(countryCode, formData.state, formData.postalCode);
      if (address.errors.region) newErrors.state = address.errors.region;
      if (address.errors.postalCode) newErrors.postalCode = address.errors.postalCode;
    }

    if (!formData.address.trim())
      newErrors.address = "Street address is required.";

    if (!chosenShipping) {
      newErrors.shipping =
        quote.status === "loading"
          ? "We're still working out shipping. One moment, then try again."
          : quote.error || "Choose your country to see delivery options.";
    }

    if (!formData.agree)
      newErrors.agree = "Please accept the Terms & Conditions.";

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) return null;

    // The tidied state and postal code (e.g. "sw1a1aa" -> "SW1A 1AA").
    return {
      ...formData,
      state: address ? address.region : "",
      postalCode: address ? address.postalCode : formData.postalCode.trim(),
    };
  }

  async function placeOrder(e) {
    e.preventDefault();

    const shipping = validateForm();
    if (!shipping) return;

    setFormData(shipping);

    setOrderError("");
    setSubmitting(true);

    trackBeginCheckout(
      cart.map((item) => ({
        id: item.id,
        name: item.title,
        price: item.priceValue,
        quantity: item.quantity,
        variant: item.selectedVariant?.title,
      })),
      total
    );

    try {
      const response = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cart,
          shipping,
          shippingOption: chosenShipping.key,
          expectedShippingCents: chosenShipping.cents,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        // Printify changed a shipping rate while the customer was filling in
        // the form: show the new price and let them confirm it.
        if (result.code === "SHIPPING_CHANGED") quote.refresh();

        throw new Error(
          result.error || "Could not start the payment. Please try again."
        );
      }

      // Send the customer to Safepay's secure hosted payment page.
      // The cart is cleared only after payment is confirmed
      // (see OrderSuccess.jsx), so nothing is lost if they cancel.
      window.location.assign(result.url);
    } catch (error) {
      setOrderError(error.message);
      setSubmitting(false);
    }
  }

  return (
    <section className="checkout-page">
      <div className="checkout-title">
        <span>✦ CHECKOUT</span>
        <h1>Complete Your Order</h1>
      </div>

      <div className="checkout-container">
        <form className="checkout-left" onSubmit={placeOrder} noValidate>
          <h2>Shipping Information</h2>

          <div className="input-row">
            <div>
              <label htmlFor="firstName" className="sr-only">
                First Name
              </label>
              <input
                id="firstName"
                name="firstName"
                placeholder="First Name"
                value={formData.firstName}
                onChange={handleChange}
                autoComplete="given-name"
                required
                aria-invalid={!!errors.firstName}
                aria-describedby="firstName-error"
              />
              <small id="firstName-error">{errors.firstName}</small>
            </div>

            <div>
              <label htmlFor="lastName" className="sr-only">
                Last Name
              </label>
              <input
                id="lastName"
                name="lastName"
                placeholder="Last Name"
                value={formData.lastName}
                onChange={handleChange}
                autoComplete="family-name"
                required
                aria-invalid={!!errors.lastName}
                aria-describedby="lastName-error"
              />
              <small id="lastName-error">{errors.lastName}</small>
            </div>
          </div>

          <label htmlFor="phone" className="sr-only">
            Phone Number
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            placeholder="Phone Number"
            value={formData.phone}
            onChange={handleChange}
            autoComplete="tel"
            required
            aria-invalid={!!errors.phone}
            aria-describedby="phone-error"
          />
          <small id="phone-error">{errors.phone}</small>

          <label htmlFor="email" className="sr-only">
            Email Address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            placeholder="Email Address"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
            required
            aria-invalid={!!errors.email}
            aria-describedby="email-error"
          />
          <small id="email-error">{errors.email}</small>

          <div className="input-row">
            <div>
              <label htmlFor="country" className="sr-only">
                Country
              </label>
              <select
                id="country"
                name="country"
                value={formData.country}
                onChange={handleChange}
                autoComplete="country-name"
                required
                aria-invalid={!!errors.country}
                aria-describedby="country-error"
              >
                <option value="" disabled>
                  Select your country
                </option>
                {COUNTRIES.map((country) => (
                  <option key={country.code} value={country.name}>
                    {country.name}
                  </option>
                ))}
              </select>
              <small id="country-error">{errors.country}</small>
            </div>

            <div>
              <label htmlFor="city" className="sr-only">
                City
              </label>
              <input
                id="city"
                name="city"
                placeholder="City"
                value={formData.city}
                onChange={handleChange}
                autoComplete="address-level2"
                required
                aria-invalid={!!errors.city}
                aria-describedby="city-error"
              />
            </div>
          </div>
          <small id="city-error">{errors.city}</small>

          <div className={regionField ? "input-row" : undefined}>
            {regionField && (
              <div>
                <label htmlFor="state" className="sr-only">
                  {fieldName(regionField.label, regionField.required)}
                </label>
                <select
                  id="state"
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  autoComplete="address-level1"
                  required={regionField.required}
                  aria-invalid={!!errors.state}
                  aria-describedby="state-error"
                >
                  <option value="" disabled={regionField.required}>
                    {fieldName(regionField.label, regionField.required)}
                  </option>
                  {regionField.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.name}
                    </option>
                  ))}
                </select>
                <small id="state-error">{errors.state}</small>
              </div>
            )}

            <div>
              <label htmlFor="postalCode" className="sr-only">
                {fieldName(postalField.label, postalField.required)}
              </label>
              <input
                id="postalCode"
                name="postalCode"
                placeholder={fieldName(postalField.label, postalField.required)}
                value={formData.postalCode}
                onChange={handleChange}
                autoComplete="postal-code"
                autoCapitalize="characters"
                required={postalField.required}
                aria-invalid={!!errors.postalCode}
                aria-describedby="postalCode-error"
              />
              <small id="postalCode-error">{errors.postalCode}</small>
            </div>
          </div>

          {/* Two address lines, as on Shopify and most shop checkouts: the
              street and house number, then an optional apartment, suite or
              floor. Both go to Printify as the parcel's address lines. */}
          <label htmlFor="address" className="sr-only">
            Street Address
          </label>
          <input
            id="address"
            name="address"
            placeholder="Street Address"
            value={formData.address}
            onChange={handleChange}
            autoComplete="address-line1"
            required
            aria-invalid={!!errors.address}
            aria-describedby="address-error"
          />
          <small id="address-error">{errors.address}</small>

          <label htmlFor="address2" className="sr-only">
            Apartment, Suite, etc. (Optional)
          </label>
          <input
            id="address2"
            name="address2"
            placeholder="Apartment, Suite, etc. (Optional)"
            value={formData.address2}
            onChange={handleChange}
            autoComplete="address-line2"
          />

          <h2>Delivery</h2>

          <div
            className="shipping-options"
            role="radiogroup"
            aria-label="Delivery options"
            aria-live="polite"
          >
            {!formData.country && (
              <p className="shipping-hint">
                Choose your country above to see delivery prices.
              </p>
            )}

            {formData.country && quote.status === "loading" && (
              <p className="shipping-hint">Calculating shipping…</p>
            )}

            {formData.country && quote.status === "error" && (
              <div>
                <p className="shipping-problem" role="alert">
                  {quote.error}
                </p>
                <button
                  type="button"
                  className="shipping-retry"
                  onClick={quote.refresh}
                >
                  Try again
                </button>
              </div>
            )}

            {quote.status === "ready" &&
              quote.options.map((option) => (
                <label
                  key={option.key}
                  className={`shipping-option ${
                    chosenShipping?.key === option.key ? "selected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="shippingOption"
                    value={option.key}
                    checked={chosenShipping?.key === option.key}
                    onChange={() => setShippingChoice(option.key)}
                  />
                  <span className="shipping-option-text">
                    <strong>{option.label}</strong>
                    <span className="ship-eta">{option.estimate}</span>
                    {option.note && <span className="ship-free">{option.note}</span>}
                  </span>
                  <span className="shipping-option-price">{option.price}</span>
                </label>
              ))}
          </div>
          <small id="shipping-error">{errors.shipping}</small>

          <h2>Payment</h2>

          <div className="payment-card active">
            💳 Pay securely by card
            <span>You'll enter your card details on the next screen</span>
          </div>

          <label className="agree-box">
            <input
              type="checkbox"
              name="agree"
              checked={formData.agree}
              onChange={handleChange}
              required
              aria-invalid={!!errors.agree}
              aria-describedby="agree-error"
            />
            I agree to the Terms & Conditions
          </label>
          <small id="agree-error">{errors.agree}</small>

          {orderError && (
            <p
              role="alert"
              style={{
                color: "#c0392b",
                marginTop: "0.75rem",
                fontWeight: 500,
              }}
            >
              {orderError}
            </p>
          )}

          <button
            type="submit"
            className="place-order-btn"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? "Taking you to payment..." : "Continue to Payment"}
          </button>
        </form>

        <div className="checkout-right">
          <h2>Order Summary</h2>

          {cart.map((item) => (
            <div
              className="summary-item"
              key={`${item.id}-${item.selectedVariant?.id ?? ""}`}
            >
              <OptimizedImage src={item.image} alt={item.title} widths={[256]} />
              <div>
                <h4>{item.title}</h4>
                <p>{item.price}</p>
                <p>Qty: {item.quantity}</p>
              </div>
            </div>
          ))}

          <hr />

          <div className="summary-line">
            <span>Subtotal</span>
            <span>${total.toFixed(2)}</span>
          </div>

          <div className="summary-line">
            <span>
              Shipping
              {chosenShipping ? ` (${chosenShipping.label})` : ""}
            </span>
            <span>
              {shippingCost === null
                ? "Choose your country"
                : shippingCost === 0
                  ? "Free"
                  : `$${shippingCost.toFixed(2)}`}
            </span>
          </div>

          <h3>
            <span>Total</span>
            <span>${orderTotal.toFixed(2)}</span>
          </h3>
        </div>
      </div>
    </section>
  );
}

export default Checkout;
