import type { MbAppSettings, MbCategory, MbProduct, MbReview, WeightOption } from '../types';

export const HANDLING_FEE = 20;
export const WHATSAPP_ORDER_NUMBER = '918335881565';

export interface FlavorAddonOption {
  name: 'Vanilla' | 'Chocolate' | 'Butterscotch';
  addOnPrice: number;
}

export const FLAVOR_ADDONS: FlavorAddonOption[] = [
  { name: 'Vanilla', addOnPrice: 0 },
  { name: 'Chocolate', addOnPrice: 25 },
  { name: 'Butterscotch', addOnPrice: 30 },
];

export const EGGLESS_ADDON_PRICE = 45;

export interface FrostingColorOption {
  name: string;
  hex: string;
}

export const FROSTING_COLORS: FrostingColorOption[] = [
  { name: 'Classic White', hex: '#FFFFFF' },
  { name: 'Pastel Pink', hex: '#F8BBD0' },
  { name: 'Sky Blue', hex: '#81D4FA' },
  { name: 'Sunshine Yellow', hex: '#FFF176' },
  { name: 'Lavender', hex: '#CE93D8' },
  { name: 'Mint Green', hex: '#A5D6A7' },
  { name: 'Peach', hex: '#FFCCBC' },
  { name: 'Red', hex: '#EF5350' },
];

export const DEFAULT_APP_SETTINGS: MbAppSettings = {
  storeName: 'Mr. Baker',
  phone: '+91 86979 19822',
  whatsapp: 'https://wa.me/918335881565',
  email: 'hello@mrbakerkolkata.in',
  deliveryHours: 'Daily, 8:00 AM – 11:30 PM (Midnight slots available)',
  deliveryFees: {
    Howrah: 0,
    Kolkata: 0,
  },
  handlingFee: HANDLING_FEE,
  freeDeliveryThreshold: 0,
  midnightFee: 0,
  announcementText: 'Free delivery within 10 km · ₹10 per extra 5 km · ₹20 handling charge',
};

export interface HeroBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetCategory: string;
  imageUrl: string;
}

export const HERO_BANNERS: HeroBanner[] = [
  {
    id: 'velvet-noir',
    title: 'Velvet Noir [Chocolate]',
    subtitle: 'Glossy dark chocolate ganache topped with marbled chocolate shards and red cherries. 1.5 lb (~650 g) at ₹799.',
    ctaLabel: 'Order Cakes',
    targetCategory: 'chocolate-cakes',
    imageUrl: '/assets/aistudio/603026281_1798447401051531_c8a32d9b.png',
  },
  {
    id: 'golden-monarch',
    title: 'Golden Monarch 2 Tier Cake',
    subtitle: 'Celebrate grand moments with handcrafted double-tier cakes delivered free across Howrah & Kolkata.',
    ctaLabel: 'Explore 2 Tier',
    targetCategory: 'two-tier-cakes',
    imageUrl: '/assets/aistudio/806737152_1798451488730471_c0d2dc6d.png',
  },
  {
    id: 'creamy-sunlight',
    title: 'Creamy Sunlight Glow',
    subtitle: 'Soft golden vanilla cream adorned with edible pearls and glitter hearts. 2 lbs (~900 g) at ₹799.',
    ctaLabel: 'Shop Vanilla',
    targetCategory: 'vanilla-caramel',
    imageUrl: '/assets/aistudio/398321418_1798443437890742_b5068c3e.png',
  },
];

export const INITIAL_CATEGORIES: MbCategory[] = [
  {
    id: 'chocolate-cakes',
    slug: 'chocolate-cakes',
    name: 'Chocolate Cakes',
    description: 'Rich truffle, ganache & pearl chocolate cakes',
    imageUrl: '/assets/aistudio/573704058_1798452550854673_43dfd884.png',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'vanilla-caramel',
    slug: 'vanilla-caramel',
    name: 'Vanilla & Caramel',
    description: 'Golden caramel crunch & creamy vanilla cakes',
    imageUrl: '/assets/aistudio/1010745312_1798451397249136_a44d582f.png',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'two-tier-cakes',
    slug: 'two-tier-cakes',
    name: '2 Tier Cakes',
    description: 'Statement double-tier celebration cakes',
    imageUrl: '/assets/aistudio/702660478_1798443994998952_0f58a623.png',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'party-addons',
    slug: 'party-addons',
    name: 'Party Add-ons',
    description: 'Candles, party poppers, age candles & toppers',
    imageUrl: '/assets/addons/spiral-birthday-candles.jpg',
    sortOrder: 4,
    isActive: true,
  },
];

export const OCCASIONS = [
  {
    id: 'birthday',
    label: 'Birthday',
    subtitle: 'Classic & crunch',
    imageUrl: '/assets/aistudio/1010745312_1798451397249136_a44d582f.png',
  },
  {
    id: 'anniversary',
    label: 'Anniversary',
    subtitle: 'Velvet Noir & pearls',
    imageUrl: '/assets/aistudio/603026281_1798447401051531_c8a32d9b.png',
  },
  {
    id: 'grand',
    label: 'Grand Celebrations',
    subtitle: '2 Tier showstoppers',
    imageUrl: '/assets/aistudio/806737152_1798451488730471_c0d2dc6d.png',
  },
];

const FLAVOR_OPTIONS = ['Vanilla', 'Chocolate', 'Butterscotch'];

function buildPoundSizes(baseLbs: number, basePrice: number, tier = false): WeightOption[] {
  const perLb = basePrice / baseLbs;
  const roundPrice = (lbs: number) =>
    lbs === baseLbs ? basePrice : Math.round((perLb * lbs) / 10) * 10;

  if (tier) {
    return [
      { label: '3 lb', multiplier: 3 / baseLbs, price: roundPrice(3) },
      { label: '4 lb', multiplier: 4 / baseLbs, price: roundPrice(4) },
      { label: '5 lb', multiplier: 5 / baseLbs, price: roundPrice(5) },
    ];
  }

  return [
    { label: '1 lb', multiplier: 1 / baseLbs, price: roundPrice(1) },
    { label: '1.5 lb', multiplier: 1.5 / baseLbs, price: roundPrice(1.5) },
    { label: '2 lb', multiplier: 2 / baseLbs, price: roundPrice(2) },
    { label: '3 lb', multiplier: 3 / baseLbs, price: roundPrice(3) },
  ];
}

export const INITIAL_PRODUCTS: MbProduct[] = [
  {
    id: 'rich-choco-truffle',
    slug: 'rich-choco-truffle',
    name: 'Rich Choco Truffle',
    categorySlug: 'chocolate-cakes',
    occasionTags: ['birthday', 'anniversary'],
    description: 'Rich chocolate cake topped with dark chocolate shavings, smooth ganache drip, and chocolate cream borders. Shown at 1 lb (~500gm).',
    imageUrl: '/assets/aistudio/573704058_1798452550854673_43dfd884.png',
    basePrice: 549,
    mrp: 599,
    isEggless: false,
    isVeg: true,
    hasWeights: true,
    weights: buildPoundSizes(1, 549),
    flavors: FLAVOR_OPTIONS,
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'caramel-cream-crunch',
    slug: 'caramel-cream-crunch',
    name: 'Caramel Cream Crunch',
    categorySlug: 'vanilla-caramel',
    occasionTags: ['birthday'],
    description: 'Soft golden sponge finished with whipped yellow cream rosettes, caramel glaze, and crunchy praline topping. Shown at 1 lb (~450gm).',
    imageUrl: '/assets/aistudio/1010745312_1798451397249136_a44d582f.png',
    basePrice: 590,
    mrp: 689,
    isEggless: false,
    isVeg: true,
    hasWeights: true,
    weights: buildPoundSizes(1, 590),
    flavors: FLAVOR_OPTIONS,
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'velvet-noir-chocolate',
    slug: 'velvet-noir-chocolate',
    name: 'Velvet Noir [Chocolate]',
    categorySlug: 'chocolate-cakes',
    occasionTags: ['anniversary', 'birthday'],
    description: 'Mirror-glazed dark chocolate cake decorated with marbled chocolate shards, bright cherries, and chocolate cream piping. Shown at 1.5 lb (~650gm).',
    imageUrl: '/assets/aistudio/603026281_1798447401051531_c8a32d9b.png',
    basePrice: 799,
    mrp: 999,
    isEggless: false,
    isVeg: true,
    hasWeights: true,
    weights: buildPoundSizes(1.5, 799),
    flavors: FLAVOR_OPTIONS,
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'golden-monarch-2-tier-cake',
    slug: 'golden-monarch-2-tier-cake',
    name: 'Golden Monarch 2 Tier Cake',
    categorySlug: 'two-tier-cakes',
    occasionTags: ['grand', 'birthday', 'anniversary'],
    description: 'Elegant 2-tier chocolate drip celebration cake adorned with pink butterfly accents, golden pearls, spheres, and glitter hearts.',
    imageUrl: '/assets/aistudio/806737152_1798451488730471_c0d2dc6d.png',
    basePrice: 1999,
    mrp: 2599,
    isEggless: false,
    isVeg: true,
    hasWeights: true,
    weights: [
      { label: '2 Tier (Standard)', multiplier: 1, price: 1999 },
      { label: '4 lb', multiplier: 1.25, price: 2490 },
      { label: '5 lb', multiplier: 1.5, price: 2950 },
    ],
    flavors: FLAVOR_OPTIONS,
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'choco-pearl-delight',
    slug: 'choco-pearl-delight',
    name: 'Choco Pearl Delight [Chocolate]',
    categorySlug: 'chocolate-cakes',
    occasionTags: ['birthday', 'anniversary'],
    description: 'Rich chocolate drip cake ringed with velvety chocolate rosettes and dusted with edible golden pearls. Shown at 1.5 lb (~500gm).',
    imageUrl: '/assets/aistudio/486998386_1798448680077532_1a8039ec.png',
    basePrice: 649,
    mrp: 799,
    isEggless: false,
    isVeg: true,
    hasWeights: true,
    weights: buildPoundSizes(1.5, 649),
    flavors: FLAVOR_OPTIONS,
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'royal-choco-delight-double-tier',
    slug: 'royal-choco-delight-double-tier',
    name: 'Royal Choco Delight (Double Tier)',
    categorySlug: 'two-tier-cakes',
    occasionTags: ['grand', 'birthday'],
    description: 'Grand double-tier chocolate cream cake styled with delicate floral piping, chocolate drips, gold pearls, and gold spheres. Shown at 4 lb (~1.5kg).',
    imageUrl: '/assets/aistudio/702660478_1798443994998952_0f58a623.png',
    basePrice: 1299,
    mrp: 1799,
    isEggless: false,
    isVeg: true,
    hasWeights: true,
    weights: buildPoundSizes(4, 1299, true),
    flavors: FLAVOR_OPTIONS,
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'creamy-sunlight-glow-vanilla',
    slug: 'creamy-sunlight-glow-vanilla',
    name: 'Creamy Sunlight Glow [Vanilla]',
    categorySlug: 'vanilla-caramel',
    occasionTags: ['birthday', 'anniversary'],
    description: 'Luminous yellow vanilla cream cake accented with golden spheres, white & gold sugar pearls, and sparkling heart toppers. Shown at 2 lb (~900gm).',
    imageUrl: '/assets/aistudio/398321418_1798443437890742_b5068c3e.png',
    basePrice: 799,
    mrp: 999,
    isEggless: false,
    isVeg: true,
    hasWeights: true,
    weights: buildPoundSizes(2, 799),
    flavors: FLAVOR_OPTIONS,
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  // ---------- Party Add-ons ----------
  {
    id: 'addon-spiral-candles',
    slug: 'spiral-birthday-candles',
    name: 'Spiral Birthday Candles',
    categorySlug: 'party-addons',
    occasionTags: ['birthday'],
    description: 'Pack of 6 metallic gold wavy spiral birthday candles with white cake holders.',
    imageUrl: '/assets/addons/spiral-birthday-candles.jpg',
    basePrice: 69,
    isEggless: true,
    isVeg: true,
    hasWeights: false,
    weights: [{ label: 'Pack of 6', multiplier: 1, price: 69 }],
    flavors: ['Metallic Gold'],
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'addon-party-popper',
    slug: 'confetti-party-popper',
    name: 'Confetti Party Popper',
    categorySlug: 'party-addons',
    occasionTags: ['birthday', 'anniversary', 'grand'],
    description: 'Metallic gold confetti party popper tube for cake-cutting celebrations.',
    imageUrl: '/assets/addons/confetti-party-popper.jpg',
    basePrice: 82,
    mrp: 99,
    isEggless: true,
    isVeg: true,
    hasWeights: false,
    weights: [{ label: '1 Tube', multiplier: 1, price: 82 }],
    flavors: ['Gold Confetti'],
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'addon-age-candle',
    slug: 'number-age-candle',
    name: 'Age / Number Candle (0–9)',
    categorySlug: 'party-addons',
    occasionTags: ['birthday', 'anniversary'],
    description: 'Glossy metallic gold birthday number candle. Pick your digit when adding to bag.',
    imageUrl: '/src/assets/images/addon_age_candles_1798456101331.jpg',
    basePrice: 45,
    isEggless: true,
    isVeg: true,
    hasWeights: false,
    weights: [{ label: '1 Candle', multiplier: 1, price: 45 }],
    flavors: ['Metallic Gold'],
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'addon-happy-birthday-topper',
    slug: 'happy-birthday-topper',
    name: 'Happy Birthday Topper',
    categorySlug: 'party-addons',
    occasionTags: ['birthday'],
    description: 'Gold glitter Happy Birthday bunting cake topper with star sticks.',
    imageUrl: '/assets/addons/happy-birthday-topper.jpg',
    basePrice: 85,
    isEggless: true,
    isVeg: true,
    hasWeights: false,
    weights: [{ label: '1 Topper', multiplier: 1, price: 85 }],
    flavors: ['Gold Glitter'],
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
  {
    id: 'addon-happy-anniversary-topper',
    slug: 'happy-anniversary-topper',
    name: 'Happy Anniversary Topper',
    categorySlug: 'party-addons',
    occasionTags: ['anniversary', 'grand'],
    description: 'Laser-cut mirror gold acrylic Happy Anniversary script cake topper with heart accent.',
    imageUrl: '/src/assets/images/addon_happy_anniversary_topper_1798456105457.jpg',
    basePrice: 110,
    isEggless: true,
    isVeg: true,
    hasWeights: false,
    weights: [{ label: '1 Topper', multiplier: 1, price: 110 }],
    flavors: ['Mirror Gold'],
    rating: 0,
    reviewCount: 0,
    isBestseller: true,
    inStock: true,
  },
];

export const INITIAL_REVIEWS: MbReview[] = [];
