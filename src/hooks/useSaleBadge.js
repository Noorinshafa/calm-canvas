import { useMemo } from "react";
import useProducts from "./useProducts";
import { findCollectionForProduct } from "../utils/seoShared.js";
import { saleActive, saleSummary } from "../content/sale.js";

const collectionKeyOf = (product) => findCollectionForProduct(product)?.key;

// The Christmas offer badge on the home page banners ("… – up to N% off"),
// while the sale runs. N is the biggest real saving among the products' sale
// tags (src/content/sale.js), so it always matches what the cards show; until
// the products have loaded, maxPercent is 0 and only the words are shown.
// Returns null when the badge should not appear.
export default function useSaleBadge(active = true) {
  const { products } = useProducts();
  return useMemo(() => {
    if (!active || !saleActive()) return null;
    const { items, maxPercent } = saleSummary(products, collectionKeyOf);
    if (products.length > 0 && items.length === 0) return null;
    return { maxPercent };
  }, [active, products]);
}
