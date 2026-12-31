import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  MessageCircle,
  Copy,
  Check,
  Info,
  LocateFixed,
  Loader2,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import type { CartItem, City, CustomerLocation, DeliveryConfig, MbAppSettings } from '../types';
import { HANDLING_FEE, WHATSAPP_ORDER_NUMBER } from '../data/catalog';
import {
  calculateMrBakerDelivery,
  inferCityFromCoords,
  reverseGeocodeNominatim,
} from '../lib/delivery';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  city: City;
  settings: MbAppSettings;
  deliveryConfig: DeliveryConfig;
  customerLocation: CustomerLocation | null;
  onLocationDetected: (loc: CustomerLocation) => void;
  onOpenLocationPicker: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  defaultCustomerName?: string;
}

const FREE_DELIVERY_MIN_SUBTOTAL = 699;
const STANDARD_LOCAL_FEE = 30;
const ADVANCE_RATIO = 0.3;

const TIME_PREFERENCES = [
  'Morning (9 AM - 12 PM)',
  'Afternoon (12 PM - 4 PM)',
  'Evening (4 PM - 8 PM)',
  'Late Evening (8 PM - 10 PM)',
  'Midnight (11 PM - 12:15 AM)',
];

function generateOrderId(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `MB-${yyyy}${mm}${dd}-${suffix}`;
}

export function CartDrawer({
  open,
  onClose,
  items,
  city,
  settings,
  deliveryConfig,
  customerLocation,
  onLocationDetected,
  onOpenLocationPicker,
  onUpdateQty,
  onRemoveItem,
  defaultCustomerName = '',
}: CartDrawerProps) {
  const todayIso = new Date().toISOString().split('T')[0];

  const [customerName, setCustomerName] = useState(defaultCustomerName);
  const [phone, setPhone] = useState('');
  const [orderDate, setOrderDate] = useState(todayIso);
  const [orderTime, setOrderTime] = useState(TIME_PREFERENCES[2]);
  const [locationText, setLocationText] = useState('');
  const [landmark, setLandmark] = useState('');
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [formError, setFormError] = useState('');
  const [copied, setCopied] = useState(false);
  const [sentNotice, setSentNotice] = useState(false);
  const [orderId, setOrderId] = useState<string>(() => generateOrderId());
  const copyTimerRef = useRef<number | null>(null);
  const autoDetectedOnOpenRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const addressInputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeLocation = customerLocation;
  const liveGpsLocation = customerLocation?.source === 'gps' ? customerLocation : null;

  const detectRealTimeLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Live GPS is not supported in this browser. Please open Mr. Baker in Chrome or Safari.');
      return;
    }

    setDetectingGps(true);
    setGpsError('');
    setFormError('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const accuracyMeters = Math.round(pos.coords.accuracy);
        const detectedAt = pos.timestamp || Date.now();
        const calc = calculateMrBakerDelivery(lat, lng, deliveryConfig);
        const fallbackCity = inferCityFromCoords(lat, lng);

        const immediateLoc: CustomerLocation = {
          label: fallbackCity,
          fullAddress: `${fallbackCity} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
          city: fallbackCity,
          lat,
          lng,
          distanceKm: calc.estimatedRoadKm,
          deliveryFee: calc.deliveryFee,
          isFreeDelivery: calc.isFreeDelivery,
          isOutsideServiceZone: calc.isOutsideServiceZone,
          source: 'gps',
          accuracyMeters,
          detectedAt,
        };

        onLocationDetected(immediateLoc);
        setDetectingGps(false);

        void reverseGeocodeNominatim(lat, lng).then((geo) => {
          const resolved: CustomerLocation = {
            ...immediateLoc,
            label: geo.locality || geo.city,
            fullAddress: geo.fullAddress,
            city: geo.city,
            pincode: geo.pincode || undefined,
          };
          onLocationDetected(resolved);
          setLocationText((prev) => prev.trim() ? prev : geo.fullAddress);
        });
      },
      (err) => {
        setDetectingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Location permission denied. Allow location access in browser settings and tap Retry Live GPS.');
        } else if (err.code === err.TIMEOUT) {
          setGpsError('Live GPS timed out. Ensure GPS is enabled and tap Retry Live GPS.');
        } else {
          setGpsError('Could not detect live GPS position. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  // Rotate Order ID & auto-detect real-time GPS when drawer opens
  useEffect(() => {
    if (!open) {
      autoDetectedOnOpenRef.current = false;
      return;
    }
    if (items.length > 0) {
      setOrderId(generateOrderId());
      setFormError('');
      setCopied(false);
      setSentNotice(false);

      const isStale =
        !liveGpsLocation?.detectedAt || Date.now() - liveGpsLocation.detectedAt > 5 * 60 * 1000;
      if (!autoDetectedOnOpenRef.current && !activeLocation && (!liveGpsLocation || isStale)) {
        autoDetectedOnOpenRef.current = true;
        detectRealTimeLocation();
      }
    }
  }, [open, items.length]);

  useEffect(() => {
    if (defaultCustomerName && !customerName) {
      setCustomerName(defaultCustomerName);
    }
  }, [defaultCustomerName, customerName]);

  useEffect(() => {
    if (activeLocation) {
      setLocationText((prev) => prev.trim() ? prev : activeLocation.fullAddress);
    }
  }, [activeLocation]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const effectiveDistanceKm: number | null = activeLocation ? activeLocation.distanceKm : null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const freeRadius = deliveryConfig.freeDeliveryRadiusKm;

  // Delivery Fee Rule:
  // Free (Rs.0) ONLY when Subtotal >= 699 AND distance is within 10 km.
  // Otherwise: standard local charge (Rs.30) + extra distance slab (Rs.10 per started 5 km beyond 10 km).
  const deliveryDetails = useMemo(() => {
    if (items.length === 0) {
      return { fee: 0, isFree: true, note: '' };
    }
    if (effectiveDistanceKm === null) {
      return {
        fee: STANDARD_LOCAL_FEE,
        isFree: false,
        note: `Detect live GPS to calculate exact distance & check free Rs.${FREE_DELIVERY_MIN_SUBTOTAL}+ / ${freeRadius} km offer`,
      };
    }

    const withinFreeRadius = effectiveDistanceKm <= freeRadius;
    const qualifiesSubtotal = subtotal >= FREE_DELIVERY_MIN_SUBTOTAL;

    if (withinFreeRadius && qualifiesSubtotal) {
      return {
        fee: 0,
        isFree: true,
        note: `Free delivery applied (Rs.${FREE_DELIVERY_MIN_SUBTOTAL}+ & ${effectiveDistanceKm.toFixed(1)} km <= ${freeRadius} km)`,
      };
    }

    const extraKm = Math.max(0, effectiveDistanceKm - freeRadius);
    const extraSlabs = extraKm > 0 ? Math.ceil(extraKm / deliveryConfig.extraSlabKm) : 0;
    const extraFee = extraSlabs * deliveryConfig.extraSlabFeeRs;

    if (withinFreeRadius && !qualifiesSubtotal) {
      return {
        fee: STANDARD_LOCAL_FEE,
        isFree: false,
        note: `Add Rs.${FREE_DELIVERY_MIN_SUBTOTAL - subtotal} more for free delivery within ${freeRadius} km`,
      };
    }

    const totalDistFee = qualifiesSubtotal ? extraFee : STANDARD_LOCAL_FEE + extraFee;
    return {
      fee: totalDistFee,
      isFree: false,
      note: qualifiesSubtotal
        ? `${effectiveDistanceKm.toFixed(1)} km (Rs.${deliveryConfig.extraSlabFeeRs} per extra ${deliveryConfig.extraSlabKm} km beyond ${freeRadius} km)`
        : `${effectiveDistanceKm.toFixed(1)} km (Rs.${STANDARD_LOCAL_FEE} local + Rs.${extraFee} distance)`,
    };
  }, [items.length, effectiveDistanceKm, freeRadius, subtotal, deliveryConfig.extraSlabKm, deliveryConfig.extraSlabFeeRs]);

  const handlingFee = items.length === 0 ? 0 : HANDLING_FEE;
  const totalPayable = subtotal + deliveryDetails.fee + handlingFee;
  const advanceAmount = Math.round(totalPayable * ADVANCE_RATIO);
  const balanceOnDelivery = totalPayable - advanceAmount;

  const cleanPhoneDigits = phone.replace(/\D/g, '');
  const isPhoneValid = cleanPhoneDigits.length >= 10 && cleanPhoneDigits.length <= 15;
  const isFormValid =
    items.length > 0 &&
    customerName.trim().length > 0 &&
    isPhoneValid &&
    orderDate.trim().length > 0 &&
    orderTime.trim().length > 0 &&
    locationText.trim().length > 0;

  // Plain-text, emoji-free WhatsApp order summary (prevents truncation on Android)
  const orderSummaryText = useMemo(() => {
    const lines: string[] = [
      '*Mr. Baker Order*',
      `Order ID: ${orderId}`,
      '',
    ];

    items.forEach((item, index) => {
      const isAddon = item.productId.startsWith('addon-');
      const lineTotal = item.unitPrice * item.quantity;
      lines.push(`${index + 1}. ${item.name} x${item.quantity}`);
      if (isAddon) {
        lines.push(`   Option: ${item.weight} (${item.flavor})`);
      } else {
        const flavorText =
          item.flavor === 'Vanilla' && item.frostingColor
            ? `${item.flavor} (Color: ${item.frostingColor})`
            : item.flavor;
        lines.push(`   Size: ${item.weight} | Flavour: ${flavorText}`);
        lines.push(`   Type: ${item.isEggless ? 'Eggless' : 'With Egg'} | Msg: ${item.cakeMessage.trim() || 'None'}`);
      }
      lines.push(`   Price: Rs.${lineTotal.toLocaleString('en-IN')}`);
    });

    const feeRuleNote = deliveryDetails.isFree
      ? `(Free: Rs.${FREE_DELIVERY_MIN_SUBTOTAL}+ within ${freeRadius} km)`
      : effectiveDistanceKm !== null
        ? `(${effectiveDistanceKm.toFixed(1)} km)`
        : '(Standard local)';

    lines.push('');
    lines.push(`Items Subtotal: Rs.${subtotal.toLocaleString('en-IN')}`);
    lines.push(`Delivery Fee: Rs.${deliveryDetails.fee} ${feeRuleNote}`);
    lines.push(`Handling Charge: Rs.${handlingFee}`);
    lines.push(`*Total Payable: Rs.${totalPayable.toLocaleString('en-IN')}*`);
    lines.push(`*30% Advance (UPI QR): Rs.${advanceAmount.toLocaleString('en-IN')}*`);
    lines.push(`Balance on Delivery: Rs.${balanceOnDelivery.toLocaleString('en-IN')}`);
    lines.push('');
    lines.push(`Customer: ${customerName.trim() || '-'}`);
    lines.push(`Phone: ${phone.trim() || '-'}`);
    lines.push(`Date/Time: ${orderDate}, ${orderTime}`);
    lines.push(`Address: ${locationText.trim() || '-'}`);
    if (landmark.trim()) {
      lines.push(`Landmark: ${landmark.trim()}`);
    }
    if (activeLocation) {
      lines.push(
        `Map Pin: https://maps.google.com/?q=${activeLocation.lat.toFixed(6)},${activeLocation.lng.toFixed(6)}`,
      );
    }

    return lines.join('\n');
  }, [
    orderId,
    items,
    deliveryDetails.isFree,
    deliveryDetails.fee,
    effectiveDistanceKm,
    freeRadius,
    subtotal,
    handlingFee,
    totalPayable,
    advanceAmount,
    balanceOnDelivery,
    customerName,
    phone,
    orderDate,
    orderTime,
    locationText,
    landmark,
    activeLocation,
  ]);

  const whatsappTarget = useMemo(() => {
    const raw = (settings.whatsapp || '').trim();
    const numericMatch = raw.match(/^https:\/\/wa\.me\/(\d{10,15})$/) || raw.match(/^\+?(\d{10,15})$/);
    const digits =
      numericMatch && numericMatch[1] !== '918697919822'
        ? numericMatch[1]
        : WHATSAPP_ORDER_NUMBER;
    return {
      url: `https://wa.me/${digits}?text=${encodeURIComponent(orderSummaryText)}`,
      supportsAutoFill: true,
    };
  }, [settings.whatsapp, orderSummaryText]);

  // Non-blocking optional webhook backup (only if VITE_ORDER_WEBHOOK_URL is configured)
  const fireSilentWebhook = () => {
    const webhookUrl = (import.meta.env.VITE_ORDER_WEBHOOK_URL as string | undefined)?.trim();
    if (!webhookUrl || (!webhookUrl.startsWith('https://') && !webhookUrl.startsWith('http://'))) {
      return;
    }

    const payload = {
      orderId,
      createdAt: new Date().toISOString(),
      source: 'mr-baker-web',
      customer: {
        name: customerName.trim(),
        phone: phone.trim(),
        deliveryDate: orderDate,
        preferredTime: orderTime,
        address: locationText.trim(),
        landmark: landmark.trim(),
        city: activeLocation?.city || city,
        lat: activeLocation?.lat ?? null,
        lng: activeLocation?.lng ?? null,
        accuracyMeters: activeLocation?.accuracyMeters ?? null,
        distanceKm: effectiveDistanceKm,
      },
      items: items.map((i) => ({
        productId: i.productId,
        name: i.name,
        quantity: i.quantity,
        size: i.weight,
        flavor: i.flavor,
        frostingColor: i.frostingColor || null,
        isEggless: i.isEggless,
        cakeMessage: i.cakeMessage.trim() || null,
        unitPrice: i.unitPrice,
        lineTotal: i.unitPrice * i.quantity,
      })),
      totals: {
        subtotal,
        deliveryFee: deliveryDetails.fee,
        handlingFee,
        totalPayable,
        advance30Percent: advanceAmount,
        balanceOnDelivery,
      },
      summaryText: orderSummaryText,
    };

    try {
      void fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {
        // Silent non-blocking backup
      });
    } catch {
      // Ignore network/serialization errors so WhatsApp handoff never blocks
    }
  };

  const handleCopySummary = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(orderSummaryText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = orderSummaryText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setFormError('Could not copy automatically. Please tap Place Order to open WhatsApp.');
    }
  };

  const handlePlaceOrderClick = () => {
    setFormError('');
    setSentNotice(true);
    fireSilentWebhook();
  };

  const handleValidateClick = () => {
    if (!customerName.trim()) {
      setFormError('Please enter your name to send your order on WhatsApp.');
      nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nameInputRef.current?.focus();
      return;
    }
    if (!isPhoneValid) {
      setFormError('Please enter a valid 10-digit phone number.');
      phoneInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      phoneInputRef.current?.focus();
      return;
    }
    if (!orderDate.trim() || !orderTime.trim()) {
      setFormError('Please choose your delivery date and preferred time.');
      return;
    }
    if (!locationText.trim()) {
      setFormError('Please enter your full address / area in Howrah or Kolkata.');
      addressInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      addressInputRef.current?.focus();
      return;
    }
    setFormError('');
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[75] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping cart and WhatsApp checkout"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#120A07]/70 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full max-w-md h-full bg-[#1D120D] text-[#FFF8F1] border-l border-[#3B261C] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#3B261C] flex items-center justify-between shrink-0">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#FFF8F1]">
                  Your Bakery Bag
                </h2>
                <p className="text-xs text-[#CCB5A7]">
                  {items.length > 0 ? `Order Ref: ${orderId}` : `WhatsApp checkout · ${city}`}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#CCB5A7] hover:bg-[#2F1D16] hover:text-white cursor-pointer"
                aria-label="Close cart"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-16 h-16 rounded-full bg-[#281913] border border-[#3F291F] flex items-center justify-center text-[#F5D37F] mb-4">
                    <ShoppingBag className="w-7 h-7" strokeWidth={1.6} />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#FFF8F1]">
                    Your bag is empty
                  </h3>
                  <p className="mt-1.5 text-sm text-[#CCB5A7] max-w-xs">
                    Tap any cake to customize flavour, color, egg/eggless, and message, then place your order on WhatsApp.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-5 px-6 py-2.5 rounded-xl bg-[#C81D5E] text-white text-sm font-semibold hover:bg-[#A91B4E] transition-colors cursor-pointer"
                  >
                    Browse Cakes
                  </button>
                </div>
              ) : (
                <>
                  {/* Line Items */}
                  <div className="space-y-4">
                    {items.map((item) => {
                      const isAddon = item.productId.startsWith('addon-');
                      return (
                        <div
                          key={item.key}
                          className="flex gap-3.5 pb-4 border-b border-[#342219] last:border-b-0"
                        >
                          <SafeImage
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-20 h-20 rounded-xl object-contain bg-[#140B07] p-0.5 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-semibold text-[#FFF8F1] leading-snug">
                                {item.name}
                              </h3>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.key)}
                                className="text-[#9E8374] hover:text-[#FF7FA9] p-1 cursor-pointer shrink-0"
                                aria-label={`Remove ${item.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {isAddon ? (
                              <p className="mt-0.5 text-[11px] text-[#CCB5A7]">
                                {item.weight} · {item.flavor}
                              </p>
                            ) : (
                              <div className="mt-0.5 space-y-0.5 text-[11px] text-[#CCB5A7]">
                                <p>
                                  {item.weight} · {item.flavor}
                                  {item.flavor === 'Vanilla' && item.frostingColor
                                    ? ` · Color: ${item.frostingColor}`
                                    : ''}
                                  {' · '}
                                  {item.isEggless ? 'Eggless' : 'With Egg'}
                                </p>
                              </div>
                            )}

                            {item.cakeMessage && (
                              <p className="mt-1 text-[11px] text-[#F5D37F] italic break-words">
                                “{item.cakeMessage}”
                              </p>
                            )}

                            <div className="mt-2 flex items-center justify-between">
                              <div className="flex items-center border border-[#422B20] rounded-lg bg-[#281913] overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(item.key, -1)}
                                  className="w-7 h-7 flex items-center justify-center text-[#FFF8F1] hover:bg-[#3A241B] cursor-pointer"
                                  aria-label="Decrease item quantity"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-7 text-center text-xs font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(item.key, 1)}
                                  className="w-7 h-7 flex items-center justify-center text-[#FFF8F1] hover:bg-[#3A241B] cursor-pointer"
                                  aria-label="Increase item quantity"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="text-right">
                                <span className="block text-sm font-bold text-[#F5D37F] tabular-nums">
                                  ₹{(item.unitPrice * item.quantity).toLocaleString('en-IN')}
                                </span>
                                {item.quantity > 1 && (
                                  <span className="block text-[10px] text-[#A98D7E] tabular-nums">
                                    ₹{item.unitPrice.toLocaleString('en-IN')} each
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Real-Time Live GPS Location Detector (No manual selection) */}
                  <div className="rounded-2xl border border-[#3E291F] bg-[#261812] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#F5D37F] flex items-center gap-1.5">
                        <LocateFixed className="w-3.5 h-3.5" />
                        <span>Live GPS Location</span>
                      </span>
                      <button
                        type="button"
                        onClick={onOpenLocationPicker}
                        className="text-[11px] font-semibold text-[#F5D37F] hover:underline cursor-pointer"
                      >
                        View live map
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#422B20] bg-[#1D120D] px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        {detectingGps ? (
                          <p className="text-xs text-[#F5D37F] flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                            <span>Detecting real-time GPS...</span>
                          </p>
                        ) : activeLocation ? (
                          <>
                            <p className="text-xs font-semibold text-[#FFF8F1] truncate">
                              {activeLocation.label} · {activeLocation.distanceKm.toFixed(1)} km away
                            </p>
                            <p className="text-[10px] text-[#B89F90] truncate">
                              {activeLocation.source === 'gps'
                                ? `${activeLocation.accuracyMeters ? `GPS ±${activeLocation.accuracyMeters} m · ` : ''}${
                                    activeLocation.detectedAt
                                      ? `Updated ${new Date(activeLocation.detectedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
                                      : 'Verified live location'
                                  }`
                                : 'Pinned on map'}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-[#DEC9BC]">
                            Optional: allow GPS or pin on map for exact distance fee
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={detectRealTimeLocation}
                        disabled={detectingGps}
                        className="px-2.5 py-1.5 rounded-lg bg-[#C81D5E] text-white text-[11px] font-semibold hover:bg-[#A91B4E] disabled:opacity-70 transition-colors inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${detectingGps ? 'animate-spin' : ''}`} />
                        <span>{activeLocation ? 'Refresh' : 'Detect'}</span>
                      </button>
                    </div>

                    {gpsError && (
                      <p className="text-[11px] text-[#FF9B7A] flex items-start gap-1.5 leading-snug">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{gpsError}</span>
                      </p>
                    )}

                    <p
                      className={`text-[11px] font-medium ${
                        deliveryDetails.isFree ? 'text-[#5EE08D]' : 'text-[#DEC9BC]'
                      }`}
                    >
                      {deliveryDetails.note}
                    </p>
                  </div>

                  {/* Buyer Details Form */}
                  <div className="rounded-2xl border border-[#3E291F] bg-[#261812] p-4 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5D37F]">
                      Buyer &amp; Delivery Details
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="wa-name" className="block text-[11px] font-medium text-[#DEC9BC] mb-1">
                          Customer Name *
                        </label>
                        <input
                          ref={nameInputRef}
                          id="wa-name"
                          type="text"
                          required
                          maxLength={80}
                          value={customerName}
                          onChange={(e) => {
                            setCustomerName(e.target.value);
                            setFormError('');
                          }}
                          placeholder="Full name"
                          className="w-full rounded-xl border border-[#422B20] bg-[#1D120D] px-3 py-2 text-xs text-[#FFF8F1] placeholder:text-[#8E7467] focus:outline-none focus:border-[#25D366]"
                        />
                      </div>

                      <div>
                        <label htmlFor="wa-phone" className="block text-[11px] font-medium text-[#DEC9BC] mb-1">
                          Phone Number *
                        </label>
                        <input
                          ref={phoneInputRef}
                          id="wa-phone"
                          type="tel"
                          required
                          maxLength={20}
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            setFormError('');
                          }}
                          placeholder="+91 98XXX XXXXX"
                          className="w-full rounded-xl border border-[#422B20] bg-[#1D120D] px-3 py-2 text-xs text-[#FFF8F1] placeholder:text-[#8E7467] tabular-nums focus:outline-none focus:border-[#25D366]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="wa-date" className="block text-[11px] font-medium text-[#DEC9BC] mb-1">
                          Delivery Date *
                        </label>
                        <input
                          id="wa-date"
                          type="date"
                          min={todayIso}
                          required
                          value={orderDate}
                          onChange={(e) => {
                            setOrderDate(e.target.value);
                            setFormError('');
                          }}
                          className="w-full rounded-xl border border-[#422B20] bg-[#1D120D] px-3 py-2 text-xs text-[#FFF8F1] focus:outline-none focus:border-[#25D366]"
                        />
                      </div>
                      <div>
                        <label htmlFor="wa-time" className="block text-[11px] font-medium text-[#DEC9BC] mb-1">
                          Preferred Time *
                        </label>
                        <select
                          id="wa-time"
                          value={orderTime}
                          onChange={(e) => {
                            setOrderTime(e.target.value);
                            setFormError('');
                          }}
                          className="w-full rounded-xl border border-[#422B20] bg-[#1D120D] px-3 py-2 text-xs text-[#FFF8F1] focus:outline-none focus:border-[#25D366]"
                        >
                          {TIME_PREFERENCES.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="wa-location" className="block text-[11px] font-medium text-[#DEC9BC] mb-1">
                        Full Address / Area (Howrah or Kolkata) *
                      </label>
                      <textarea
                        ref={addressInputRef}
                        id="wa-location"
                        rows={2}
                        required
                        maxLength={280}
                        value={locationText}
                        onChange={(e) => {
                          setLocationText(e.target.value);
                          setFormError('');
                        }}
                        placeholder="Flat / House no., street, locality, pincode"
                        className="w-full rounded-xl border border-[#422B20] bg-[#1D120D] px-3 py-2 text-xs text-[#FFF8F1] placeholder:text-[#8E7467] focus:outline-none focus:border-[#25D366] resize-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="wa-landmark" className="block text-[11px] font-medium text-[#DEC9BC] mb-1">
                        Landmark (optional)
                      </label>
                      <input
                        id="wa-landmark"
                        type="text"
                        maxLength={120}
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="Near temple, school, gate..."
                        className="w-full rounded-xl border border-[#422B20] bg-[#1D120D] px-3 py-2 text-xs text-[#FFF8F1] placeholder:text-[#8E7467] focus:outline-none focus:border-[#25D366]"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Sticky Totals, 30% Advance & WhatsApp Actions */}
            {items.length > 0 && (
              <div className="p-4 sm:p-5 border-t border-[#3B261C] bg-[#180F0A] space-y-3 shrink-0">
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-[#CCB5A7]">
                    <span>Items Subtotal</span>
                    <span className="tabular-nums">₹{subtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-[#CCB5A7]">
                    <span>
                      Delivery Fee
                      {effectiveDistanceKm !== null ? ` (${effectiveDistanceKm.toFixed(1)} km)` : ''}
                    </span>
                    {deliveryDetails.isFree ? (
                      <span className="font-semibold text-[#5EE08D]">Free (₹0)</span>
                    ) : (
                      <span className="font-semibold text-[#FFF8F1] tabular-nums">
                        ₹{deliveryDetails.fee}
                      </span>
                    )}
                  </div>
                  <div className="flex justify-between text-[#CCB5A7]">
                    <span>Handling Charge</span>
                    <span className="tabular-nums">₹{handlingFee}</span>
                  </div>
                  <div className="pt-1.5 border-t border-[#3B261C] flex justify-between font-bold text-[#FFF8F1] text-base">
                    <span>Total Payable</span>
                    <span className="text-[#F5D37F] tabular-nums">
                      ₹{totalPayable.toLocaleString('en-IN')}
                    </span>
                  </div>

                  {/* 30% Advance Box */}
                  <div className="mt-2 rounded-xl border border-[#F5D37F]/30 bg-[#261812] px-3 py-2">
                    <div className="flex justify-between text-xs font-bold text-[#F5D37F]">
                      <span>30% Advance Payable Now</span>
                      <span className="tabular-nums">₹{advanceAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-[11px] text-[#B89F90] mt-0.5">
                      <span>Balance on delivery (70%)</span>
                      <span className="tabular-nums">₹{balanceOnDelivery.toLocaleString('en-IN')}</span>
                    </div>
                    <p className="text-[10px] text-[#A98D7E] mt-1 leading-snug">
                      Advance via UPI QR confirms your baking slot. Refundable if cancelled 24+ hrs prior; non-refundable once baking starts.
                    </p>
                  </div>
                </div>

                {formError && (
                  <p className="text-xs font-semibold text-[#FF7FA9]">{formError}</p>
                )}

                {sentNotice && (
                  <p className="text-xs font-semibold text-[#5EE08D]">
                    Opening WhatsApp with Order {orderId}. Just tap Send in chat!
                  </p>
                )}

                <div className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopySummary()}
                    className="px-3.5 h-12 rounded-xl border border-[#4A3226] bg-[#281913] text-[#FFF8F1] text-xs font-semibold hover:bg-[#362219] transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    title="Copy order summary to clipboard"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-[#5EE08D]" />
                        <span className="text-[#5EE08D]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy Summary</span>
                      </>
                    )}
                  </button>

                  {isFormValid ? (
                    <a
                      href={whatsappTarget.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handlePlaceOrderClick}
                      className="flex-1 h-12 rounded-xl bg-[#25D366] text-[#0E2416] text-xs sm:text-sm font-bold hover:bg-[#1FB858] active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 whitespace-nowrap px-3"
                    >
                      <MessageCircle className="w-4 h-4 fill-current shrink-0" />
                      <span>Send on WhatsApp</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={handleValidateClick}
                      className="flex-1 h-12 rounded-xl bg-[#25D366]/65 text-[#0E2416] text-xs sm:text-sm font-bold hover:bg-[#25D366]/85 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap px-3 cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 fill-current shrink-0" />
                      <span>Send on WhatsApp</span>
                    </button>
                  )}
                </div>

                <p className="text-[10px] text-[#A98D7E] flex items-start gap-1.5 leading-snug">
                  <Info className="w-3 h-3 shrink-0 mt-0.5 text-[#F5D37F]" />
                  <span>
                    Opens WhatsApp (+91 83358 81565) with your full order pre-filled—just tap Send. Use Copy Summary anytime as a backup.
                  </span>
                </p>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
