import { Menu, MapPin, Search, User, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { City, CustomerLocation } from '../types';
import { formatShortDistance } from '../lib/delivery';

interface HeaderProps {
  selectedCity: City;
  customerLocation: CustomerLocation | null;
  onOpenLocationPicker: () => void;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenCart: () => void;
  onGoHome: () => void;
  cartCount: number;
  userPhotoURL?: string;
  userInitial?: string;
}

export function Header({
  selectedCity,
  customerLocation,
  onOpenLocationPicker,
  onOpenMenu,
  onOpenSearch,
  onOpenAccount,
  onOpenCart,
  onGoHome,
  cartCount,
  userPhotoURL,
  userInitial,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#EFE3D6]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Left: Hamburger Menu + Brand */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMenu}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-[#3A2016] hover:bg-[#F3E9DD] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C81D5E]"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C81D5E] rounded-lg px-1"
            aria-label="Mr. Baker Home"
          >
            <img
              src="/assets/brand/mr-baker-logo.png"
              alt="Mr. Baker logo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover bg-black border border-[#E9DAC9] shrink-0"
            />
            <span className="font-display text-lg sm:text-2xl font-semibold tracking-tight text-[#3A2016] whitespace-nowrap">
              Mr. Baker
            </span>
          </button>
        </div>

        {/* Right: Location Chip, Search, Account, Cart */}
        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenLocationPicker}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF4EC] border border-[#E9DAC9] text-xs font-semibold text-[#3A2016] hover:border-[#C81D5E]/40 hover:text-[#C81D5E] transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[230px]"
            title="Detect your live GPS location"
            aria-label="Detect live GPS location and check delivery charge"
          >
            <MapPin className="w-3.5 h-3.5 text-[#C81D5E] shrink-0" />
            <span className="truncate">
              {customerLocation ? customerLocation.label : selectedCity}
            </span>
            {customerLocation && (
              <span
                className={`text-[11px] font-bold shrink-0 ${
                  customerLocation.isFreeDelivery ? 'text-[#1F7A3E]' : 'text-[#C81D5E]'
                }`}
              >
                {formatShortDistance(customerLocation.distanceKm, customerLocation.deliveryFee)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-[#3A2016] hover:bg-[#F3E9DD] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C81D5E]"
            aria-label="Search cakes and treats"
          >
            <Search className="w-[19px] h-[19px]" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-[#3A2016] hover:bg-[#F3E9DD] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C81D5E]"
            aria-label="Account and orders"
          >
            {userPhotoURL ? (
              <img
                src={userPhotoURL}
                alt="Account"
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-[#E9DAC9]"
              />
            ) : userInitial ? (
              <span className="w-7 h-7 rounded-full bg-[#3A2016] text-[#FFFDF9] text-xs font-semibold flex items-center justify-center">
                {userInitial}
              </span>
            ) : (
              <User className="w-[19px] h-[19px]" strokeWidth={2} />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-[#3A2016] hover:bg-[#F3E9DD] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C81D5E]"
            aria-label={`Shopping cart with ${cartCount} items`}
          >
            <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={2} />
            <AnimatePresence>
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                  className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C81D5E] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm"
                >
                  {cartCount > 99 ? '99+' : cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>
    </header>
  );
}
