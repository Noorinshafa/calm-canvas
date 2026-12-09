import "../../styles/productcard.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  productPath,
  cleanProductName,
  findCollectionForProduct,
  formatPrice,
} from "../../utils/seoShared.js";
import OptimizedImage from "./OptimizedImage";
import { priceTag } from "../../content/sale.js";

// How wide a card is on screen in the shop grids (2 across on phones, 3 on
// tablets, about 290px wide next to the filter sidebar on computers).
const CARD_SIZES = "(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 300px";
// The resized copies the browser may choose from (see src/utils/imageUrl.js).
const CARD_WIDTHS = [384, 768];

// Only devices with a real mouse show the model photo on hover. Phones never
// download it.
function canHover() {
  return typeof window !== "undefined" && window.matchMedia?.("(hover: hover)").matches;
}

// Runs `callback` once the page has finished loading and the browser is idle,
// so the hover photos never compete with the photos a visitor sees first.
// Returns a function that cancels it.
function whenPageIdle(callback) {
  let idleId;
  let timerId;
  const schedule = () => {
    if (window.requestIdleCallback) idleId = window.requestIdleCallback(callback, { timeout: 2000 });
    else timerId = window.setTimeout(callback, 200);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idleId !== undefined) window.cancelIdleCallback?.(idleId);
    if (timerId !== undefined) window.clearTimeout(timerId);
  };
}

// A grid that lays its cards out differently from the shop grids (for example
// "You may also like" on a product page) passes its own `sizes` and `widths`.
// If `sizes` says the photo is smaller than it really is, the browser
// downloads a copy that is too small and the photo looks blurry.
//
// The photo sits on a light grey field. When the product has Printify's plain
// "front" photo (cardImage, on white), that photo is used and its white
// background blends into the grey, so every product sits on the same studio
// background. Otherwise the product's main photo fills the field as before.
// On computers, pointing at the card fades in the back of the product
// (backImage, e.g. the back of a hoodie), or a photo of a real model wearing
// it (modelImage) when there is no back photo. So that it appears at once,
// the hover photo is added (hidden) after the page has loaded, and the browser
// downloads it at low priority as the card comes near the screen (lazy
// loading). Pointing at a card before then starts it straight away. Phones
// and tablets without a mouse never download it. The hover photo is Printify's
// own file (about 50 KB), not a resized copy from Vercel's image service: the
// plan's monthly allowance of new resized copies is kept for the photos
// visitors see first and the main photos Google reads (src/utils/imageUrl.js).
//
// There are no type, "bestseller" or rating labels on the photo. A
// "% OFF" tag appears only for real price reductions, and low-priced
// sweatshirts say "Special Price" (src/content/sale.js).
// The whole card is one link to the product page, where the size and colour
// are chosen before adding to the cart.
function ProductCard({
  id,
  slug,
  image,
  cardImage,
  backImage,
  modelImage,
  title,
  price,
  priceValue,
  blueprintTitle,
  blueprint_id,
  priority = false,
  sizes = CARD_SIZES,
  widths = CARD_WIDTHS,
}) {
  const [wantModel, setWantModel] = useState(false);
  const [modelReady, setModelReady] = useState(false);

  const href = productPath({ id, slug });
  const name = cleanProductName(title);
  const collection = findCollectionForProduct({ blueprintTitle, blueprint_id, title });
  const tag = priceTag(slug, priceValue, collection?.key, { id });
  const studio = Boolean(cardImage);
  const photo = cardImage || image;
  // The back photo is on white like the front one, so it is shown whole and
  // blended into the grey field; a model photo fills the field.
  const hoverImage = backImage || modelImage;
  const hoverIsBack = Boolean(backImage);

  useEffect(() => {
    if (!hoverImage || !canHover()) return undefined;
    return whenPageIdle(() => setWantModel(true));
  }, [hoverImage]);

  function loadModel() {
    if (hoverImage && !wantModel && canHover()) setWantModel(true);
  }

  return (
    <article className="pcard">
      <Link
        to={href}
        className="pcard-link"
        onPointerEnter={loadModel}
        onFocus={loadModel}
      >
        <span
          className={[
            "pcard-media",
            studio ? "pcard-media--studio" : "",
            modelReady ? "has-model" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {photo && (
            <OptimizedImage
              className="pcard-img"
              src={photo}
              alt={name}
              widths={widths}
              sizes={sizes}
              priority={priority}
              width="600"
              height="600"
            />
          )}
          {wantModel && (
            <img
              className={`pcard-img pcard-img--model${hoverIsBack ? " pcard-img--back" : ""}`}
              src={hoverImage}
              alt=""
              width="600"
              height="600"
              loading="lazy"
              decoding="async"
              fetchPriority="low"
              onLoad={() => setModelReady(true)}
            />
          )}
          {tag && <span className={`sale-tag sale-tag--${tag.type}`}>{tag.label}</span>}
        </span>
        <span className="pcard-body">
          <h3 className="pcard-name">{name}</h3>
          <span className="pcard-price">
            <span className={tag?.type === "sale" ? "price-now price-now--sale" : "price-now"}>
              {price}
            </span>
            {tag?.wasPrice && (
              <s className="price-was">
                <span className="sr-only">Was </span>
                {formatPrice(tag.wasPrice)}
              </s>
            )}
          </span>
        </span>
      </Link>
    </article>
  );
}

export default ProductCard;
