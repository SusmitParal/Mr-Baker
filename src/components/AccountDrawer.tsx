import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Package,
  MapPin,
  Bell,
  Plus,
  Trash2,
  LogOut,
  Database,
  Check,
  LocateFixed,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  City,
  CustomerLocation,
  DeliveryConfig,
  MbNotification,
  MbOrder,
  MbOrderItem,
  UserAddress,
} from '../types';
import {
  ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  DEFAULT_APP_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
} from '../data/catalog';
import { calculateMrBakerDelivery, DEFAULT_DELIVERY_CONFIG } from '../lib/delivery';

interface AccountDrawerProps {
  open: boolean;
  initialTab: 'orders' | 'addresses' | 'notifications';
  onClose: () => void;
  user: User | null;
  defaultCity: City;
  deliveryConfig: DeliveryConfig;
  customerLocation: CustomerLocation | null;
  onOpenLocationPicker: () => void;
  onSignOut: () => void;
  onShowToast: (msg: string) => void;
}

export function AccountDrawer({
  open,
  initialTab,
  onClose,
  user,
  defaultCity,
  deliveryConfig,
  customerLocation,
  onOpenLocationPicker,
  onSignOut,
  onShowToast,
}: AccountDrawerProps) {
  const [tab, setTab] = useState<'orders' | 'addresses' | 'notifications'>(initialTab);
  const [orders, setOrders] = useState<MbOrder[]>([]);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, MbOrderItem[]>>({});
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [notifications, setNotifications] = useState<MbNotification[]>([]);
  const [loading, setLoading] = useState(false);

  // Address form
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState<City>(defaultCity);
  const [pincode, setPincode] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const isAdminUser =
    !!user && user.email === ADMIN_EMAIL && user.emailVerified;

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!open || !user) return;
    setRecipientName((prev) => prev || user.displayName || '');
    void loadTabData(tab);
  }, [open, user, tab]);

  const loadTabData = async (activeTab: 'orders' | 'addresses' | 'notifications') => {
    if (!user) return;
    setLoading(true);
    try {
      if (activeTab === 'orders') {
        const q = query(
          collection(db, 'mb_orders'),
          where('userId', '==', user.uid),
          limit(30),
        );
        const snap = await getDocs(q);
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MbOrder, 'id'>) }))
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setOrders(list);
      } else if (activeTab === 'addresses') {
        const q = query(
          collection(db, 'user_addresses'),
          where('userId', '==', user.uid),
          limit(20),
        );
        const snap = await getDocs(q);
        setAddresses(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserAddress, 'id'>) })),
        );
      } else {
        const q = query(
          collection(db, 'mb_notifications'),
          where('userId', '==', user.uid),
          limit(30),
        );
        const snap = await getDocs(q);
        setNotifications(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<MbNotification, 'id'>) }))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, activeTab === 'addresses' ? 'user_addresses' : `mb_${activeTab}`);
    } finally {
      setLoading(false);
    }
  };

  const toggleOrderDetails = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (!orderItemsMap[orderId] && user) {
      try {
        const q = query(
          collection(db, 'mb_order_items'),
          where('userId', '==', user.uid),
          where('orderId', '==', orderId),
          limit(30),
        );
        const snap = await getDocs(q);
        setOrderItemsMap((prev) => ({
          ...prev,
          [orderId]: snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MbOrderItem, 'id'>),
          })),
        }));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'mb_order_items');
      }
    }
  };

  const cancelOrder = async (order: MbOrder) => {
    try {
      await updateDoc(doc(db, 'mb_orders', order.id), {
        orderStatus: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, orderStatus: 'cancelled' } : o)),
      );
      onShowToast(`Order ${order.orderNumber} cancelled.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `mb_orders/${order.id}`);
    }
  };

  const saveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!/^[0-9]{6}$/.test(pincode.trim())) {
      onShowToast('Please enter a valid 6-digit pincode.');
      return;
    }
    setSavingAddr(true);
    try {
      const calc = customerLocation
        ? calculateMrBakerDelivery(customerLocation.lat, customerLocation.lng, deliveryConfig)
        : null;
      const fullAddressText = `${line1.trim()}${landmark.trim() ? `, ${landmark.trim()}` : ''}, ${city} - ${pincode.trim()}`.slice(0, 420);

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
      if (customerLocation && calc) {
        payload.lat = customerLocation.lat;
        payload.lng = customerLocation.lng;
        payload.distanceKm = calc.estimatedRoadKm;
        payload.deliveryFee = calc.deliveryFee;
      }

      const ref = await addDoc(collection(db, 'user_addresses'), payload);
      setAddresses((prev) => [
        ...prev,
        {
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
          ...(customerLocation && calc
            ? {
                lat: customerLocation.lat,
                lng: customerLocation.lng,
                distanceKm: calc.estimatedRoadKm,
                deliveryFee: calc.deliveryFee,
              }
            : {}),
          isDefault: addresses.length === 0,
        },
      ]);
      setShowAddressForm(false);
      setLine1('');
      setLandmark('');
      setPincode('');
      onShowToast('Delivery address saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'user_addresses');
    } finally {
      setSavingAddr(false);
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'user_addresses', id));
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      onShowToast('Address removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `user_addresses/${id}`);
    }
  };

  const markNotificationRead = async (n: MbNotification) => {
    if (n.isRead) return;
    try {
      await updateDoc(doc(db, 'mb_notifications', n.id), { isRead: true });
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `mb_notifications/${n.id}`);
    }
  };

  const seedStorefrontCatalog = async () => {
    if (!isAdminUser || !user) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      INITIAL_CATEGORIES.forEach((cat) => {
        const { id, ...data } = cat;
        batch.set(doc(db, 'mb_categories', id), data);
      });
      INITIAL_PRODUCTS.forEach((prod) => {
        const { id, ...data } = prod;
        batch.set(doc(db, 'mb_products', id), data);
      });
      INITIAL_REVIEWS.forEach((rev) => {
        const { id, dateLabel: _dl, ...data } = rev;
        batch.set(doc(db, 'mb_reviews', id), {
          ...data,
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
      });
      batch.set(doc(db, 'mb_app_settings', 'store'), DEFAULT_APP_SETTINGS);
      batch.set(doc(db, 'mb_app_settings', 'delivery_config'), DEFAULT_DELIVERY_CONFIG);
      await batch.commit();
      onShowToast('Mr. Baker catalog & delivery rules synced to Firestore!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'mb_products');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <AnimatePresence>
      {open && user && (
        <div
          className="fixed inset-0 z-[78] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Account and orders"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#24120B]/45 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full max-w-md h-full bg-[#FFFDF9] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#EFE3D6] flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-semibold text-[#3A2016] truncate">
                  {user.displayName || 'My Account'}
                </h2>
                <p className="text-xs text-[#66483B] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66483B] hover:bg-[#F3E9DD] cursor-pointer"
                aria-label="Close account drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="px-5 pt-3 pb-2 border-b border-[#EFE3D6] grid grid-cols-3 gap-1.5">
              {[
                { id: 'orders' as const, label: 'Orders', icon: Package },
                { id: 'addresses' as const, label: 'Addresses', icon: MapPin },
                { id: 'notifications' as const, label: 'Updates', icon: Bell },
              ].map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#3A2016] text-white'
                        : 'bg-[#FAF4EC] text-[#66483B] hover:text-[#3A2016]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loading ? (
                <p className="text-sm text-[#66483B] text-center py-8">Loading...</p>
              ) : tab === 'orders' ? (
                orders.length === 0 ? (
                  <div className="text-center py-10">
                    <Package className="w-10 h-10 text-[#C81D5E]/60 mx-auto mb-3" />
                    <p className="font-display text-lg font-semibold text-[#3A2016]">
                      No orders yet
                    </p>
                    <p className="mt-1 text-xs text-[#66483B]">
                      Your Howrah &amp; Kolkata bakery orders will appear here.
                    </p>
                  </div>
                ) : (
                  orders.map((order) => {
                    const isExpanded = expandedOrderId === order.id;
                    const items = orderItemsMap[order.id] || [];
                    return (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-[#EFE3D6] bg-white p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#3A2016] tabular-nums">
                              {order.orderNumber}
                            </p>
                            <p className="text-[11px] text-[#66483B]">
                              {order.city} · {order.deliveryDate} · {order.timeSlot}
                            </p>
                          </div>
                          <span className="text-xs font-semibold capitalize text-[#C81D5E]">
                            {order.orderStatus.replace(/_/g, ' ')}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-xs text-[#66483B]">
                          <span>
                            {order.itemCount} item{order.itemCount === 1 ? '' : 's'} · {order.paymentMethod}
                          </span>
                          <span className="text-sm font-bold text-[#3A2016] tabular-nums">
                            ₹{order.total}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => toggleOrderDetails(order.id)}
                            className="text-xs font-semibold text-[#C81D5E] hover:underline cursor-pointer"
                          >
                            {isExpanded ? 'Hide items' : 'View items'}
                          </button>
                          {(order.orderStatus === 'placed' || order.orderStatus === 'confirmed') && (
                            <button
                              type="button"
                              onClick={() => cancelOrder(order)}
                              className="text-xs font-medium text-[#66483B] hover:text-[#8B2635] cursor-pointer"
                            >
                              Cancel order
                            </button>
                          )}
                        </div>

                        {isExpanded && (
                          <div className="pt-2.5 mt-1 border-t border-[#EFE3D6] space-y-2">
                            {items.map((item) => (
                              <div key={item.id} className="flex justify-between text-xs text-[#66483B]">
                                <span className="truncate pr-2">
                                  {item.quantity}× {item.productName} ({item.weight || 'Std'})
                                </span>
                                <span className="tabular-nums shrink-0">₹{item.lineTotal}</span>
                              </div>
                            ))}
                            <div className="flex justify-between text-[11px] text-[#66483B] pt-1 border-t border-[#F3E9DD]">
                              <span>
                                Delivery
                                {typeof order.deliveryDistanceKm === 'number'
                                  ? ` (${order.deliveryDistanceKm.toFixed(1)} km)`
                                  : ''}
                              </span>
                              {(order.deliveryFee ?? 0) === 0 ? (
                                <span className="text-[#1F7A3E] font-medium">Free</span>
                              ) : (
                                <span className="tabular-nums font-medium text-[#3A2016]">
                                  ₹{order.deliveryFee}
                                </span>
                              )}
                            </div>
                            <div className="flex justify-between text-[11px] text-[#66483B]">
                              <span>Handling charge</span>
                              <span className="tabular-nums">₹{order.handlingFee ?? 20}</span>
                            </div>
                            <p className="text-[11px] text-[#8A7163] pt-1">
                              {order.addressSummary}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })
                )
              ) : tab === 'addresses' ? (
                <div className="space-y-3">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="rounded-2xl border border-[#EFE3D6] bg-white p-4 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#C81D5E]">
                          {addr.label} · {addr.city}
                          {typeof addr.distanceKm === 'number' && (
                            <span className="ml-1.5 font-bold text-[#3A2016]">
                              ({addr.distanceKm.toFixed(1)} km ·{' '}
                              {(addr.deliveryFee ?? 0) === 0 ? 'Free' : `₹${addr.deliveryFee}`})
                            </span>
                          )}
                        </p>
                        <p className="text-sm font-semibold text-[#3A2016] mt-0.5">
                          {addr.recipientName}
                        </p>
                        <p className="text-xs text-[#66483B] mt-0.5 leading-relaxed">
                          {addr.line1}
                          {addr.landmark ? `, ${addr.landmark}` : ''} — {addr.pincode}
                        </p>
                        <p className="text-[11px] text-[#66483B] tabular-nums mt-0.5">
                          {addr.phone}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteAddress(addr.id)}
                        className="p-2 rounded-lg text-[#9C8476] hover:text-[#8B2635] hover:bg-[#FAF4EC] cursor-pointer"
                        aria-label="Delete address"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  {showAddressForm ? (
                    <form
                      onSubmit={saveAddress}
                      className="rounded-2xl border border-[#EFE3D6] bg-[#FAF4EC] p-4 space-y-2.5"
                    >
                      <button
                        type="button"
                        onClick={onOpenLocationPicker}
                        className="w-full py-2 rounded-xl border border-[#C81D5E]/40 bg-white text-[11px] font-semibold text-[#C81D5E] flex items-center justify-center gap-1.5 hover:bg-[#FFFDF9] cursor-pointer"
                      >
                        <LocateFixed className="w-3.5 h-3.5" />
                        <span>
                          {customerLocation?.source === 'gps'
                            ? `${customerLocation.label} (${customerLocation.distanceKm.toFixed(1)} km · ${customerLocation.isFreeDelivery ? 'Free' : `₹${customerLocation.deliveryFee}`}) — Refresh Live GPS`
                            : 'Detect Live GPS Location'}
                        </span>
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          value={label}
                          onChange={(e) => setLabel(e.target.value)}
                          placeholder="Label (Home/Work)"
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
                      <input
                        required
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="Recipient name"
                        maxLength={120}
                        className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                      />
                      <input
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="Mobile number"
                        maxLength={24}
                        className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                      />
                      <input
                        required
                        value={line1}
                        onChange={(e) => setLine1(e.target.value)}
                        placeholder="Flat / House no., street, locality"
                        maxLength={220}
                        className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                          placeholder="Landmark (optional)"
                          maxLength={140}
                          className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                        />
                        <input
                          required
                          pattern="[0-9]{6}"
                          maxLength={6}
                          value={pincode}
                          onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="Pincode (6 digits)"
                          className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs tabular-nums"
                        />
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={savingAddr}
                          className="flex-1 py-2 rounded-xl bg-[#C81D5E] text-white text-xs font-semibold cursor-pointer"
                        >
                          {savingAddr ? 'Saving...' : 'Save Address'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAddressForm(false)}
                          className="px-4 py-2 rounded-xl bg-white border border-[#E5D5C4] text-xs font-medium text-[#66483B] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(true)}
                      className="w-full py-2.5 rounded-xl border border-dashed border-[#C81D5E]/50 text-[#C81D5E] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#FAF4EC] transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Delivery Address</span>
                    </button>
                  )}
                </div>
              ) : notifications.length === 0 ? (
                <p className="text-center text-sm text-[#66483B] py-10">
                  No updates yet. Order notifications will show up here.
                </p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markNotificationRead(n)}
                    className={`w-full text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
                      n.isRead
                        ? 'bg-white border-[#EFE3D6]'
                        : 'bg-[#FAF4EC] border-[#C81D5E]/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#3A2016]">{n.title}</p>
                      {n.isRead && <Check className="w-3.5 h-3.5 text-[#1F7A3E] shrink-0" />}
                    </div>
                    <p className="mt-1 text-xs text-[#66483B] leading-relaxed">{n.body}</p>
                  </button>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[#EFE3D6] bg-white space-y-2">
              {isAdminUser && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={seedStorefrontCatalog}
                  className="w-full py-2 rounded-xl border border-[#D4A017]/50 bg-[#FAF4EC] text-xs font-semibold text-[#3A2016] flex items-center justify-center gap-2 hover:bg-[#F3E9DD] cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5 text-[#D4A017]" />
                  <span>{seeding ? 'Syncing catalog...' : 'Sync Menu to Firestore (Admin)'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="w-full py-2.5 rounded-xl bg-[#FAF4EC] text-[#3A2016] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#F3E9DD] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
