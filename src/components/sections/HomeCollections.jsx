import { Link } from "react-router-dom";
import OptimizedImage from "../ui/OptimizedImage";
import useHomePhoto from "../../hooks/useHomePhoto";
import { GIFTS_TILE } from "../../content/homeImages.js";

// Photos from the shop's Canva library (the same set as the home banners),
// cropped to 3:4. Two sizes each; the browser picks one from `sizes` below.
import hoodies640 from "../../assets/home/tiles/tile-hoodies-640.webp";
import hoodies1200 from "../../assets/home/tiles/tile-hoodies-1200.webp";
import sweatshirts640 from "../../assets/home/tiles/tile-sweatshirts-640.webp";
import sweatshirts1200 from "../../assets/home/tiles/tile-sweatshirts-1200.webp";
import tshirts640 from "../../assets/home/tiles/tile-tshirts-640.webp";
import tshirts1200 from "../../assets/home/tiles/tile-tshirts-1200.webp";

// How wide a tile is on screen (must match .home-mosaic in home.css): two
// across on phones, three across from 768px, inside the 1380px page width.
const TILE_SIZES = "(max-width: 767px) 46vw, (max-width: 1500px) 31vw, 460px";

const PHOTO_TILES = [
  {
    key: "hoodies",
    label: "Hoodies",
    path: "/hoodies",
    small: hoodies640,
    large: hoodies1200,
  },
  {
    key: "sweatshirts",
    label: "Sweatshirts",
    path: "/sweatshirts",
    small: sweatshirts640,
    large: sweatshirts1200,
  },
  {
    key: "tshirts",
    label: "T-Shirts",
    path: "/tshirts",
    small: tshirts640,
    large: tshirts1200,
  },
];

// The name and "Shop now" over the bottom of a tile. The photo itself is
// decorative: the name already says where the link goes.
function TileText({ label }) {
  return (
    <span className="home-mosaic-text">
      <span className="home-mosaic-name">{label}</span>
      <span className="home-mosaic-cta" aria-hidden="true">
        Shop now
      </span>
    </span>
  );
}

function PhotoTile({ tile }) {
  return (
    <li className={`home-mosaic-item home-mosaic-item--${tile.key}`}>
      <Link to={tile.path} className="home-mosaic-tile">
        <img
          className="home-mosaic-img"
          src={tile.large}
          srcSet={`${tile.small} 640w, ${tile.large} 1200w`}
          sizes={TILE_SIZES}
          width="1200"
          height="1600"
          alt=""
          loading="lazy"
          decoding="async"
        />
        <TileText label={tile.label} />
      </Link>
    </li>
  );
}

// Gifts: a real shop product's own lifestyle photo (a mug), so it is swapped
// for another mug if that product is ever removed (useHomePhoto).
function GiftsTile() {
  const photo = useHomePhoto(GIFTS_TILE, GIFTS_TILE.collection);

  return (
    <li className="home-mosaic-item home-mosaic-item--gifts">
      <Link to={GIFTS_TILE.path} className="home-mosaic-tile">
        <OptimizedImage
          className="home-mosaic-img"
          src={photo.src}
          alt=""
          widths={[384, 768, 1024]}
          sizes={TILE_SIZES}
          width="1024"
          height="1024"
        />
        <TileText label={GIFTS_TILE.label} />
      </Link>
    </li>
  );
}

// "Shop by category": four photo tiles. On computers and tablets, a tall
// Hoodies tile on the left, Sweatshirts and T-Shirts stacked in the middle
// and a tall Gifts tile (mugs, phone cases and tote bags, /gifts) on the
// right; on phones, two by two. Each whole tile is a link.
function HomeCollections() {
  return (
    <section id="collections" className="home-section home-categories" aria-labelledby="collections-title">
      <div className="home-head">
        <h2 id="collections-title" className="home-title">Shop by category</h2>
        <Link to="/collections" className="home-head-link">
          View all products
        </Link>
      </div>

      <ul className="home-mosaic">
        {PHOTO_TILES.map((tile) => (
          <PhotoTile key={tile.key} tile={tile} />
        ))}
        <GiftsTile />
      </ul>
    </section>
  );
}

export default HomeCollections;
