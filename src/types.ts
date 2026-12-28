export type City = 'Howrah' | 'Kolkata';
export type TimeSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Midnight';
export type PaymentMethod = 'UPI' | 'Online' | 'COD';
export type SupportTopic =
  | 'Custom Cake'
  | 'Order Help'
  | 'Corporate Gifting'
  | 'Feedback'
  | 'General Inquiry';

export interface WeightOption {
  label: string;
  multiplier: number;
  price: number;
}

export interface MbCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MbProduct {
  id: string;
  slug: string;
  name: string;
  categorySlug: string;
  occasionTags: string[];
  description: string;
  imageUrl: string;
  basePrice: number;
  isEggless: boolean;
  isVeg: boolean;
  hasWeights: boolean;
  weights: WeightOption[];
  flavors: string[];
  rating: number;
  reviewCount: number;
  isBestseller: boolean;
  inStock: boolean;
  mrp?: number;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  imageUrl: string;
  weight: string;
  flavor: string;
  frostingColor?: string;
  isEggless: boolean;
  cakeMessage: string;
  note: string;
  unitPrice: number;
  quantity: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  preferredCity: City;
  photoURL?: string;
}

export interface DeliveryConfig {
  kitchenLat: number;
  kitchenLng: number;
  roadMultiplier: number;
  freeDeliveryRadiusKm: number;
  extraSlabKm: number;
  extraSlabFeeRs: number;
  maxServiceableRadiusKm: number;
}

export interface DeliveryCalculation {
  estimatedRoadKm: number;
  deliveryFee: number;
  isFreeDelivery: boolean;
  isOutsideServiceZone: boolean;
}

export interface CustomerLocation {
  label: string;
  fullAddress: string;
  city: City;
  pincode?: string;
  lat: number;
  lng: number;
  distanceKm: number;
  deliveryFee: number;
  isFreeDelivery: boolean;
  isOutsideServiceZone: boolean;
  source: 'gps' | 'map' | 'locality';
  accuracyMeters?: number;
  detectedAt?: number;
}

export interface UserAddress {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  landmark?: string;
  fullAddress?: string;
  city: City;
  pincode: string;
  lat?: number;
  lng?: number;
  distanceKm?: number;
  deliveryFee?: number;
  isDefault: boolean;
}

export interface MbOrder {
  id: string;
  orderNumber: string;
  userId: string;
  addressId?: string;
  addressSummary: string;
  recipientName: string;
  phone: string;
  city: City;
  deliveryDate: string;
  timeSlot: TimeSlot;
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'cod_due';
  orderStatus: 'placed' | 'confirmed' | 'baking' | 'out_for_delivery' | 'delivered' | 'cancelled';
  subtotal: number;
  deliveryFee: number;
  handlingFee: number;
  total: number;
  itemCount: number;
  customerLat?: number;
  customerLng?: number;
  deliveryDistanceKm?: number;
  createdAt?: { seconds: number } | null;
}

export interface MbOrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  imageUrl: string;
  weight?: string;
  flavor?: string;
  isEggless: boolean;
  cakeMessage?: string;
  note?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface MbReview {
  id: string;
  userId?: string;
  authorName: string;
  city: City;
  productName: string;
  rating: number;
  comment: string;
  dateLabel?: string;
}

export interface MbAppSettings {
  storeName: string;
  phone: string;
  whatsapp: string;
  email: string;
  deliveryHours: string;
  deliveryFees: Record<City, number>;
  handlingFee: number;
  freeDeliveryThreshold: number;
  midnightFee: number;
  announcementText: string;
}

export interface MbNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  orderId?: string;
  isRead: boolean;
  createdAt?: { seconds: number } | null;
}
