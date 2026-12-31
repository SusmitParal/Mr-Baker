import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Home,
  CakeSlice,
  PartyPopper,
  Package,
  MapPin,
  PhoneCall,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import type { City } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface MenuDrawerProps {
  open: boolean;
  onClose: () => void;
  selectedCity: City;
  onSelectCity: (city: City) => void;
  onNavigate: (target: {
    type: 'home' | 'all' | 'category' | 'orders' | 'addresses' | 'contact' | 'auth';
    category?: string;
  }) => void;
  userEmail?: string | null;
  userName?: string | null;
  onSignOut: () => void;
}

export function MenuDrawer({
  open,
  onClose,
  selectedCity,
  onSelectCity,
  onNavigate,
  userEmail,
  userName,
  onSignOut,
}: MenuDrawerProps) {
  const items = [
    { label: 'Home', icon: Home, action: { type: 'home' as const } },
    { label: 'All Cakes', icon: CakeSlice, action: { type: 'all' as const } },
    { label: 'Party Add-ons', icon: PartyPopper, action: { type: 'category' as const, category: 'party-addons' } },
    { label: 'My Orders', icon: Package, action: { type: 'orders' as const } },
    { label: 'Saved Addresses', icon: MapPin, action: { type: 'addresses' as const } },
    { label: 'Contact Us', icon: PhoneCall, action: { type: 'contact' as const }, highlight: true },
  ];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#24120B]/45 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-[85vw] max-w-xs h-full bg-[#FFFDF9] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#EFE3D6] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/brand/mr-baker-logo.png"
                  alt="Mr. Baker logo"
                  className="w-9 h-9 rounded-full object-cover bg-black border border-[#E9DAC9] shrink-0"
                />
                <span className="font-display text-xl font-semibold text-[#3A2016]">
                  Mr. Baker
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66483B] hover:bg-[#F3E9DD] cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Delivery City Switcher */}
            <div className="px-5 py-3.5 bg-[#FAF4EC] border-b border-[#EFE3D6]">
              <p className="text-[11px] font-medium text-[#66483B] mb-2">
                Delivery area · Free within 10 km
              </p>
              <div className="grid grid-cols-2 gap-1.5 bg-[#EFE3D6]/70 p-1 rounded-xl">
                {(['Howrah', 'Kolkata'] as City[]).map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => onSelectCity(city)}
                    className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      selectedCity === city
                        ? 'bg-[#FFFDF9] text-[#C81D5E] shadow-sm'
                        : 'text-[#66483B] hover:text-[#3A2016]'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>

            {/* Streamlined Navigation Items */}
            <nav className="flex-1 overflow-y-auto px-3 py-3">
              {items.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.button
                    key={item.label}
                    type="button"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      delay: 0.04 + idx * 0.04,
                      duration: 0.28,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    onClick={() => {
                      onClose();
                      onNavigate(item.action);
                    }}
                    className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-xl text-left text-sm font-medium transition-colors cursor-pointer ${
                      item.highlight
                        ? 'mt-1 bg-[#FAF4EC] text-[#C81D5E] hover:bg-[#C81D5E] hover:text-white'
                        : 'text-[#3A2016] hover:bg-[#FAF4EC]'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.9} />
                    <span className="truncate">{item.label}</span>
                  </motion.button>
                );
              })}
            </nav>

            {/* Footer: Install + Auth */}
            <div className="p-4 border-t border-[#EFE3D6] space-y-2.5 bg-[#FFFDF9]">
              <PWAInstallButton compact />

              {userEmail ? (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#3A2016] truncate">
                      {userName || 'Mr. Baker Guest'}
                    </p>
                    <p className="text-[11px] text-[#66483B] truncate">
                      {userEmail}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignOut();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#66483B] hover:bg-[#F3E9DD] hover:text-[#3A2016] transition-colors shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate({ type: 'auth' });
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#3A2016] py-2.5 text-sm font-semibold text-[#FFFDF9] hover:bg-[#2A160F] transition-colors cursor-pointer"
                >
                  <UserIcon className="w-4 h-4" />
                  <span>Sign In / Register</span>
                </button>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
