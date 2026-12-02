// ProductCard component
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, MapPin, ArrowRight } from "lucide-react";
import {
  formatCurrency,
  getSelectedCurrency,
  subscribeCurrencyChange,
} from "../utility/currency.js";
import {
  addToWishlist,
  getWishlistItems,
  removeFromWishlist,
  subscribeMarketplaceStore,
} from "../utility/marketplaceStore.js";

function ProductCard({ product }) {
  const navigate = useNavigate();
  const condition = product.condition || "Good";
  const [currency, setCurrency] = useState(() => getSelectedCurrency());
  const [isInWishlist, setIsInWishlist] = useState(() => {
    const wishlist = getWishlistItems();
    return wishlist.some((item) => String(item.id) === String(product?.id));
  });

  useEffect(() => subscribeCurrencyChange(setCurrency), []);

  // Setup component side effects
  useEffect(() => {
    const handleStoreUpdate = () => {
      const wishlist = getWishlistItems();
      setIsInWishlist(wishlist.some((item) => String(item.id) === String(product?.id)));
    };
    return subscribeMarketplaceStore(handleStoreUpdate);
  }, [product?.id]);

  const handleWishlistToggle = (e) => {
    e.stopPropagation();
    if (isInWishlist) {
      removeFromWishlist(product?.id);
    } else {
      addToWishlist(product);
    }
  };

  // Render component UI
  return (
    <div className="product-card group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[var(--shadow-card-hover)] cursor-pointer">
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        <img
          src={product.image || product.images?.[0]?.url}
          alt={product.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-700 shadow-sm backdrop-blur">
          {condition}
        </span>

        <button
          onClick={handleWishlistToggle}
          className="absolute top-3 right-3 z-10 rounded-full bg-white/90 p-2 shadow-sm backdrop-blur transition hover:scale-110 hover:bg-white"
          title={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
          aria-label={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart
            size={17}
            className={`transition-colors duration-200 ${
              isInWishlist ? "fill-rose-500 text-rose-500" : "text-slate-500 hover:text-rose-500"
            }`}
          />
        </button>

        <div className="product-card__overlay absolute inset-x-3 bottom-3 rounded-xl bg-white/95 p-3 shadow-lg opacity-0 translate-y-3 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0">
          <p className="product-card__description text-[0.8rem] leading-5 text-slate-600 line-clamp-2">
            {product.description}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="product-card__title text-[0.98rem] font-semibold leading-snug tracking-[-0.01em] text-slate-900 line-clamp-2">
          {product.title}
        </h3>
        <p className="mt-2 text-[1.3rem] font-bold tracking-[-0.02em] text-slate-900">
          {formatCurrency(product.price, currency)}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2 text-[0.8rem] text-slate-500">
          <span className="product-card__location flex min-w-0 items-center gap-1 truncate">
            {product.location && <MapPin size={13} className="shrink-0" />}
            <span className="truncate">{product.location}</span>
          </span>
          {product.time && <span className="product-card__time shrink-0 text-slate-400">{product.time}</span>}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/product/${product.id}`);
          }}
          className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-sm font-semibold text-slate-700 transition-colors duration-200 group-hover:border-brand-600 group-hover:bg-brand-600 group-hover:text-white"
        >
          View Product <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}

export default ProductCard;

