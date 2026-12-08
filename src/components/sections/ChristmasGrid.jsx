import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  productPath,
  cleanProductName,
  findCollectionForProduct,
  formatPrice,
} from "../../utils/seoShared.js";
import OptimizedImage from "../ui/OptimizedImage";
import { COLLECTIONS } from "../../config/site.js";
import { CHRISTMAS_FILTERS, matchesFilter } from "../../content/christmas.js";
import { priceTag } from "../../content/sale.js";

// One green/red gift card, with its real sale tag (src/content/sale.js) when
// it has one.
function GiftCard({ pick, product }) {
  const name = cleanProductName(product.title);
  const tag = priceTag(product.slug, product.priceValue, findCollectionForProduct(product)?.key, {
    id: product.id,
  });

  return (
    <li className="xmas-card">
      <Link to={productPath(product)} className="xmas-card-link">
        {/* Printify's plain "front" photo on the light grey studio
            background when the product has one (see ProductCard). */}
        <span className={product.cardImage ? "xmas-ph xmas-ph--studio" : "xmas-ph"}>
          <OptimizedImage
            src={product.cardImage || product.image}
            alt={pick.alt || name}
            widths={[384, 768]}
            sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw"
            width="560"
            height="560"
          />
          <span className="xmas-badge">{pick.badge}</span>
          {tag && <span className={`sale-tag sale-tag--${tag.type}`}>{tag.label}</span>}
        </span>

        <span className="xmas-tx">
          <h3>{name}</h3>
          <span className="xmas-for">{pick.line}</span>
          <span className="xmas-price">
            <b>
              from {product.price}
              {tag?.wasPrice && (
                <s className="price-was">
                  <span className="sr-only">Was </span>
                  {formatPrice(tag.wasPrice)}
                </s>
              )}
            </b>
            <span>View gift</span>
          </span>
        </span>
      </Link>
    </li>
  );
}

// The filter buttons and the green/red gift cards, shared by the home page
// section and the /christmas-gifts page. `picks` comes from resolvePicks().
// `grouped` (the /christmas-gifts page): with "All" chosen, the gifts are
// shown in one section per category (Hoodies, Mugs, ...) instead of one
// mixed grid.
function ChristmasGrid({ picks, label = "Christmas gifts", grouped = false }) {
  const [filter, setFilter] = useState("all");

  // Only offer a filter button when it would show at least one gift.
  const filters = useMemo(
    () =>
      CHRISTMAS_FILTERS.filter(
        (item) => item.key === "all" || picks.some((entry) => matchesFilter(entry, item.key))
      ),
    [picks]
  );

  const visible = useMemo(
    () => picks.filter((entry) => matchesFilter(entry, filter)),
    [picks, filter]
  );

  // One section per category, in the shop's usual order; only with "All".
  const sections = useMemo(() => {
    if (!grouped || filter !== "all") return null;
    const list = COLLECTIONS.map((collection) => ({
      key: collection.key,
      title: collection.nav,
      entries: visible.filter(
        (entry) => findCollectionForProduct(entry.product)?.key === collection.key
      ),
    }));
    const other = visible.filter((entry) => !findCollectionForProduct(entry.product));
    if (other.length) list.push({ key: "more", title: "More gifts", entries: other });
    const filled = list.filter((section) => section.entries.length > 0);
    return filled.length > 1 ? filled : null;
  }, [grouped, filter, visible]);

  return (
    <>
      <div className="xmas-chips" role="group" aria-label={`Filter ${label.toLowerCase()}`}>
        {filters.map((item) => (
          <button
            key={item.key}
            type="button"
            className="xmas-chip"
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {sections ? (
        sections.map((section) => (
          <section
            key={section.key}
            className="xmas-section"
            aria-labelledby={`xmas-sec-${section.key}`}
          >
            <h2 id={`xmas-sec-${section.key}`} className="xmas-section-title">
              {section.title}
            </h2>
            <ul className="xmas-grid">
              {section.entries.map((entry) => (
                <GiftCard key={entry.product.id} {...entry} />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <ul className="xmas-grid">
          {visible.map((entry) => (
            <GiftCard key={entry.product.id} {...entry} />
          ))}
        </ul>
      )}
    </>
  );
}

export default ChristmasGrid;
