import { useState } from "react";
import { Link } from "react-router-dom";

// The lower part of the product page's right-hand column:
//   PRODUCT DESCRIPTION  the story of the design (from the product description)
//   + Size guide         Printify's own size table (src/content/sizeGuides.js)
//   + Product details & composition   the maker's fabric, feature and care
//                        lines (from the product description)
//   + Deliveries & returns            the shop's real policy, in short
// Each "+" section is a native <details>: it opens with a click, a tap or the
// keyboard, needs no script, and its text stays in the page for search
// engines. A section with nothing to show is left out.

const CM_PER_INCH = 2.54;

// "15.00" -> "38.1", "15.00 - 15.98" -> "38.1 - 40.6".
function toCentimetres(value) {
  return value.replace(/\d+(\.\d+)?/g, (number) =>
    (Number(number) * CM_PER_INCH).toFixed(1)
  );
}

// Clothing tables have letter sizes (S, M, L...); mugs and bags have one
// column per product size, so their table is about dimensions.
function isClothing(sizes) {
  return sizes.some((size) => /^(\d?X{0,3}[SML]|XXL|\dXL)$/i.test(size));
}

function SizeTable({ guide }) {
  const [unit, setUnit] = useState("in");
  const show = (value) => (unit === "in" ? value : toCentimetres(value));

  return (
    <div className="size-guide">
      <div className="size-guide-units" role="group" aria-label="Units">
        {[
          ["in", "Inches"],
          ["cm", "Centimetres"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="size-guide-unit"
            aria-pressed={unit === key}
            onClick={() => setUnit(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="size-guide-scroll">
        <table className="size-guide-table">
          <caption className="sr-only">
            Product measurements in {unit === "in" ? "inches" : "centimetres"}
          </caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Measurement</span>
              </th>
              {guide.sizes.map((size) => (
                <th key={size} scope="col">
                  {size}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {guide.rows.map(([label, ...values]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {values.map((value, index) => (
                  <td key={guide.sizes[index]}>{show(value)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="size-guide-note">
        All measurements refer to the product itself, in{" "}
        {unit === "in" ? "inches" : "centimetres"}.
        {isClothing(guide.sizes) &&
          " To choose a size, measure a piece you already own that fits you well and compare."}
      </p>
    </div>
  );
}

// One "+" section. Also used on its own by the product page for "Shipping
// cost", which sits right under the Add to Cart button.
export function Section({ title, children }) {
  return (
    <details className="pd-acc">
      <summary className="pd-acc-summary">
        <span className="pd-acc-icon" aria-hidden="true" />
        {title}
      </summary>
      <div className="pd-acc-body">{children}</div>
    </details>
  );
}

function ProductAccordions({ storyHtml, details, sizeGuide }) {
  return (
    <div className="pd-more">
      {storyHtml && (
        <section className="pd-description" aria-labelledby="pd-description-title">
          <h2 id="pd-description-title" className="pd-more-title">
            Product description
          </h2>
          <div
            className="product-description"
            dangerouslySetInnerHTML={{ __html: storyHtml }}
          />
        </section>
      )}

      <div className="pd-acc-list">
        {sizeGuide && (
          <Section title={isClothing(sizeGuide.sizes) ? "Size guide" : "Dimensions"}>
            <SizeTable guide={sizeGuide} />
          </Section>
        )}

        {details.length > 0 && (
          <Section title="Product details & composition">
            {details.map((group) => (
              <div className="pd-detail-group" key={group.key}>
                {group.label && <h3>{group.label}</h3>}
                <ul>
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </Section>
        )}

        <Section title="Deliveries & returns">
          <ul>
            <li>
              Made to order: each item is printed after you order it, so please
              allow around 2–7 business days to print and prepare, plus delivery.
            </li>
            <li>
              We ship to the US, UK, Canada and Europe. Shipping to the US is free
              on T-shirts, tote bags and phone cases; for other items and countries the shipping price
              is shown before you pay.
            </li>
            <li>
              Damaged, defective or incorrect items are replaced with a free
              reprint or fully refunded when you contact us within 14 days of
              delivery.
            </li>
            <li>
              Because every item is custom printed, we can't accept returns for the
              wrong size or a change of mind, so please check your choice (size,
              colour or phone model) before you order.
            </li>
          </ul>
          <p>
            Read the full{" "}
            <Link to="/shipping-returns">Shipping, Returns &amp; Refunds</Link>{" "}
            policy.
          </p>
        </Section>
      </div>
    </div>
  );
}

export default ProductAccordions;
