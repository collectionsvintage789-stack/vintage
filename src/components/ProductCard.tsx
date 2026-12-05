import React, { useState } from 'react';
import { Heart, Plus } from 'lucide-react';
import { formatKsh } from '../data/products';
import { Product, ProductVariant } from '../types';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onQuickView: (product: Product, activeVariant: ProductVariant) => void;
  onQuickAdd: (product: Product, variant: ProductVariant) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted,
  onToggleWishlist,
  onQuickView,
  onQuickAdd,
}) => {
  const [imgError, setImgError] = useState(false);
  const activeVariant = product.variants[0];

  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  return (
    <article className="group flex flex-col bg-white rounded-xl border border-zinc-200/70 overflow-hidden transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md">
      {/* Square Image Container with Floating Top-Right + Button */}
      <div className="relative aspect-square bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => onQuickView(product, activeVariant)}
          aria-label={`View ${product.name}`}
          className="w-full h-full block cursor-pointer focus:outline-none"
        >
          {!imgError ? (
            <img
              src={activeVariant.image}
              alt={`${product.name}`}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-zinc-100">
              <span className="font-display font-semibold text-xs text-zinc-700">
                {product.name}
              </span>
            </div>
          )}
        </button>

        {/* Circular Dark + Quick Add Button */}
        <button
          type="button"
          onClick={() => onQuickAdd(product, activeVariant)}
          aria-label={`Add ${product.name} to bag`}
          title="Add to bag"
          className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-zinc-900/80 hover:bg-[#E86C1C] text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5 stroke-[2.2]" />
        </button>
      </div>

      {/* Compact White Card Body matching reference layout */}
      <div className="p-3 flex flex-col flex-1 justify-between gap-2">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => onQuickView(product, activeVariant)}
            className="text-left text-[13px] font-medium text-zinc-800 hover:text-[#E86C1C] leading-[1.35] line-clamp-2 min-h-[2.7em] transition-colors cursor-pointer"
          >
            {product.name}
          </button>

          {/* Shade Name + Wishlist Heart */}
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] text-zinc-500 truncate">
              {activeVariant.colorName}
            </span>

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from saved items' : 'Save item'}
              className="p-1 -mr-1 text-zinc-400 hover:text-[#E86C1C] transition-colors cursor-pointer shrink-0"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  isWishlisted ? 'fill-[#E86C1C] text-[#E86C1C]' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* Price + Strikethrough + Green Discount Tag */}
        <div className="pt-0.5">
          <div className="font-bold text-[15px] sm:text-base text-zinc-950 tabular-nums leading-tight">
            {formatKsh(product.price)}
          </div>
          {product.originalPrice && discountPct > 0 && (
            <div className="flex items-center gap-1.5 mt-1 tabular-nums">
              <span className="text-xs text-zinc-400 line-through">
                {formatKsh(product.originalPrice)}
              </span>
              <span className="px-1.5 py-0.5 rounded-[4px] bg-[#157F47] text-white text-[11px] font-bold leading-none">
                -{discountPct}%
              </span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
