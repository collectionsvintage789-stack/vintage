import React, { useEffect, useState } from 'react';
import { Check, MessageCircle, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { formatKsh, WHATSAPP_NUMBER } from '../data/products';
import { Product, ProductVariant } from '../types';

interface ProductModalProps {
  product: Product | null;
  initialVariant: ProductVariant | null;
  onClose: () => void;
  onAddToCart: (product: Product, variant: ProductVariant, size: string, qty: number) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  initialVariant,
  onClose,
  onAddToCart,
}) => {
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(initialVariant);
  const [activeImage, setActiveImage] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (product) {
      const startVariant = initialVariant || product.variants[0];
      setSelectedVariant(startVariant);
      setActiveImage(startVariant.gallery[0] || startVariant.image);
      setSelectedSize(product.sizes[1] || product.sizes[0]);
      setQty(1);
      setAddedFeedback(false);
    }
  }, [product, initialVariant]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (product) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product || !selectedVariant) return null;

  // Gather all images for this product's gallery, prioritizing selected variant's gallery first
  const variantImages = selectedVariant.gallery.length > 0 ? selectedVariant.gallery : [selectedVariant.image];
  const otherVariantImages = product.variants
    .filter((v) => v.id !== selectedVariant.id)
    .map((v) => v.image);
  const galleryThumbnails = Array.from(new Set([...variantImages, ...otherVariantImages]));

  const handleVariantPick = (variant: ProductVariant) => {
    setSelectedVariant(variant);
    setActiveImage(variant.gallery[0] || variant.image);
  };

  const handleAdd = () => {
    onAddToCart(product, selectedVariant, selectedSize, qty);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1600);
  };

  const directWhatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hello Seasons Vintage! I would like to order:\n\n• ${qty}x ${product.name}\n  Color: ${selectedVariant.colorName}\n  Size: ${selectedSize}\n  Price: ${formatKsh(
      product.price * qty
    )}\n\nPlease confirm availability and delivery details.`
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-zinc-200 grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-lg bg-white/95 hover:bg-zinc-100 border border-zinc-200 text-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left: Sticky Gallery */}
        <div className="md:col-span-6 bg-[#F5F4F2] p-4 sm:p-6 flex flex-col gap-3">
          <div className="aspect-[3/4] w-full rounded-xl overflow-hidden bg-white">
            <img
              src={activeImage || selectedVariant.image}
              alt={`${product.name} in ${selectedVariant.colorName}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>

          {galleryThumbnails.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {galleryThumbnails.map((imgUrl, i) => {
                const isActive = (activeImage || selectedVariant.image) === imgUrl;
                return (
                  <button
                    key={`${imgUrl}-${i}`}
                    type="button"
                    onClick={() => {
                      setActiveImage(imgUrl);
                      const matchingVariant = product.variants.find(
                        (v) => v.image === imgUrl || v.gallery.includes(imgUrl)
                      );
                      if (matchingVariant && matchingVariant.id !== selectedVariant.id) {
                        setSelectedVariant(matchingVariant);
                      }
                    }}
                    className={`w-14 h-18 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                      isActive ? 'border-[#E86C1C]' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} view ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#E86C1C] mb-1.5">
                {product.categoryLabel}
              </p>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-zinc-900 leading-snug pr-8">
                {product.name}
              </h2>
              <div className="flex items-baseline gap-3 mt-2.5 tabular-nums">
                <span className="text-xl font-bold text-zinc-900">{formatKsh(product.price)}</span>
                {product.originalPrice && (
                  <span className="text-sm text-zinc-400 line-through">
                    {formatKsh(product.originalPrice)}
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-zinc-600 leading-relaxed">{product.description}</p>

            {/* Color Selector */}
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-zinc-900 uppercase tracking-wider">Color</span>
                <span className="text-zinc-500">{selectedVariant.colorName}</span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                {product.variants.map((variant) => {
                  const isActive = variant.id === selectedVariant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleVariantPick(variant)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: variant.colorHex }}
                      />
                      <span>{variant.colorName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selector */}
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-zinc-900 uppercase tracking-wider">Size</span>
                <span className="text-zinc-500">Selected: {selectedSize}</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {product.sizes.map((size) => {
                  const isActive = size === selectedSize;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-11 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Actions */}
            <div className="pt-2 space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-zinc-50">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-3 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    aria-label="Increase quantity"
                    className="p-3 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-[#E86C1C] hover:bg-[#d35e12] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add to Bag · {formatKsh(product.price * qty)}</span>
                    </>
                  )}
                </button>
              </div>

              <a
                href={directWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg border border-zinc-300 hover:border-[#25D366] hover:bg-[#25D366]/10 text-zinc-900 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#16a34a]" />
                <span>Quick Order This Item on WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-100 text-xs text-zinc-500">
            <span className="font-semibold text-zinc-700">Fabric &amp; Care:</span> {product.fabricCare}
          </div>
        </div>
      </div>
    </div>
  );
};
