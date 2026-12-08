import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import useProducts from "../../hooks/useProducts";
import { findCollectionForProduct } from "../../utils/seoShared.js";
import { saleActive, saleSummary } from "../../content/sale.js";
import "../../styles/hero.css";

// Banner 1: real models (photos from the shop's Canva library) cut out of
// their backgrounds and layered from back to front. Two sizes each: phones and tablets
// get the 480px-tall copy, computers the 900px one.
import modelBlack480 from "../../assets/home/hero/model-black-480.webp";
import modelBlack900 from "../../assets/home/hero/model-black-900.webp";
import modelMan480 from "../../assets/home/hero/model-man-480.webp";
import modelMan900 from "../../assets/home/hero/model-man-900.webp";
import modelWhite480 from "../../assets/home/hero/model-white-480.webp";
import modelWhite900 from "../../assets/home/hero/model-white-900.webp";
import modelGrey480 from "../../assets/home/hero/model-grey-480.webp";
import modelGrey900 from "../../assets/home/hero/model-grey-900.webp";
// Banner 2: Christmas wallpaper (1 November to 26 December), else a T-shirt
// photo. Banner 3: hoodies and sweatshirts on a concrete wall.
import xmasStacks900 from "../../assets/home/hero/xmas-stacks-900.webp";
import xmasStacks1600 from "../../assets/home/hero/xmas-stacks-1600.webp";
import concrete560 from "../../assets/home/hero/photo-concrete-560.webp";
import concrete1000 from "../../assets/home/hero/photo-concrete-1000.webp";
import tee560 from "../../assets/home/hero/photo-tee-560.webp";
import tee1000 from "../../assets/home/hero/photo-tee-1000.webp";

// How long each banner stays before the next one fades in.
const SLIDE_MS = 5000;

const MODELS = [
  { key: "grey", small: modelGrey480, large: modelGrey900 },
  { key: "man", small: modelMan480, large: modelMan900 },
  { key: "black", small: modelBlack480, large: modelBlack900 },
  { key: "white", small: modelWhite480, large: modelWhite900 },
];

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

const collectionKeyOf = (product) => findCollectionForProduct(product)?.key;

// "Christmas Sale – up to N% off" above the first banner's heading, while the
// sale runs. N is the biggest real saving among the products' sale tags
// (src/content/sale.js), so it always matches what the cards show; until the
// products have loaded, only "Christmas Sale" is shown.
function useSaleBadge(festive) {
  const { products } = useProducts();
  return useMemo(() => {
    if (!festive || !saleActive()) return null;
    const { items, maxPercent } = saleSummary(products, collectionKeyOf);
    if (products.length > 0 && items.length === 0) return null;
    return { maxPercent };
  }, [festive, products]);
}

// The text block of a banner. The first banner's heading is the page's main
// heading (h1); the others are h2.
function Copy({ level = 2, id, title, text, children, align = "left", badge = null }) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className={`hb-copy hb-copy--${align}`}>
      {badge}
      <Heading id={id} className="hb-title">
        {title}
      </Heading>
      <p className="hb-text">{text}</p>
      <div className="hb-actions">{children}</div>
    </div>
  );
}

function ModelsBanner({ festive = false }) {
  const sale = useSaleBadge(festive);

  return (
    <>
      <div className="hb-models" aria-hidden="true">
        <span className="hb-word">
          Calm
          <br />
          Canvas
        </span>
        {MODELS.map((model) => (
          <picture key={model.key} className={`hb-model hb-model--${model.key}`}>
            <source media="(max-width: 1023px)" srcSet={model.small} />
            <img
              src={model.large}
              alt=""
              loading={model.key === "grey" ? "lazy" : "eager"}
              fetchPriority={model.key === "black" ? "high" : undefined}
              decoding="async"
            />
          </picture>
        ))}
        <span className="hb-floor" />
      </div>

      <Copy
        level={1}
        id="hero-title"
        title="Aesthetic Hoodies & Gifts Made From Original Art"
        text="Original artwork on cozy hoodies, sweatshirts, tees, mugs, tote bags and phone cases. Every piece is printed to order, just for you."
        badge={
          sale && (
            <Link to="/sale" className="hb-sale">
              Christmas Sale
              {sale.maxPercent > 0 && <span>– up to {sale.maxPercent}% off</span>}
            </Link>
          )
        }
      >
        <Link to="/collections" className="btn btn--primary">
          Shop the collection
        </Link>
        {sale ? (
          <Link to="/sale" className="btn btn--outline">
            Shop the sale
          </Link>
        ) : (
          <a href="#collections" className="btn btn--outline">
            Shop by category
          </a>
        )}
      </Copy>
    </>
  );
}

function ChristmasBanner() {
  return (
    <>
      <picture className="hb-bg" aria-hidden="true">
        <source media="(max-width: 1023px)" srcSet={xmasStacks900} />
        <img src={xmasStacks1600} alt="" loading="lazy" decoding="async" />
      </picture>
      <Copy
        align="center"
        title="Christmas gifts"
        text="Hoodies, sweatshirts, mugs and phone cases with original art, printed just for the person you're giving it to."
      >
        <Link to="/christmas-gifts" className="btn btn--primary">
          Shop Christmas gifts
        </Link>
      </Copy>
    </>
  );
}

function TeesBanner() {
  return (
    <>
      <picture className="hb-photo hb-photo--tee" aria-hidden="true">
        <source media="(max-width: 1023px)" srcSet={tee560} />
        <img src={tee1000} alt="" loading="lazy" decoding="async" />
      </picture>
      <Copy
        title="Graphic tees"
        text="Soft everyday T-shirts with original artwork, printed when you order."
      >
        <Link to="/tshirts" className="btn btn--primary">
          Shop T-shirts
        </Link>
      </Copy>
    </>
  );
}

function HoodiesBanner() {
  return (
    <>
      <picture className="hb-photo hb-photo--concrete" aria-hidden="true">
        <source media="(max-width: 1023px)" srcSet={concrete560} />
        <img src={concrete1000} alt="" loading="lazy" decoding="async" />
      </picture>
      <Copy
        title="Hoodies & sweatshirts"
        text="Original art on soft, warm fleece. Pick your colour and size; we print it just for you."
      >
        <Link to="/hoodies" className="btn btn--primary">
          Shop hoodies
        </Link>
        <Link to="/sweatshirts" className="btn btn--outline">
          Shop sweatshirts
        </Link>
      </Copy>
    </>
  );
}

// Top of the home page: three banners that take turns every 5 seconds, once
// the visitor has first scrolled, tapped, clicked or pressed a key. Until
// then the first banner stays, so the browser's measure of how fast the page
// loaded (Largest Contentful Paint, which stops at the first such action)
// is about the first banner, not a later one that appears seconds after.
//   1. real models cut out and layered from back to front
//   2. Christmas (1 November to 26 December), else graphic tees
//   3. hoodies and sweatshirts
// Visitors can move between them with the arrows, the dots or a sideways
// swipe, and stop them with the pause button. They also stop while pointed
// at or while something inside has keyboard focus, never move for visitors
// who have asked their device for less motion, and stop for good once a
// visitor uses the controls. Hidden banners cannot be reached with the
// keyboard (inert). Only the first banner's pictures load straight away.
// Keep the first banner's heading in step with the home page in
// scripts/postbuild.mjs.
function Hero({ festive = false }) {
  const banners = [
    { key: "models", label: "Models", render: () => <ModelsBanner festive={festive} /> },
    festive
      ? { key: "christmas", label: "Christmas gifts", render: () => <ChristmasBanner /> }
      : { key: "tees", label: "Graphic tees", render: () => <TeesBanner /> },
    { key: "hoodies", label: "Hoodies and sweatshirts", render: () => <HoodiesBanner /> },
  ];
  const total = banners.length;

  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [hovered, setHovered] = useState(false);
  const [restReady, setRestReady] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const touchStart = useRef(null);

  // The first scroll, tap, click or key press anywhere on the page starts the
  // turns (see above). Mouse movement alone does not count.
  useEffect(() => {
    const events = ["scroll", "wheel", "pointerdown", "touchstart", "keydown"];
    const engage = () => {
      setEngaged(true);
      events.forEach((name) => window.removeEventListener(name, engage));
    };
    events.forEach((name) =>
      window.addEventListener(name, engage, { passive: true, once: true })
    );
    return () => events.forEach((name) => window.removeEventListener(name, engage));
  }, []);

  // The other banners are put on the page once it has loaded and the browser
  // has a quiet moment, so they never compete with the first screen.
  useEffect(() => {
    let idleId;
    let timerId;
    const start = () => {
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(() => setRestReady(true), { timeout: 2500 });
      } else {
        timerId = window.setTimeout(() => setRestReady(true), 1200);
      }
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      if (idleId && "cancelIdleCallback" in window) window.cancelIdleCallback(idleId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  useEffect(() => {
    if (!playing || hovered || !restReady || !engaged || total < 2) return undefined;
    const id = window.setTimeout(() => setCurrent((index) => (index + 1) % total), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [playing, hovered, restReady, engaged, current, total]);

  const goTo = useCallback(
    (index) => {
      setRestReady(true);
      setPlaying(false);
      setCurrent((index + total) % total);
    },
    [total]
  );

  function onTouchStart(event) {
    const touch = event.touches[0];
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function onTouchEnd(event) {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      goTo(current + (dx < 0 ? 1 : -1));
    }
  }

  function togglePlaying() {
    if (playing) {
      setPlaying(false);
    } else {
      setHovered(false);
      setPlaying(true);
    }
  }

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      aria-label="Featured collections"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false);
      }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="hero-slides">
        {banners.map((banner, index) => {
          const active = index === current;
          return (
            <div
              key={banner.key}
              className={`hb hb--${banner.key}${active ? " is-active" : ""}`}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${total}: ${banner.label}`}
              aria-hidden={active ? undefined : true}
              inert={!active}
            >
              {(index === 0 || restReady) && banner.render()}
            </div>
          );
        })}
      </div>

      <div className="hero-controls">
        <button type="button" className="hero-ctrl" onClick={() => goTo(current - 1)} aria-label="Previous banner">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div className="hero-dots">
          {banners.map((banner, index) => (
            <button
              key={banner.key}
              type="button"
              className="hero-dot"
              onClick={() => goTo(index)}
              aria-label={`Show banner ${index + 1} of ${total}: ${banner.label}`}
              aria-current={index === current ? "true" : undefined}
            />
          ))}
        </div>
        <button type="button" className="hero-ctrl" onClick={() => goTo(current + 1)} aria-label="Next banner">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <button type="button" className="hero-ctrl" onClick={togglePlaying} aria-label={playing ? "Pause banners" : "Play banners"}>
          {playing ? (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
            </svg>
          )}
        </button>
      </div>
    </section>
  );
}

export default Hero;
