import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, MapPin, Calendar, CreditCard, LocateFixed, AlertTriangle } from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  CartItem,
  City,
  CustomerLocation,
  DeliveryConfig,
  MbAppSettings,
  PaymentMethod,
  TimeSlot,
  UserAddress,
} from '../types';
import { HANDLING_FEE } from '../data/catalog';
import { calculateMrBakerDelivery, formatDistanceLabel } from '../lib/delivery';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  user: User;
  items: CartItem[];
  defaultCity: City;
  settings: MbAppSettings;
  deliveryConfig: DeliveryConfig;
  customerLocation: CustomerLocation | null;
  onOpenLocationPicker: () => void;
  onOrderPlaced: (orderNumber: string) => void;
  onShowToast: (msg: string) => void;
}

const SLOTS: { id: TimeSlot; hours: string }[] = [
  { id: 'Morning', hours: '9 AM – 12 PM' },
  { id: 'Afternoon', hours: '12 PM – 4 PM' },
  { id: 'Evening', hours: '4 PM – 8 PM' },
  { id: 'Midnight', hours: '11 PM – 12:15 AM' },
];

export function CheckoutModal({
  open,
  onClose,
  user,
  items,
  defaultCity,
  deliveryConfig,
  customerLocation,
  onOpenLocationPicker,
  onOrderPlaced,
  onShowToast,
}: CheckoutModalProps) {
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedAddrId, setSelectedAddrId] = useState<string>('');
  const [showNewAddr, setShowNewAddr] = useState(false);

  // Inline address fields
  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState(user.displayName || '');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState<City>(defaultCity);
  const [pincode, setPincode] = useState('');

  // Slot & Payment
  const todayIso = new Date().toISOString().split('T')[0];
  const [deliveryDate, setDeliveryDate] = useState(todayIso);
  const [timeSlot, setTimeSlot] = useState<TimeSlot>('Evening');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [placing, setPlacing] = useState(false);
  const [confirmedOrderNum, setConfirmedOrderNum] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setConfirmedOrderNum(null);
    setCity(defaultCity);
    void (async () => {
      try {
        const q = query(
          collection(db, 'user_addresses'),
          where('userId', '==', user.uid),
          limit(20),
        );
        const snap = await getDocs(q);
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<UserAddress, 'id'>),
        }));
        setAddresses(list);
        if (list.length > 0) {
          setSelectedAddrId(list[0].id);
          setCity(list[0].city);
          setShowNewAddr(false);
        } else {
          setShowNewAddr(true);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'user_addresses');
      }
    })();
  }, [open, user.uid, defaultCity]);

  // Pre-fill inline address fields whenever customer updates location picker
  useEffect(() => {
    if (!customerLocation) return;
    setCity(customerLocation.city);
    setLine1((prev) => prev || customerLocation.fullAddress.slice(0, 220));
    if (customerLocation.pincode) {
      setPincode((prev) => prev || customerLocation.pincode || '');
    }
  }, [customerLocation]);

  const selectedAddress = addresses.find((a) => a.id === selectedAddrId) || null;
  const effectiveCity: City = selectedAddress?.city || city;

  const activeCoords =
    !showNewAddr && selectedAddress && typeof selectedAddress.lat === 'number' && typeof selectedAddress.lng === 'number'
      ? { lat: selectedAddress.lat, lng: selectedAddress.lng }
      : customerLocation
        ? { lat: customerLocation.lat, lng: customerLocation.lng }
        : null;

  const deliveryCalc = activeCoords
    ? calculateMrBakerDelivery(activeCoords.lat, activeCoords.lng, deliveryConfig)
    : null;

  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const deliveryFee = deliveryCalc ? deliveryCalc.deliveryFee : 0;
  const handlingFee = HANDLING_FEE;
  const total = subtotal + deliveryFee + handlingFee;

  const handleSaveInlineAddress = async () => {
    if (!recipientName.trim() || !phone.trim() || !line1.trim() || !/^[0-9]{6}$/.test(pincode.trim())) {
      onShowToast('Please fill name, phone, street address, and 6-digit pincode.');
      return null;
    }
    try {
      const fullAddressText = `${line1.trim()}${landmark.trim() ? `, ${landmark.trim()}` : ''}, ${city} - ${pincode.trim()}`.slice(0, 420);
      const calcForSave = customerLocation
        ? calculateMrBakerDelivery(customerLocation.lat, customerLocation.lng, deliveryConfig)
        : null;

      const payload: Record<string, unknown> = {
        userId: user.uid,
        label: label.trim().slice(0, 40) || 'Home',
        recipientName: recipientName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 24),
        line1: line1.trim().slice(0, 220),
        landmark: landmark.trim().slice(0, 140),
        fullAddress: fullAddressText,
        city,
        pincode: pincode.trim(),
        isDefault: addresses.length === 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (customerLocation && calcForSave) {
        payload.lat = customerLocation.lat;
        payload.lng = customerLocation.lng;
        payload.distanceKm = calcForSave.estimatedRoadKm;
        payload.deliveryFee = calcForSave.deliveryFee;
      }

      const ref = await addDoc(collection(db, 'user_addresses'), payload);
      const created: UserAddress = {
        id: ref.id,
        userId: user.uid,
        label: payload.label as string,
        recipientName: payload.recipientName as string,
        phone: payload.phone as string,
        line1: payload.line1 as string,
        landmark: payload.landmark as string,
        fullAddress: fullAddressText,
        city,
        pincode: pincode.trim(),
        ...(customerLocation && calcForSave
          ? {
              lat: customerLocation.lat,
              lng: customerLocation.lng,
              distanceKm: calcForSave.estimatedRoadKm,
              deliveryFee: calcForSave.deliveryFee,
            }
          : {}),
        isDefault: addresses.length === 0,
      };
      setAddresses((prev) => [...prev, created]);
      setSelectedAddrId(created.id);
      setShowNewAddr(false);
      return created;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'user_addresses');
    }
  };

  const handlePlaceOrder = async () => {
    if (items.length === 0) return;
    setPlacing(true);
    try {
      let addr = selectedAddress;
      if (!addr || showNewAddr) {
        addr = await handleSaveInlineAddress();
        if (!addr) {
          setPlacing(false);
          return;
        }
      }

      const orderRef = doc(collection(db, 'mb_orders'));
      const orderNumber = `MB-${Date.now().toString().slice(-6)}`;
      const txnRef = doc(collection(db, 'mb_payment_transactions'));
      const shipmentRef = doc(collection(db, 'mb_shipments'));
      const notifRef = doc(collection(db, 'mb_notifications'));

      const batch = writeBatch(db);

      const orderCoords =
        typeof addr.lat === 'number' && typeof addr.lng === 'number'
          ? { lat: addr.lat, lng: addr.lng }
          : customerLocation
            ? { lat: customerLocation.lat, lng: customerLocation.lng }
            : null;
      const orderCalc = orderCoords
        ? calculateMrBakerDelivery(orderCoords.lat, orderCoords.lng, deliveryConfig)
        : null;
      const orderDeliveryFee = orderCalc ? orderCalc.deliveryFee : 0;
      const orderTotal = subtotal + orderDeliveryFee + handlingFee;

      const orderDocData: Record<string, unknown> = {
        orderNumber,
        userId: user.uid,
        addressId: addr.id,
        addressSummary: `${addr.line1}${addr.landmark ? `, ${addr.landmark}` : ''}, ${addr.city} - ${addr.pincode}`.slice(0, 420),
        recipientName: addr.recipientName,
        phone: addr.phone,
        city: addr.city,
        deliveryDate,
        timeSlot,
        paymentMethod,
        paymentStatus: paymentMethod === 'COD' ? 'cod_due' : 'pending',
        orderStatus: 'placed',
        subtotal,
        deliveryFee: orderDeliveryFee,
        handlingFee,
        total: orderTotal,
        itemCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (orderCoords && orderCalc) {
        orderDocData.customerLat = orderCoords.lat;
        orderDocData.customerLng = orderCoords.lng;
        orderDocData.deliveryDistanceKm = orderCalc.estimatedRoadKm;
      }

      batch.set(orderRef, orderDocData);

      items.forEach((item) => {
        const itemDoc = doc(collection(db, 'mb_order_items'));
        batch.set(itemDoc, {
          orderId: orderRef.id,
          userId: user.uid,
          productId: item.productId,
          productName: item.name.slice(0, 120),
          imageUrl: item.imageUrl.slice(0, 300),
          weight: item.weight.slice(0, 24),
          flavor: item.flavor.slice(0, 60),
          isEggless: item.isEggless,
          cakeMessage: item.cakeMessage.slice(0, 120),
          note: item.note.slice(0, 240),
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          lineTotal: item.unitPrice * item.quantity,
          createdAt: serverTimestamp(),
        });
      });

      batch.set(txnRef, {
        orderId: orderRef.id,
        userId: user.uid,
        method: paymentMethod,
        amount: orderTotal,
        currency: 'INR',
        status: paymentMethod === 'COD' ? 'pending_cod' : 'initiated',
        reference: `TXN-${orderNumber}`,
        createdAt: serverTimestamp(),
      });

      batch.set(shipmentRef, {
        orderId: orderRef.id,
        userId: user.uid,
        city: addr.city,
        deliveryDate,
        timeSlot,
        status: 'scheduled',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const deliveryNote =
        orderDeliveryFee === 0
          ? 'Free delivery'
          : `₹${orderDeliveryFee} delivery (${orderCalc?.estimatedRoadKm.toFixed(1)} km)`;

      batch.set(notifRef, {
        userId: user.uid,
        title: `Order ${orderNumber} placed`,
        body: `Scheduled for ${deliveryDate} (${timeSlot}) in ${addr.city}. ${deliveryNote} · ₹${handlingFee} handling charge.`,
        orderId: orderRef.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'mb_carts', user.uid), {
        userId: user.uid,
        items: [],
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setConfirmedOrderNum(orderNumber);
      onOrderPlaced(orderNumber);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'mb_orders');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[82] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Checkout"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#24120B]/50 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.7 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[92vh] bg-[#FFFDF9] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-[#EFE3D6] flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#3A2016]">
                {confirmedOrderNum ? 'Order Confirmed' : 'Checkout'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66483B] hover:bg-[#F3E9DD] cursor-pointer"
                aria-label="Close checkout"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmedOrderNum ? (
              <div className="p-8 text-center space-y-4">
                <CheckCircle2 className="w-14 h-14 text-[#1F7A3E] mx-auto" />
                <h3 className="font-display text-2xl font-semibold text-[#3A2016]">
                  Thank you for ordering!
                </h3>
                <p className="text-sm text-[#66483B] max-w-md mx-auto">
                  Order <strong className="text-[#3A2016] tabular-nums">{confirmedOrderNum}</strong> is confirmed for{' '}
                  <strong>{deliveryDate}</strong> ({timeSlot}) in {effectiveCity}.
                  Payable via <strong>{paymentMethod}</strong> (₹{total.toLocaleString('en-IN')}, includes{' '}
                  {deliveryFee === 0 ? 'Free delivery' : `₹${deliveryFee} delivery`} &amp; ₹{handlingFee} handling charge).
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-2 px-7 py-2.5 rounded-xl bg-[#C81D5E] text-white text-sm font-semibold hover:bg-[#A91B4E] transition-colors cursor-pointer"
                >
                  Continue Browsing
                </button>
              </div>
            ) : (
              <>
                <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
                  {/* 1. Delivery Address */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-[#3A2016]">
                        <MapPin className="w-4 h-4 text-[#C81D5E]" />
                        <span>Delivery Address</span>
                      </h3>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={onOpenLocationPicker}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#C81D5E] hover:underline cursor-pointer"
                        >
                          <LocateFixed className="w-3.5 h-3.5" />
                          <span>{activeCoords ? 'Change Pin' : 'Detect My Location'}</span>
                        </button>
                        {addresses.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowNewAddr((v) => !v)}
                            className="text-xs font-semibold text-[#3A2016] hover:underline cursor-pointer"
                          >
                            {showNewAddr ? 'Saved' : '+ New'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Live Distance & Delivery Charge Status */}
                    {deliveryCalc ? (
                      <div
                        className={`rounded-xl px-3.5 py-2.5 border text-xs flex items-start gap-2 ${
                          deliveryCalc.isOutsideServiceZone
                            ? 'bg-[#FFF0F0] border-[#F2C2C2] text-[#8B2635]'
                            : deliveryCalc.isFreeDelivery
                              ? 'bg-[#F0FAF3] border-[#BDE5C8] text-[#1F7A3E]'
                              : 'bg-[#FAF4EC] border-[#E5D5C4] text-[#3A2016]'
                        }`}
                      >
                        {deliveryCalc.isOutsideServiceZone ? (
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B42318]" />
                        ) : (
                          <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {formatDistanceLabel(
                              deliveryCalc.estimatedRoadKm,
                              deliveryCalc.deliveryFee,
                              deliveryConfig.freeDeliveryRadiusKm,
                            )}
                          </p>
                          {deliveryCalc.isOutsideServiceZone && (
                            <p className="text-[11px] mt-0.5">
                              Outside our standard {deliveryConfig.maxServiceableRadiusKm} km service zone. We recommend calling us to confirm delivery.
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenLocationPicker}
                        className="w-full rounded-xl border border-dashed border-[#C81D5E]/50 bg-[#FAF4EC] px-3.5 py-2.5 text-left text-xs font-medium text-[#C81D5E] flex items-center justify-between gap-2 hover:bg-[#F3E9DD] transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <LocateFixed className="w-4 h-4 shrink-0" />
                          <span>Detect my location to calculate exact delivery charge</span>
                        </span>
                        <span className="font-semibold shrink-0">Tap</span>
                      </button>
                    )}

                    {!showNewAddr && addresses.length > 0 ? (
                      <div className="space-y-2">
                        {addresses.map((addr) => {
                          const addrCalc =
                            typeof addr.lat === 'number' && typeof addr.lng === 'number'
                              ? calculateMrBakerDelivery(addr.lat, addr.lng, deliveryConfig)
                              : null;
                          return (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => {
                                setSelectedAddrId(addr.id);
                                setCity(addr.city);
                              }}
                              className={`w-full text-left rounded-2xl p-3.5 border transition-all cursor-pointer ${
                                selectedAddrId === addr.id
                                  ? 'border-[#C81D5E] bg-[#FAF4EC]'
                                  : 'border-[#EFE3D6] bg-white hover:border-[#C81D5E]/40'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-[#C81D5E]">
                                  {addr.label} · {addr.city}
                                </p>
                                {addrCalc && (
                                  <span
                                    className={`text-[11px] font-bold ${
                                      addrCalc.isFreeDelivery ? 'text-[#1F7A3E]' : 'text-[#3A2016]'
                                    }`}
                                  >
                                    {addrCalc.estimatedRoadKm.toFixed(1)} km ·{' '}
                                    {addrCalc.isFreeDelivery ? 'Free' : `₹${addrCalc.deliveryFee}`}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm font-semibold text-[#3A2016]">
                                {addr.recipientName} · <span className="font-normal tabular-nums">{addr.phone}</span>
                              </p>
                              <p className="text-xs text-[#66483B] mt-0.5">
                                {addr.line1}
                                {addr.landmark ? `, ${addr.landmark}` : ''} — {addr.pincode}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#EFE3D6] bg-[#FAF4EC] p-4 space-y-2.5">
                        <div className="grid grid-cols-2 gap-2.5">
                          <input
                            value={label}
                            onChange={(e) => setLabel(e.target.value)}
                            placeholder="Label (Home / Office)"
                            maxLength={40}
                            className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                          />
                          <select
                            value={city}
                            onChange={(e) => setCity(e.target.value as City)}
                            className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                          >
                            <option value="Howrah">Howrah</option>
                            <option value="Kolkata">Kolkata</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            value={recipientName}
                            onChange={(e) => setRecipientName(e.target.value)}
                            placeholder="Recipient name *"
                            maxLength={120}
                            className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                          />
                          <input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Phone number *"
                            maxLength={24}
                            className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <input
                          value={line1}
                          onChange={(e) => setLine1(e.target.value)}
                          placeholder="House / Flat, Street, Locality *"
                          maxLength={220}
                          className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2.5">
                          <input
                            value={landmark}
                            onChange={(e) => setLandmark(e.target.value)}
                            placeholder="Landmark (optional)"
                            maxLength={140}
                            className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                          />
                          <input
                            value={pincode}
                            onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="Pincode (6 digits) *"
                            maxLength={6}
                            className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs tabular-nums"
                          />
                        </div>
                      </div>
                    )}
                  </section>

                  {/* 2. Date & Slot */}
                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#3A2016]">
                      <Calendar className="w-4 h-4 text-[#C81D5E]" />
                      <span>Delivery Date &amp; Time Slot</span>
                    </h3>
                    <input
                      type="date"
                      min={todayIso}
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className="w-full sm:w-56 rounded-xl border border-[#E5D5C4] bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-[#C81D5E]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      {SLOTS.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setTimeSlot(slot.id)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            timeSlot === slot.id
                              ? 'border-[#C81D5E] bg-[#FAF4EC]'
                              : 'border-[#EFE3D6] bg-white hover:border-[#C81D5E]/40'
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#3A2016]">
                            {slot.id}
                          </p>
                          <p className="text-[11px] text-[#66483B]">{slot.hours}</p>
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* 3. Payment Method */}
                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-[#3A2016]">
                      <CreditCard className="w-4 h-4 text-[#C81D5E]" />
                      <span>Payment Method</span>
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {(['UPI', 'Online', 'COD'] as PaymentMethod[]).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                            paymentMethod === method
                              ? 'bg-[#3A2016] text-white border-[#3A2016]'
                              : 'bg-white text-[#3A2016] border-[#E5D5C4] hover:border-[#C81D5E]/40'
                          }`}
                        >
                          {method}
                        </button>
                      ))}
                    </div>
                  </section>
                </div>

                {/* Sticky Summary Footer */}
                <div className="px-5 sm:px-6 py-4 border-t border-[#EFE3D6] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                  <div className="text-xs text-[#66483B]">
                    <p className="tabular-nums">
                      Subtotal ₹{subtotal.toLocaleString('en-IN')} · Delivery{' '}
                      {deliveryFee === 0 ? 'Free' : `₹${deliveryFee}`}
                      {deliveryCalc ? ` (${deliveryCalc.estimatedRoadKm.toFixed(1)} km)` : ''} · Handling ₹{handlingFee}
                    </p>
                    <p className="text-lg font-bold text-[#3A2016] tabular-nums">
                      Total ₹{total.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={placing}
                    onClick={handlePlaceOrder}
                    className="h-12 px-8 rounded-xl bg-[#C81D5E] text-white text-sm font-semibold hover:bg-[#A91B4E] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {placing ? 'Placing order...' : `Place Order · ₹${total.toLocaleString('en-IN')}`}
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
