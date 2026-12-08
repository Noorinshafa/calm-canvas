import { useMemo } from "react";
import { Link } from "react-router-dom";
import useProducts from "../../hooks/useProducts";
import ProductCard from "../ui/ProductCard";
import { ProductGridSkeleton } from "../ui/Skeletons";
import { COLLECTIONS } from "../../config/site.js";
import { productInCollection } from "../../utils/seoShared.js";
import { CHRISTMAS_PICKS } from "../../content/christmas.js";

const COUNT = 8;
const CHRISTMAS_HOME_SLUGS = new Set(
  CHRISTMAS_PICKS.filter((pick) => pick.home).map((pick) => pick.slug)
);

// How wide a card is in the home page grids: 2 across on phones, 3 on
// tablets, 4 across the 1380px page on computers.
const HOME_CARD_SIZES = "(max-width: 640px) 46vw, (max-width: 1100px) 30vw, 330px";

// A mix of real products from every collection: the first hoodie, the first
// tee, the first sweatshirt and so on, then the second of each, until there
// are eight. No "bestseller", rating or sale labels: the shop has no sales or
// review data to back them.
export function pickMix(products, { skipSlugs = new Set(), count = COUNT } = {}) {
  const pools = COLLECTIONS.map((collection) =>
    products.filter(
      (product) =>
        product.image &&
        product.indexable !== false &&
        !skipSlugs.has(product.slug) &&
        productInCollection(product, collection)
    )
  );
  const chosen = [];
  const seen = new Set();
  for (let round = 0; chosen.length < count; round += 1) {
    let added = false;
    for (const pool of pools) {
      const product = pool[round];
      if (!product || seen.has(product.id)) continue;
      seen.add(product.id);
      chosen.push(product);
      added = true;
      if (chosen.length === count) break;
    }
    if (!added) break;
  }
  return chosen;
}

// "Studio picks": hoodies and sweatshirts with the strongest photos, chosen
// by the owner's request (8 Dec 2026) so the home page looks its best. Listed
// by Printify product id, so renaming a product in Printify keeps it here. A
// product that is removed or hidden is skipped, and the row is topped up with
// other hoodies and sweatshirts.
const STUDIO_PICK_IDS = [
  "6ade1642a8de28ce9200f1d0", // Red and Green Snowflake Christmas Hoodie
  "6af9c72559c1284d9f0228f2", // Women's Floral LOVE Graphic Sweatshirt
  "6a88c2c5f4cb4a55f8060887", // Watercolor Floral Pattern Hoodie
  "6a8a0dd23ca68b402a0fd6e0", // Watercolor Purple and Pink Butterflies Sweatshirt
  "6b03363ed0494fc130011b37", // Floral Love Graphic Hoodie
  "6adf8247c392daed6500d74f", // Christmas Penguin and Tree Sweatshirt
  "6a88d58e08274c014000eb5c", // Yellow Watercolor Sunflower Pattern Hoodie
  "6ab695c564a7a404040564d3", // Mona Lisa Portrait Sweatshirt
];
const STUDIO_COLLECTIONS = COLLECTIONS.filter((collection) =>
  ["hoodies", "sweatshirts"].includes(collection.key)
);

function studioPicks(products, { skipSlugs = new Set(), count = COUNT } = {}) {
  const usable = (product) =>
    product &&
    product.image &&
    product.indexable !== false &&
    !skipSlugs.has(product.slug);
  const byId = new Map(products.map((product) => [product.id, product]));
  const chosen = STUDIO_PICK_IDS.map((id) => byId.get(id)).filter(usable).slice(0, count);

  if (chosen.length < count) {
    const taken = new Set([...skipSlugs, ...chosen.map((product) => product.slug)]);
    const extra = products.filter(
      (product) =>
        usable(product) &&
        !taken.has(product.slug) &&
        STUDIO_COLLECTIONS.some((collection) => productInCollection(product, collection))
    );
    chosen.push(...extra.slice(0, count - chosen.length));
  }

  return chosen;
}

// One product card on the home page: the same card as the shop pages
// (src/components/ui/ProductCard.jsx), sized for the home page grid.
export function HomeProductCard({ product }) {
  return <ProductCard {...product} sizes={HOME_CARD_SIZES} />;
}

function HomePicks({ festive = false }) {
  const { products, loading, error } = useProducts();
  const picks = useMemo(
    () => studioPicks(products, { skipSlugs: festive ? CHRISTMAS_HOME_SLUGS : new Set() }),
    [products, festive]
  );

  if (!loading && (error || picks.length < 4)) return null;

  return (
    <section className="home-section home-picks" aria-labelledby="picks-title">
      <div className="home-head">
        <div>
          <h2 id="picks-title" className="home-title">Studio picks</h2>
          <p className="home-sub">Our favourite designs right now</p>
        </div>
        <Link to="/collections" className="home-head-link">
          Shop all
        </Link>
      </div>

      {loading ? (
        <ProductGridSkeleton count={COUNT} className="home-picks-grid" />
      ) : (
        <ul className="home-picks-grid">
          {picks.map((product) => (
            <li key={product.id}>
              <HomeProductCard product={product} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default HomePicks;

// "You may also like": eight more real products, one from each collection in
// turn, skipping everything already shown higher up the home page (Studio
// picks and, while the Christmas look is on, the Christmas picks).
export function HomeAlsoLike({ festive = false }) {
  const { products, loading, error } = useProducts();
  const picks = useMemo(() => {
    const shown = new Set(festive ? CHRISTMAS_HOME_SLUGS : []);
    studioPicks(products, { skipSlugs: new Set(shown) }).forEach((product) => shown.add(product.slug));
    return pickMix(products, { skipSlugs: shown });
  }, [products, festive]);

  if (!loading && (error || picks.length < 4)) return null;

  return (
    <section className="home-section home-picks home-also" aria-labelledby="also-title">
      <div className="home-head">
        <div>
          <h2 id="also-title" className="home-title">You may also like</h2>
          <p className="home-sub">More original designs from the shop</p>
        </div>
      </div>

      {loading ? (
        <ProductGridSkeleton count={COUNT} className="home-picks-grid" />
      ) : (
        <ul className="home-picks-grid">
          {picks.map((product) => (
            <li key={product.id}>
              <HomeProductCard product={product} />
            </li>
          ))}
        </ul>
      )}

      <div className="home-more">
        <Link to="/collections" className="btn btn--outline">
          Browse all products
        </Link>
      </div>
    </section>
  );
}
