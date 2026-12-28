import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import type { MbProduct } from '../types';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: MbProduct;
  onQuickView: (product: MbProduct) => void;
}

export function ProductCard({ product, onQuickView }: ProductCardProps) {
  return (
    <motion.article
      whileHover={{ y: -3, scale: 1.015 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => onQuickView(product)}
      className="group flex flex-col bg-white rounded-2xl border border-[#EFE3D6] overflow-hidden hover:shadow-[0_14px_34px_-14px_rgba(58,32,22,0.18)] transition-shadow cursor-pointer"
    >
      {/* Full uncropped cake image */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#FAF4EC] flex items-center justify-center">
        <SafeImage
          src={product.imageUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-25 pointer-events-none"
        />
        <SafeImage
          src={product.imageUrl}
          alt={product.name}
          className="relative z-10 w-full h-full object-contain p-1.5 transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>

      {/* Body */}
      <div className="flex flex-col flex-1 p-3 sm:p-4">
        <h3 className="font-display text-[15px] sm:text-base font-semibold text-[#3A2016] leading-snug line-clamp-2 group-hover:text-[#C81D5E] transition-colors">
          {product.name}
        </h3>

        <p className="mt-1.5 text-xs text-[#66483B]">
          {product.categorySlug === 'party-addons'
            ? product.weights?.[0]?.label || 'Party add-on'
            : 'Tap to customize flavour, egg/eggless & message'}
        </p>

        {/* Price, MRP & Choose CTA */}
        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-base sm:text-lg font-bold text-[#3A2016] tabular-nums">
              ₹{product.basePrice.toLocaleString('en-IN')}
            </span>
            {product.mrp && product.mrp > product.basePrice && (
              <span className="text-xs text-[#9C8476] line-through tabular-nums">
                ₹{product.mrp.toLocaleString('en-IN')}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            className="inline-flex items-center gap-0.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#C81D5E] text-white text-xs font-semibold hover:bg-[#A91B4E] active:scale-95 transition-all whitespace-nowrap cursor-pointer shrink-0"
            aria-label={product.categorySlug === 'party-addons' ? `Add ${product.name}` : `Customize ${product.name}`}
          >
            <span>{product.categorySlug === 'party-addons' ? 'Add' : 'Select'}</span>
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
