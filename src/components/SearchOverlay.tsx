import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X } from 'lucide-react';
import type { MbProduct } from '../types';
import { SafeImage } from './SafeImage';

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
  products: MbProduct[];
  onSelectProduct: (product: MbProduct) => void;
}

export function SearchOverlay({
  open,
  onClose,
  products,
  onSelectProduct,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 8);
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categorySlug.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.occasionTags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [products, query]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center pt-4 sm:pt-16 px-3"
          role="dialog"
          aria-modal="true"
          aria-label="Search Mr. Baker menu"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#24120B]/45 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl bg-[#FFFDF9] rounded-3xl shadow-2xl border border-[#EFE3D6] overflow-hidden max-h-[82vh] flex flex-col"
          >
            <div className="p-4 border-b border-[#EFE3D6] flex items-center gap-3">
              <Search className="w-5 h-5 text-[#C81D5E] shrink-0" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cakes, candles, party poppers, toppers..."
                className="flex-1 bg-transparent text-sm sm:text-base text-[#3A2016] placeholder:text-[#9C8476] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#66483B] hover:bg-[#F3E9DD] cursor-pointer"
                aria-label="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto flex-1">
              <p className="px-2 pb-2 text-xs text-[#66483B]">
                {query.trim()
                  ? `${matches.length} result${matches.length === 1 ? '' : 's'}`
                  : 'Popular picks'}
              </p>

              {matches.length === 0 ? (
                <p className="px-2 py-8 text-center text-sm text-[#66483B]">
                  No cakes matched “{query}”. Try searching for truffle, caramel, velvet, or 2 tier.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {matches.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => {
                        onSelectProduct(product);
                        onClose();
                      }}
                      className="flex items-center gap-3 p-2 rounded-2xl hover:bg-[#FAF4EC] transition-colors text-left cursor-pointer"
                    >
                      <SafeImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-14 h-14 rounded-xl object-contain p-0.5 shrink-0 bg-[#FAF4EC]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#3A2016] truncate">
                          {product.name}
                        </p>
                        <p className="text-xs font-medium text-[#C81D5E] tabular-nums mt-0.5">
                          From ₹{product.basePrice.toLocaleString('en-IN')}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
