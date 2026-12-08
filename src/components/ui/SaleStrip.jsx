import { useMemo } from "react";
import { Link } from "react-router-dom";
import useProducts from "../../hooks/useProducts";
import { findCollectionForProduct } from "../../utils/seoShared.js";
import { christmasThemeActive } from "../../content/christmas.js";
import { saleActive, saleSummary } from "../../content/sale.js";

const collectionKeyOf = (product) => findCollectionForProduct(product)?.key;

// A slim "Christmas Sale" line above the products on the shop and gift pages,
// linking to /sale. It only shows while the Christmas look and the sale are
// both on and at least one product really is reduced; the "up to N%" is the
// biggest real saving among the sale tags (src/content/sale.js): among this
// page's products (`pageProducts`) when some of them are reduced, else across
// the whole shop.
function SaleStrip({ pageProducts = null }) {
  const { products } = useProducts();
  const { items, maxPercent } = useMemo(() => {
    const shop = saleSummary(products, collectionKeyOf);
    if (!pageProducts) return shop;
    const page = saleSummary(pageProducts, collectionKeyOf);
    return page.items.length > 0 ? page : shop;
  }, [products, pageProducts]);

  if (!christmasThemeActive() || !saleActive() || items.length === 0) return null;

  return (
    <Link to="/sale" className="sale-strip">
      <span className="sale-strip-title">Christmas Sale</span>
      <span className="sale-strip-text">
        Up to {maxPercent}% off selected styles until 26 December
      </span>
      <span className="sale-strip-cta">Shop the sale</span>
    </Link>
  );
}

export default SaleStrip;
