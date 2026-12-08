import { useMemo } from "react";
import { Link } from "react-router-dom";
import useProducts from "../../hooks/useProducts";
import useSEO from "../../hooks/useSEO";
import ShopPage from "../common/ShopPage";
import { findCollectionForProduct } from "../../utils/seoShared.js";
import { saleActive, saleSummary } from "../../content/sale.js";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Christmas Sale", path: "/sale" },
];

const collectionKeyOf = (product) => findCollectionForProduct(product)?.key;

// /sale: only the products that really are reduced right now (the same rules
// as the "% OFF" tags in src/content/sale.js), in one section per category.
// It is a short-lived page, so it is kept out of search results (noindex)
// and is not in the sitemap; after the sale ends it says so and points to
// the shop.
function SalePage() {
  const { products, loading, error } = useProducts();
  const { items, maxPercent } = useMemo(
    () => saleSummary(products, collectionKeyOf),
    [products]
  );

  useSEO({
    title: "Christmas Sale",
    description:
      "ShopCalmCanvas Christmas sale: hoodies, sweatshirts, T-shirts, bags and phone cases with original art, reduced until 26 December.",
    path: "/sale",
    noindex: true,
  });

  const active = saleActive();
  const subtitle = active
    ? maxPercent > 0
      ? `Up to ${maxPercent}% off original-art hoodies, sweatshirts and gifts, until 26 December.`
      : "Original-art hoodies, sweatshirts and gifts, reduced until 26 December."
    : "Our Christmas sale has ended. Thank you for shopping with us.";

  return (
    <ShopPage
      crumbs={CRUMBS}
      title="Christmas Sale"
      subtitle={subtitle}
      products={active ? items : []}
      showSaleStrip={false}
      loading={loading}
      error={error}
      emptyNote={
        <>
          There are no sale items right now. Browse{" "}
          <Link to="/collections">all products</Link> or our{" "}
          <Link to="/christmas-gifts">Christmas gifts</Link>.
        </>
      }
    />
  );
}

export default SalePage;
