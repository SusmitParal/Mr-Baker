import { MapPin, Phone, Mail, Clock, MessageCircle } from 'lucide-react';
import type { MbAppSettings } from '../types';
import { HANDLING_FEE } from '../data/catalog';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  settings: MbAppSettings;
  onSelectCategory: (slug: string) => void;
  onOpenContact: () => void;
}

export function Footer({
  settings,
  onSelectCategory,
  onOpenContact,
}: FooterProps) {
  return (
    <footer className="bg-[#2B1710] text-[#F5EBE1] mt-16">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/brand/mr-baker-logo.png"
              alt="Mr. Baker logo"
              className="w-9 h-9 rounded-full object-cover bg-black border border-[#F5D37F]/40 shrink-0"
            />
            <span className="font-display text-2xl font-semibold text-[#FFFDF9]">
              Mr. Baker
            </span>
          </div>
          <p className="text-sm text-[#DECDBE] leading-relaxed">
            Freshly baked celebration cakes crafted to order for Howrah &amp; Kolkata. Free delivery within 10 km from our Shibpur kitchen.
          </p>
          <PWAInstallButton />
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="font-display text-base font-semibold text-[#FFFDF9] mb-4">
            Menu &amp; Links
          </h3>
          <ul className="space-y-2.5 text-sm text-[#DECDBE]">
            {[
              { label: 'All Cakes', slug: 'all' },
              { label: 'Chocolate Cakes', slug: 'chocolate-cakes' },
              { label: 'Vanilla & Caramel', slug: 'vanilla-caramel' },
              { label: '2 Tier Cakes', slug: 'two-tier-cakes' },
              { label: 'Party Add-ons', slug: 'party-addons' },
            ].map((link) => (
              <li key={link.slug}>
                <button
                  type="button"
                  onClick={() => onSelectCategory(link.slug)}
                  className="hover:text-[#F5D37F] transition-colors cursor-pointer"
                >
                  {link.label}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={onOpenContact}
                className="text-[#F5D37F] font-semibold hover:underline cursor-pointer"
              >
                Contact Us
              </button>
            </li>
          </ul>
        </div>

        {/* Delivery Zones */}
        <div>
          <h3 className="font-display text-base font-semibold text-[#FFFDF9] mb-4">
            Delivery Zones
          </h3>
          <ul className="space-y-2.5 text-sm text-[#DECDBE]">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#D4A017] shrink-0 mt-0.5" />
              <span>Howrah: Shibpur, Salkia, Kadamtala, Santragachi, Bally &amp; Howrah Maidan</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#D4A017] shrink-0 mt-0.5" />
              <span>Kolkata: Park Street, Salt Lake, Ballygunge, Behala, New Town &amp; Dum Dum</span>
            </li>
          </ul>
        </div>

        {/* Contact */}
        <div>
          <h3 className="font-display text-base font-semibold text-[#FFFDF9] mb-4">
            Reach Our Kitchen
          </h3>
          <ul className="space-y-3 text-sm text-[#DECDBE]">
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#C81D5E] shrink-0" />
              <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="hover:text-white tabular-nums">
                {settings.phone}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <MessageCircle className="w-4 h-4 text-[#1F7A3E] shrink-0" />
              <a
                href={
                  settings.whatsapp.trim().startsWith('https://wa.me/') &&
                  !settings.whatsapp.trim().includes('/message/')
                    ? settings.whatsapp.trim()
                    : 'https://wa.me/918335881565'
                }
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                WhatsApp Chat
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#C81D5E] shrink-0" />
              <a href={`mailto:${settings.email}`} className="hover:text-white break-all">
                {settings.email}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#D4A017] shrink-0 mt-0.5" />
              <span>{settings.deliveryHours}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#43281D]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#C7B3A3]">
          <p>© {new Date().getFullYear()} Mr. Baker. Baked fresh for Howrah &amp; Kolkata.</p>
          <p>Free delivery within 10 km · ₹10 per extra 5 km · ₹{HANDLING_FEE} handling charge</p>
        </div>
      </div>
    </footer>
  );
}
