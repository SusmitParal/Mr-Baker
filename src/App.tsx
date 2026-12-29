import { useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, motion, AnimatePresence } from 'framer-motion';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  addDoc,
} from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Star, CheckCircle2, MapPin } from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  logoutUser,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  DEFAULT_APP_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  OCCASIONS,
} from './data/catalog';
import type {
  CartItem,
  City,
  CustomerLocation,
  DeliveryConfig,
  MbAppSettings,
  MbCategory,
  MbProduct,
  MbReview,
  WeightOption,
} from './types';
import {
  calculateMrBakerDelivery,
  DEFAULT_DELIVERY_CONFIG,
  formatShortDistance,
  sanitizeDeliveryConfig,
} from './lib/delivery';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroCarousel } from './components/HeroCarousel';
import { ProductCard } from './components/ProductCard';
import { MenuDrawer } from './components/MenuDrawer';
import { ProductQuickView } from './components/ProductQuickView';
import { CustomCakeNotification } from './components/CustomCakeNotification';
import { SplashScreen } from './components/SplashScreen';
import { CartDrawer } from './components/CartDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { ContactModal } from './components/ContactModal';
import { AuthModal } from './components/AuthModal';
import { AccountDrawer } from './components/AccountDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { LocationPickerModal } from './components/LocationPickerModal';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SafeImage } from './components/SafeImage';

const CART_STORAGE_KEY = 'mb_guest_cart_v1';
const CITY_STORAGE_KEY = 'mb_city_v1';
const LOCATION_STORAGE_KEY = 'mb_customer_location_v1';

function readStoredLocation(): CustomerLocation | null {
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomerLocation>;
    if (
      typeof parsed.lat !== 'number' ||
      typeof parsed.lng !== 'number' ||
      !Number.isFinite(parsed.lat) ||
      !Number.isFinite(parsed.lng)
    ) {
      return null;
    }
    if (parsed.source !== 'gps') {
      return null;
    }
    const calc = calculateMrBakerDelivery(parsed.lat, parsed.lng, DEFAULT_DELIVERY_CONFIG);
    return {
      label: typeof parsed.label === 'string' && parsed.label ? parsed.label : 'Live GPS location',
      fullAddress: typeof parsed.fullAddress === 'string' ? parsed.fullAddress : '',
      city: parsed.city === 'Kolkata' ? 'Kolkata' : 'Howrah',
      pincode: typeof parsed.pincode === 'string' ? parsed.pincode : undefined,
      lat: parsed.lat,
      lng: parsed.lng,
      distanceKm: calc.estimatedRoadKm,
      deliveryFee: calc.deliveryFee,
      isFreeDelivery: calc.isFreeDelivery,
      isOutsideServiceZone: calc.isOutsideServiceZone,
      source: 'gps',
      accuracyMeters:
        typeof parsed.accuracyMeters === 'number' && Number.isFinite(parsed.accuracyMeters)
          ? parsed.accuracyMeters
          : undefined,
      detectedAt:
        typeof parsed.detectedAt === 'number' && Number.isFinite(parsed.detectedAt)
          ? parsed.detectedAt
          : undefined,
    };
  } catch {
    return null;
  }
}

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(INITIAL_PRODUCTS.map((p) => p.id));
    return parsed
      .filter((item) => item && typeof item.productId === 'string' && validIds.has(item.productId))
      .slice(0, 30);
  } catch {
    return [];
  }
}

function readStoredCity(): City {
  try {
    const raw = window.localStorage.getItem(CITY_STORAGE_KEY);
    return raw === 'Kolkata' ? 'Kolkata' : 'Howrah';
  } catch {
    return 'Howrah';
  }
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [selectedCity, setSelectedCity] = useState<City>(() => readStoredCity());
  const [deliveryConfig, setDeliveryConfig] = useState<DeliveryConfig>(DEFAULT_DELIVERY_CONFIG);
  const [customerLocation, setCustomerLocation] = useState<CustomerLocation | null>(() =>
    readStoredLocation(),
  );
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);

  const [settings, setSettings] = useState<MbAppSettings>(DEFAULT_APP_SETTINGS);
  const [categories, setCategories] = useState<MbCategory[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<MbProduct[]>(INITIAL_PRODUCTS);
  const [reviews, setReviews] = useState<MbReview[]>(INITIAL_REVIEWS);

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [activeOccasion, setActiveOccasion] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => readStoredCart());
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<'orders' | 'addresses' | 'notifications'>('orders');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = useState(false);

  const [quickView, setQuickView] = useState<{
    product: MbProduct;
    weight?: WeightOption;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const catalogRef = useRef<HTMLElement | null>(null);
  const cartSyncTimerRef = useRef<number | null>(null);

  // Review form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [revProduct, setRevProduct] = useState('Rich Choco Truffle');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  };

  // Startup connection check & public storefront reads
  useEffect(() => {
    void testConnection();
    void (async () => {
      try {
        const [catSnap, prodSnap, revSnap, settingsSnap, deliveryConfigSnap] = await Promise.all([
          getDocs(query(collection(db, 'mb_categories'), orderBy('sortOrder'), limit(20))),
          getDocs(query(collection(db, 'mb_products'), limit(60))),
          getDocs(query(collection(db, 'mb_reviews'), limit(20))),
          getDoc(doc(db, 'mb_app_settings', 'store')),
          getDoc(doc(db, 'mb_app_settings', 'delivery_config')),
        ]);

        if (!catSnap.empty) {
          setCategories(
            catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MbCategory, 'id'>) })),
          );
        }
        if (!prodSnap.empty) {
          const firestoreProducts = prodSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MbProduct, 'id'>),
          }));
          const existingIds = new Set(firestoreProducts.map((p) => p.id));
          const newLocalProducts = INITIAL_PRODUCTS.filter((p) => !existingIds.has(p.id));
          setProducts([...firestoreProducts, ...newLocalProducts]);
        }
        if (!revSnap.empty) {
          setReviews(
            revSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<MbReview, 'id'>),
              dateLabel: 'Verified order',
            })),
          );
        }
        if (settingsSnap.exists()) {
          setSettings({
            ...DEFAULT_APP_SETTINGS,
            ...(settingsSnap.data() as Partial<MbAppSettings>),
          });
        }
        if (deliveryConfigSnap.exists()) {
          const nextConfig = sanitizeDeliveryConfig(
            deliveryConfigSnap.data() as Partial<DeliveryConfig>,
          );
          setDeliveryConfig(nextConfig);
          setCustomerLocation((prev) => {
            if (!prev) return prev;
            const calc = calculateMrBakerDelivery(prev.lat, prev.lng, nextConfig);
            return {
              ...prev,
              distanceKm: calc.estimatedRoadKm,
              deliveryFee: calc.deliveryFee,
              isFreeDelivery: calc.isFreeDelivery,
              isOutsideServiceZone: calc.isOutsideServiceZone,
            };
          });
        }
      } catch (err) {
        // Keep bundled catalog visible gracefully if store hasn't been seeded yet
        console.info('Using bundled Mr. Baker catalog:', err);
      }
    })();
  }, []);

  // Auth listener & user profile/cart sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          const userRef = doc(db, 'users', nextUser.uid);
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            await setDoc(userRef, {
              uid: nextUser.uid,
              displayName: (nextUser.displayName || nextUser.email?.split('@')[0] || 'Mr. Baker Guest').slice(0, 120),
              email: (nextUser.email || '').slice(0, 180),
              preferredCity: selectedCity,
              ...(nextUser.photoURL ? { photoURL: nextUser.photoURL.slice(0, 500) } : {}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            const pref = userSnap.data()?.preferredCity;
            if (pref === 'Howrah' || pref === 'Kolkata') {
              setSelectedCity(pref);
            }
          }

          const cartRef = doc(db, 'mb_carts', nextUser.uid);
          const cartSnap = await getDoc(cartRef);
          const remoteItems = (cartSnap.exists() ? cartSnap.data()?.items : []) as CartItem[];
          const localItems = readStoredCart();

          if (localItems.length > 0 && (!remoteItems || remoteItems.length === 0)) {
            setCart(localItems);
            await setDoc(cartRef, {
              userId: nextUser.uid,
              items: localItems.slice(0, 30),
              updatedAt: serverTimestamp(),
            });
          } else if (Array.isArray(remoteItems) && remoteItems.length > 0) {
            setCart(remoteItems.slice(0, 30));
          }
        } catch (err) {
          console.error('Auth profile/cart sync error:', err);
        }
      }
    });
    return unsub;
  }, []);

  // Persist city preference
  useEffect(() => {
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, selectedCity);
    } catch {
      // ignore storage errors
    }
  }, [selectedCity]);

  // Persist detected customer location
  useEffect(() => {
    try {
      if (customerLocation) {
        window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(customerLocation));
      }
    } catch {
      // ignore storage errors
    }
  }, [customerLocation]);

  // Persist guest cart in localStorage & debounce remote cart sync (>= 1s)
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart.slice(0, 30)));
    } catch {
      // ignore
    }

    if (!authReady || !user) return;
    if (cartSyncTimerRef.current) window.clearTimeout(cartSyncTimerRef.current);
    cartSyncTimerRef.current = window.setTimeout(() => {
      void (async () => {
        try {
          await setDoc(doc(db, 'mb_carts', user.uid), {
            userId: user.uid,
            items: cart.slice(0, 30),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Cart sync warning:', err);
        }
      })();
    }, 1000);

    return () => {
      if (cartSyncTimerRef.current) window.clearTimeout(cartSyncTimerRef.current);
    };
  }, [cart, user, authReady]);

  const handleConfirmLocation = (loc: CustomerLocation) => {
    setCustomerLocation(loc);
    setSelectedCity(loc.city);
    showToast(
      loc.isFreeDelivery
        ? `${loc.label}: ${loc.distanceKm.toFixed(1)} km — Free Delivery`
        : `${loc.label}: ${loc.distanceKm.toFixed(1)} km — ₹${loc.deliveryFee} delivery`,
    );
    if (user) {
      void updateDoc(doc(db, 'users', user.uid), {
        preferredCity: loc.city,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleSelectCity = (city: City) => {
    setSelectedCity(city);
    showToast(`Delivering fresh to ${city}`);
    if (user) {
      void updateDoc(doc(db, 'users', user.uid), {
        preferredCity: city,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const scrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePickCategory = (slug: string) => {
    setActiveCategory(slug);
    setActiveOccasion(null);
    window.setTimeout(scrollToCatalog, 50);
  };

  const handlePickOccasion = (occasionId: string) => {
    setActiveOccasion((prev) => (prev === occasionId ? null : occasionId));
    setActiveCategory('all');
    window.setTimeout(scrollToCatalog, 50);
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (activeCategory === 'all' && !activeOccasion && p.categorySlug === 'party-addons') {
        return false;
      }
      if (activeCategory !== 'all' && p.categorySlug !== activeCategory) return false;
      if (activeOccasion && !p.occasionTags.includes(activeOccasion)) return false;
      return true;
    });
  }, [products, activeCategory, activeOccasion]);

  const partyAddons = useMemo(
    () => products.filter((p) => p.categorySlug === 'party-addons'),
    [products],
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const addItemToCart = (payload: {
    product: MbProduct;
    weight: WeightOption;
    flavor: string;
    frostingColor?: string;
    isEggless: boolean;
    cakeMessage: string;
    note: string;
    quantity: number;
  }) => {
    const colorKey = payload.frostingColor || '';
    const key = [
      payload.product.id,
      payload.weight.label,
      payload.flavor,
      colorKey,
      payload.isEggless ? 'eggless' : 'classic',
      payload.cakeMessage,
      payload.note,
    ].join('|');

    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(20, next[idx].quantity + payload.quantity),
        };
        return next;
      }
      if (prev.length >= 30) {
        showToast('Maximum 30 distinct items per bag.');
        return prev;
      }
      return [
        ...prev,
        {
          key,
          productId: payload.product.id,
          name: payload.product.name,
          imageUrl: payload.product.imageUrl,
          weight: payload.weight.label,
          flavor: payload.flavor,
          ...(payload.frostingColor ? { frostingColor: payload.frostingColor } : {}),
          isEggless: payload.isEggless,
          cakeMessage: payload.cakeMessage,
          note: payload.note,
          unitPrice: payload.weight.price,
          quantity: payload.quantity,
        },
      ];
    });
    const isAddon = payload.product.categorySlug === 'party-addons';
    const colorSuffix = payload.frostingColor ? `, ${payload.frostingColor}` : '';
    showToast(
      isAddon
        ? `Added ${payload.product.name} (${payload.flavor})`
        : `Added ${payload.product.name} (${payload.flavor}${colorSuffix}, ${payload.isEggless ? 'Eggless' : 'With Egg'})`,
    );
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleProceedCheckout = () => {
    setCartOpen(false);
    if (!user) {
      setPendingCheckoutAfterAuth(true);
      setAuthOpen(true);
      showToast('Please sign in to place your order.');
      return;
    }
    setCheckoutOpen(true);
  };

  const handleMenuNavigate = (target: {
    type: 'home' | 'all' | 'category' | 'orders' | 'addresses' | 'contact' | 'auth';
    category?: string;
  }) => {
    if (target.type === 'home') {
      setActiveCategory('all');
      setActiveOccasion(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (target.type === 'all') {
      handlePickCategory('all');
    } else if (target.type === 'category' && target.category) {
      handlePickCategory(target.category);
    } else if (target.type === 'orders') {
      if (!user) {
        setAuthOpen(true);
      } else {
        setAccountTab('orders');
        setAccountOpen(true);
      }
    } else if (target.type === 'addresses') {
      if (!user) {
        setAuthOpen(true);
      } else {
        setAccountTab('addresses');
        setAccountOpen(true);
      }
    } else if (target.type === 'contact') {
      setContactOpen(true);
    } else if (target.type === 'auth') {
      setAuthOpen(true);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthOpen(true);
      return;
    }
    const cleanComment = revComment.trim().slice(0, 500);
    if (!cleanComment) return;
    setSubmittingRev(true);
    try {
      const payload = {
        userId: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'Mr. Baker Customer').slice(0, 80),
        city: selectedCity,
        productName: revProduct.slice(0, 120),
        rating: revRating,
        comment: cleanComment,
        createdAt: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'mb_reviews'), payload);
      setReviews((prev) => [
        {
          id: ref.id,
          userId: payload.userId,
          authorName: payload.authorName,
          city: payload.city,
          productName: payload.productName,
          rating: payload.rating,
          comment: payload.comment,
          dateLabel: 'Just now',
        },
        ...prev,
      ]);
      setRevComment('');
      setShowReviewForm(false);
      showToast('Thank you for sharing your review!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'mb_reviews');
    } finally {
      setSubmittingRev(false);
    }
  };

  const userInitial = user?.displayName
    ? user.displayName.charAt(0).toUpperCase()
    : user?.email
      ? user.email.charAt(0).toUpperCase()
      : undefined;

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen flex flex-col bg-[#FFFDF9] text-[#3A2016]">
          {/* Slim non-sticky announcement bar */}
          <div className="bg-[#3A2016] text-[#FAF0E6] text-[11px] sm:text-xs py-1.5 px-4 text-center">
            <span className="inline-flex items-center gap-1.5">
              <span>{settings.announcementText}</span>
            </span>
          </div>

          <Header
            selectedCity={selectedCity}
            customerLocation={customerLocation}
            onOpenLocationPicker={() => setLocationPickerOpen(true)}
            onOpenMenu={() => setMenuOpen(true)}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenAccount={() => {
              if (!user) {
                setAuthOpen(true);
              } else {
                setAccountTab('orders');
                setAccountOpen(true);
              }
            }}
            onOpenCart={() => setCartOpen(true)}
            onGoHome={() => {
              setActiveCategory('all');
              setActiveOccasion(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            cartCount={cartCount}
            userPhotoURL={user?.photoURL || undefined}
            userInitial={userInitial}
          />

          <main className="flex-1">
            {/* Hero Carousel */}
            <HeroCarousel onSelectCategory={handlePickCategory} />

            {/* Mobile Location Detection Row */}
            <div className="sm:hidden px-4 pt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLocationPickerOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A2016] cursor-pointer min-w-0"
              >
                <MapPin className="w-3.5 h-3.5 text-[#C81D5E] shrink-0" />
                <span className="truncate">
                  {customerLocation ? customerLocation.label : `Delivering to ${selectedCity}`}
                </span>
                <span className="text-[#C81D5E] underline ml-0.5 shrink-0">
                  {customerLocation?.source === 'gps' ? 'Refresh GPS' : 'Detect GPS'}
                </span>
              </button>
              <span
                className={`text-[11px] font-semibold shrink-0 ${
                  customerLocation
                    ? customerLocation.isFreeDelivery
                      ? 'text-[#1F7A3E]'
                      : 'text-[#C81D5E]'
                    : 'text-[#66483B]'
                }`}
              >
                {customerLocation
                  ? formatShortDistance(customerLocation.distanceKm, customerLocation.deliveryFee)
                  : 'Free ≤10 km'}
              </span>
            </div>

            {/* Quick Category Pills / Icon Row */}
            <section
              className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12"
              aria-label="Shop by category"
            >
              <div className="flex items-end justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3A2016] tracking-tight">
                    Fresh from our ovens
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#66483B]">
                    Handcrafted celebration cakes · Free delivery within {deliveryConfig.freeDeliveryRadiusKm} km · ₹20 handling charge
                  </p>
                </div>
              </div>

              <div className="flex gap-3 sm:gap-5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('all');
                    setActiveOccasion(null);
                  }}
                  className="group flex flex-col items-center gap-2 shrink-0 w-[74px] sm:w-[92px] cursor-pointer"
                >
                  <span
                    className={`w-[68px] h-[68px] sm:w-[84px] sm:h-[84px] rounded-full flex items-center justify-center border-2 transition-all font-display font-semibold text-sm ${
                      activeCategory === 'all' && !activeOccasion
                        ? 'border-[#C81D5E] bg-[#C81D5E] text-white shadow-md'
                        : 'border-[#EFE3D6] bg-[#FAF4EC] text-[#3A2016] group-hover:border-[#C81D5E]/40'
                    }`}
                  >
                    All
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-[#3A2016] text-center leading-tight">
                    All Bakes
                  </span>
                </button>

                {categories.map((cat) => {
                  const isActive = activeCategory === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handlePickCategory(cat.slug)}
                      className="group flex flex-col items-center gap-2 shrink-0 w-[74px] sm:w-[92px] cursor-pointer"
                    >
                      <span
                        className={`w-[68px] h-[68px] sm:w-[84px] sm:h-[84px] rounded-full overflow-hidden border-2 transition-all ${
                          isActive
                            ? 'border-[#C81D5E] shadow-md scale-[1.04]'
                            : 'border-[#EFE3D6] group-hover:border-[#C81D5E]/40'
                        }`}
                      >
                        <SafeImage
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="w-full h-full object-cover"
                        />
                      </span>
                      <span
                        className={`text-[11px] sm:text-xs font-medium text-center leading-tight ${
                          isActive ? 'text-[#C81D5E] font-semibold' : 'text-[#3A2016]'
                        }`}
                      >
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Bestsellers & Full Product Grid */}
            <section
              ref={catalogRef}
              className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 sm:pt-14 scroll-mt-20"
              aria-label="Bakery menu"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3A2016] tracking-tight">
                    {activeOccasion
                      ? `${OCCASIONS.find((o) => o.id === activeOccasion)?.label || 'Occasion'} Picks`
                      : activeCategory === 'all'
                        ? 'Our Cake Collection'
                        : categories.find((c) => c.slug === activeCategory)?.name || 'Cakes'}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#66483B] tabular-nums">
                    Showing {filteredProducts.length}{' '}
                    {activeCategory === 'party-addons' ? 'party add-on' : 'fresh cake'}
                    {filteredProducts.length === 1 ? '' : 's'}
                  </p>
                </div>

                {(activeCategory !== 'all' || activeOccasion) && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('all');
                      setActiveOccasion(null);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-[#E5D5C4] text-xs font-semibold text-[#66483B] hover:text-[#3A2016] cursor-pointer"
                  >
                    Clear filter
                  </button>
                )}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="py-16 text-center rounded-3xl bg-[#FAF4EC] border border-[#EFE3D6]">
                  <p className="font-display text-lg font-semibold text-[#3A2016]">
                    No cakes match this filter
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('all');
                      setActiveOccasion(null);
                    }}
                    className="mt-4 px-5 py-2 rounded-xl bg-[#C81D5E] text-white text-xs font-semibold cursor-pointer"
                  >
                    View all cakes
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onQuickView={(p) => setQuickView({ product: p })}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Party Add-ons Section */}
            {activeCategory === 'all' && !activeOccasion && partyAddons.length > 0 && (
              <section
                className="max-w-7xl mx-auto px-4 sm:px-8 pt-14 sm:pt-18"
                aria-label="Party add-ons"
              >
                <div className="mb-6">
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3A2016] tracking-tight">
                    Party Add-ons
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#66483B]">
                    Candles, party poppers, age candles &amp; toppers to complete your celebration
                  </p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-5">
                  {partyAddons.map((addon) => (
                    <ProductCard
                      key={addon.id}
                      product={addon}
                      onQuickView={(p) => setQuickView({ product: p })}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Order By Occasion */}
            <section
              className="max-w-7xl mx-auto px-4 sm:px-8 pt-14 sm:pt-20"
              aria-label="Order by occasion"
            >
              <div className="mb-6">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3A2016] tracking-tight">
                  Order by occasion
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#66483B]">
                  Curated picks for every milestone worth celebrating
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5">
                {OCCASIONS.map((occ) => (
                  <button
                    key={occ.id}
                    type="button"
                    onClick={() => handlePickOccasion(occ.id)}
                    className="group relative aspect-[16/10] sm:aspect-[4/3] rounded-2xl overflow-hidden text-left cursor-pointer bg-[#2B1710]"
                  >
                    <SafeImage
                      src={occ.imageUrl}
                      alt={occ.label}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#24120B]/88 via-[#24120B]/25 to-transparent"
                      aria-hidden="true"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
                      <p className="font-display text-base sm:text-lg font-semibold text-[#FFFDF9] leading-tight">
                        {occ.label}
                      </p>
                      <p className="text-[11px] text-[#F5D37F] mt-0.5">
                        {occ.subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Customer Reviews Strip */}
            <section
              className="max-w-7xl mx-auto px-4 sm:px-8 pt-14 sm:pt-20"
              aria-label="Customer reviews"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3A2016] tracking-tight">
                    Loved across Howrah &amp; Kolkata
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#66483B]">
                    Stories from birthdays, office treats, and midnight surprises
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      setAuthOpen(true);
                    } else {
                      setShowReviewForm((v) => !v);
                    }
                  }}
                  className="self-start sm:self-auto px-4 py-2 rounded-xl border border-[#C81D5E]/40 text-xs font-semibold text-[#C81D5E] hover:bg-[#C81D5E] hover:text-white transition-colors cursor-pointer"
                >
                  {showReviewForm ? 'Close form' : 'Write a review'}
                </button>
              </div>

              {showReviewForm && (
                <form
                  onSubmit={handleSubmitReview}
                  className="mb-6 rounded-2xl bg-[#FAF4EC] border border-[#EFE3D6] p-4 sm:p-5 space-y-3 max-w-xl"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={revProduct}
                      onChange={(e) => setRevProduct(e.target.value)}
                      className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={revRating}
                      onChange={(e) => setRevRating(Number(e.target.value))}
                      className="rounded-xl border border-[#E5D5C4] bg-white px-3 py-2 text-xs"
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>
                          {r} Stars
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    required
                    rows={2}
                    maxLength={500}
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    placeholder="How did your cake or hamper taste?"
                    className="w-full rounded-xl border border-[#E5D5C4] bg-white px-3.5 py-2.5 text-sm resize-none"
                  />
                  <button
                    type="submit"
                    disabled={submittingRev}
                    className="px-5 py-2 rounded-xl bg-[#C81D5E] text-white text-xs font-semibold hover:bg-[#A91B4E] cursor-pointer"
                  >
                    {submittingRev ? 'Posting...' : 'Post Review'}
                  </button>
                </form>
              )}

              {reviews.length === 0 ? (
                <div className="rounded-2xl border border-[#EFE3D6] bg-[#FAF4EC] px-6 py-10 text-center">
                  <p className="font-display text-lg font-semibold text-[#3A2016]">
                    No reviews yet
                  </p>
                  <p className="mt-1 text-sm text-[#66483B]">
                    Ordered one of our cakes? Be the first to share your feedback.
                  </p>
                </div>
              ) : (
                <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
                  {reviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="w-[280px] sm:w-[320px] shrink-0 rounded-2xl bg-white border border-[#EFE3D6] p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-0.5 mb-2.5" aria-label={`${rev.rating} out of 5 stars`}>
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < rev.rating
                                  ? 'fill-[#D4A017] text-[#D4A017]'
                                  : 'text-[#E5D5C4]'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-sm text-[#3A2016] leading-relaxed">
                          “{rev.comment}”
                        </p>
                      </div>
                      <div className="pt-3 border-t border-[#F3E9DD] text-xs">
                        <p className="font-semibold text-[#3A2016]">{rev.authorName}</p>
                        <p className="text-[#66483B] mt-0.5">
                          {rev.city} · {rev.productName}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </main>

          <Footer
            settings={settings}
            onSelectCategory={handlePickCategory}
            onOpenContact={() => setContactOpen(true)}
          />

          {/* Drawers & Modals */}
          <MenuDrawer
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            selectedCity={selectedCity}
            onSelectCity={handleSelectCity}
            onNavigate={handleMenuNavigate}
            userEmail={user?.email}
            userName={user?.displayName}
            onSignOut={() => void logoutUser().then(() => showToast('Signed out'))}
          />

          <SearchOverlay
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            products={products}
            onSelectProduct={(p) => setQuickView({ product: p })}
          />

          <ProductQuickView
            product={quickView?.product || null}
            onClose={() => setQuickView(null)}
            onAddToCart={addItemToCart}
          />

          <CartDrawer
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            items={cart}
            city={selectedCity}
            settings={settings}
            deliveryConfig={deliveryConfig}
            customerLocation={customerLocation}
            onLocationDetected={handleConfirmLocation}
            onOpenLocationPicker={() => setLocationPickerOpen(true)}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            defaultCustomerName={user?.displayName || ''}
          />

          <ContactModal
            open={contactOpen}
            onClose={() => setContactOpen(false)}
            settings={settings}
            defaultCity={selectedCity}
            customerLocation={customerLocation}
            onOpenLocationPicker={() => setLocationPickerOpen(true)}
            userUid={user?.uid}
            userName={user?.displayName}
            userEmail={user?.email}
          />

          <AuthModal
            open={authOpen}
            onClose={() => {
              setAuthOpen(false);
              setPendingCheckoutAfterAuth(false);
            }}
            onAuthenticated={() => {
              showToast('Welcome to Mr. Baker!');
              if (pendingCheckoutAfterAuth) {
                setPendingCheckoutAfterAuth(false);
                setCheckoutOpen(true);
              }
            }}
          />

          <AccountDrawer
            open={accountOpen}
            initialTab={accountTab}
            onClose={() => setAccountOpen(false)}
            user={user}
            defaultCity={selectedCity}
            deliveryConfig={deliveryConfig}
            customerLocation={customerLocation}
            onOpenLocationPicker={() => setLocationPickerOpen(true)}
            onSignOut={() => void logoutUser().then(() => showToast('Signed out'))}
            onShowToast={showToast}
          />

          {user && (
            <CheckoutModal
              open={checkoutOpen}
              onClose={() => setCheckoutOpen(false)}
              user={user}
              items={cart}
              defaultCity={selectedCity}
              settings={settings}
              deliveryConfig={deliveryConfig}
              customerLocation={customerLocation}
              onOpenLocationPicker={() => setLocationPickerOpen(true)}
              onOrderPlaced={(num) => {
                setCart([]);
                showToast(`Order ${num} confirmed!`);
              }}
              onShowToast={showToast}
            />
          )}

          <LocationPickerModal
            open={locationPickerOpen}
            onClose={() => setLocationPickerOpen(false)}
            config={deliveryConfig}
            currentLocation={customerLocation}
            onConfirmLocation={handleConfirmLocation}
          />

          {/* Toast Confirmation */}
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 16, scale: 0.96 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[95] flex items-center gap-2 rounded-2xl bg-[#3A2016] text-[#FFFDF9] px-4 py-3 text-xs sm:text-sm font-medium shadow-xl max-w-[92vw]"
                role="status"
                aria-live="polite"
              >
                <CheckCircle2 className="w-4 h-4 text-[#F5D37F] shrink-0" />
                <span className="truncate">{toast}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <CustomCakeNotification
            suppressed={
              showSplash ||
              Boolean(quickView) ||
              cartOpen ||
              checkoutOpen ||
              contactOpen ||
              authOpen ||
              accountOpen ||
              menuOpen ||
              searchOpen ||
              locationPickerOpen
            }
          />

          <SplashScreen visible={showSplash} onFinish={() => setShowSplash(false)} />

          <OfflineIndicator />
        </div>
      </MotionConfig>
    </ErrorBoundary>
  );
}
