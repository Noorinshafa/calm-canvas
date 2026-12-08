import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";

import Navbar from "./components/layout/Navbar";
import ScrollToTop from "./components/common/ScrollToTop";
import CookieBanner from "./components/common/CookieBanner";
import useSEO from "./hooks/useSEO";
import { trackPageView } from "./utils/analytics";

import Hero from "./components/sections/Hero";
import HomeTrust from "./components/sections/HomeTrust";
import HomeCollections from "./components/sections/HomeCollections";
import HomePicks, { HomeAlsoLike } from "./components/sections/HomePicks";
import HomeStory from "./components/sections/HomeStory";
import HomeChristmas from "./components/sections/HomeChristmas";
import HomeCommunity from "./components/sections/HomeCommunity";
import { christmasThemeActive } from "./content/christmas.js";
import Footer from "./components/sections/Footer";

// Every one of these used to be imported eagerly, which meant a first-time
// visitor to the homepage downloaded the JS for checkout, every collection
// page, and the product-detail page before clicking anything. Lazy-loading
// everything except the homepage means the initial bundle only contains
// what the homepage actually needs; each route's code is fetched only when
// someone navigates there.
const ProductDetails = lazy(() => import("./components/pages/ProductDetails"));
const Checkout = lazy(() => import("./components/pages/Checkout"));
const Cart = lazy(() => import("./components/pages/Cart"));
const About = lazy(() => import("./components/pages/About"));
const Contact = lazy(() => import("./components/pages/Contact"));
const OrderSuccess = lazy(() => import("./components/pages/OrderSuccess"));
const Terms = lazy(() => import("./components/pages/Terms"));
const Privacy = lazy(() => import("./components/pages/Privacy"));
const ShippingReturns = lazy(() => import("./components/pages/ShippingReturns"));
const NotFound = lazy(() => import("./components/pages/NotFound"));
const BlogIndex = lazy(() => import("./components/pages/BlogIndex"));
const BlogPost = lazy(() => import("./components/pages/BlogPost"));
const ChristmasGiftsPage = lazy(() => import("./components/pages/ChristmasGiftsPage"));
const SalePage = lazy(() => import("./components/pages/SalePage"));
const ThemeView = lazy(() => import("./components/common/ThemeView"));

const CollectionPage = lazy(() => import("./components/common/CollectionPage"));

const Tshirts = lazy(() => import("./components/pages/collections/Tshirts"));
const Hoodies = lazy(() => import("./components/pages/collections/Hoodies"));
const Sweatshirts = lazy(() => import("./components/pages/collections/Sweatshirts"));
const Totebags = lazy(() => import("./components/pages/collections/Totebags"));
const PhoneCases = lazy(() => import("./components/pages/collections/PhoneCases"));
const Mugs = lazy(() => import("./components/pages/collections/Mugs"));

import "./styles/global.css";
import "./styles/navbar.css";
import "./styles/hero.css";
import "./App.css";
import "./styles/home.css";
import "./styles/christmas-home.css";
import "./styles/festive.css";

function Home() {
  // No overrides -- resets title/description/canonical/OG back to the site
  // defaults (matching index.html) whenever someone navigates back to "/"
  // after visiting a product or category page.
  useSEO({ path: "/" });

  // From 1 November to 26 December the home page shows the Christmas banner
  // and Christmas picks in place of the brand banner, and the top bar (in
  // Navbar) shows the Christmas message. Outside those dates it is the normal
  // home page.
  const festive = christmasThemeActive();

  return (
    <div className={festive ? "home home--xmas" : "home"}>
      <Hero festive={festive} />
      <HomeTrust />
      <HomeCollections />
      <HomePicks festive={festive} />
      {festive ? <HomeChristmas /> : <HomeStory />}
      <HomeAlsoLike festive={festive} />
      <HomeCommunity />
    </div>
  );
}

// A small spinner shown for the brief moment a page's code is still being
// fetched. Each page then shows its own grey placeholders while products load.
function RouteFallback() {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      <span className="route-spinner" aria-hidden="true" />
      <span className="sr-only">Loading page</span>
    </div>
  );
}

// Sends one analytics page view per navigation (single-page app: the browser
// never reloads, so the analytics script can't see page changes by itself).
// Does nothing unless analytics is switched on -- see src/utils/analytics.js.
function PageViewTracker() {
  const { pathname } = useLocation();

  useEffect(() => {
    trackPageView(pathname, document.title);
  }, [pathname]);

  return null;
}

function App() {
  return (
    <div className="app">

      {/* First stop for keyboard users: jumps past the menu straight to the
          page content. Invisible until it receives keyboard focus. */}
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {/* Accept/decline notice, shown only to visitors in Europe (including
          the UK) until they choose. Placed early so keyboard users reach it
          without tabbing through the whole page. */}
      <CookieBanner />

      <ScrollToTop />

      <PageViewTracker />

      <Navbar />

      <Suspense fallback={<RouteFallback />}>

      <main id="main-content" tabIndex={-1}>

      <Routes>

        {/* ================= HOME ================= */}

        <Route
          path="/"
          element={<Home />}
        />


        {/* ================= COLLECTIONS ================= */}

        <Route
          path="/collections"
          element={<CollectionPage />}
        />

        <Route
          path="/tshirts"
          element={<Tshirts />}
        />

        <Route
          path="/hoodies"
          element={<Hoodies />}
        />

        <Route
          path="/sweatshirts"
          element={<Sweatshirts />}
        />

        <Route
          path="/totebags"
          element={<Totebags />}
        />

        <Route
          path="/phonecases"
          element={<PhoneCases />}
        />

        <Route
          path="/mugs"
          element={<Mugs />}
        />


        {/* ================= CHRISTMAS ================= */}

        <Route
          path="/christmas-gifts"
          element={<ChristmasGiftsPage />}
        />


        {/* ================= THEME GIFT PAGES ================= */}
        {/* Text and product matching live in src/content/themes.js */}

        <Route
          path="/cat-lover-gifts"
          element={<ThemeView themeKey="cat-lovers" />}
        />

        <Route
          path="/dog-lover-gifts"
          element={<ThemeView themeKey="dog-lovers" />}
        />

        <Route
          path="/floral-gifts"
          element={<ThemeView themeKey="floral" />}
        />

        <Route
          path="/halloween"
          element={<ThemeView themeKey="halloween" />}
        />

        <Route
          path="/thanksgiving-gifts"
          element={<ThemeView themeKey="thanksgiving" />}
        />

        <Route
          path="/gifts"
          element={<ThemeView themeKey="gifts" />}
        />

        {/* Christmas sale: real reductions only (src/content/sale.js) */}
        <Route
          path="/sale"
          element={<SalePage />}
        />


        {/* ================= PRODUCT ================= */}

        <Route
          path="/products/:slug"
          element={<ProductDetails />}
        />

        {/* Older links (shared before readable addresses existed) */}
        <Route
          path="/product/:id"
          element={<ProductDetails />}
        />


        {/* ================= BLOG ================= */}

        <Route
          path="/blog"
          element={<BlogIndex />}
        />

        <Route
          path="/blog/:slug"
          element={<BlogPost />}
        />


        {/* ================= CART ================= */}

        <Route
          path="/cart"
          element={<Cart />}
        />


        {/* ================= COMPANY ================= */}

        <Route
          path="/about"
          element={<About />}
        />

        <Route
          path="/contact"
          element={<Contact />}
        />


        {/* ================= LEGAL ================= */}

        <Route
          path="/terms"
          element={<Terms />}
        />

        <Route
          path="/privacy-policy"
          element={<Privacy />}
        />

        <Route
          path="/shipping-returns"
          element={<ShippingReturns />}
        />


        {/* ================= CHECKOUT ================= */}

        <Route
          path="/checkout"
          element={<Checkout />}
        />

        <Route
          path="/order-success"
          element={<OrderSuccess />}
        />


        {/* ================= FALLBACK ================= */}

        <Route
          path="*"
          element={<NotFound />}
        />

      </Routes>

      </main>

      {/* One footer for every page, so the shipping, returns, terms,
          privacy and contact links are always one tap away. It sits inside
          the Suspense boundary on purpose: while a page's code is loading
          only the spinner shows, and the footer appears together with the
          page instead of jumping down when the page arrives. */}
      <Footer />

      </Suspense>

    </div>
  );
}

export default App;
