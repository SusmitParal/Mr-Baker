import type { City, DeliveryConfig, DeliveryCalculation } from '../types';

/**
 * Default Shibpur, Howrah kitchen coordinates & distance-based delivery rules.
 * Overridden live from Firestore document `mb_app_settings/delivery_config` when present.
 * Admin can update kitchenLat / kitchenLng to the exact shop pin inside Firestore.
 */
export const DEFAULT_DELIVERY_CONFIG: DeliveryConfig = {
  kitchenLat: 22.5675,
  kitchenLng: 88.3168,
  roadMultiplier: 1.25,
  freeDeliveryRadiusKm: 10,
  extraSlabKm: 5,
  extraSlabFeeRs: 10,
  maxServiceableRadiusKm: 35,
};

export interface PresetLocality {
  id: string;
  name: string;
  city: City;
  pincode: string;
  lat: number;
  lng: number;
}

export const POPULAR_LOCALITIES: PresetLocality[] = [
  // Howrah
  { id: 'shibpur', name: 'Shibpur (Naora)', city: 'Howrah', pincode: '711102', lat: 22.5675, lng: 88.3168 },
  { id: 'howrah-maidan', name: 'Howrah Maidan', city: 'Howrah', pincode: '711101', lat: 22.5836, lng: 88.3292 },
  { id: 'kadamtala', name: 'Kadamtala', city: 'Howrah', pincode: '711101', lat: 22.5829, lng: 88.3125 },
  { id: 'ramrajatala', name: 'Ramrajatala', city: 'Howrah', pincode: '711104', lat: 22.5736, lng: 88.2994 },
  { id: 'santragachi', name: 'Santragachi', city: 'Howrah', pincode: '711112', lat: 22.5831, lng: 88.2788 },
  { id: 'salkia', name: 'Salkia', city: 'Howrah', pincode: '711106', lat: 22.6012, lng: 88.3422 },
  { id: 'liluah', name: 'Liluah', city: 'Howrah', pincode: '711204', lat: 22.6203, lng: 88.3413 },
  { id: 'belur', name: 'Belur', city: 'Howrah', pincode: '711202', lat: 22.6326, lng: 88.3521 },
  { id: 'bally', name: 'Bally', city: 'Howrah', pincode: '711201', lat: 22.6501, lng: 88.3413 },
  // Kolkata
  { id: 'esplanade', name: 'Esplanade / Park St', city: 'Kolkata', pincode: '700016', lat: 22.5551, lng: 88.3517 },
  { id: 'ballygunge', name: 'Ballygunge', city: 'Kolkata', pincode: '700019', lat: 22.5280, lng: 88.3659 },
  { id: 'behala', name: 'Behala', city: 'Kolkata', pincode: '700034', lat: 22.5015, lng: 88.3186 },
  { id: 'tollygunge', name: 'Tollygunge', city: 'Kolkata', pincode: '700033', lat: 22.4987, lng: 88.3452 },
  { id: 'salt-lake', name: 'Salt Lake (Bidhannagar)', city: 'Kolkata', pincode: '700091', lat: 22.5797, lng: 88.4143 },
  { id: 'new-town', name: 'New Town', city: 'Kolkata', pincode: '700156', lat: 22.5922, lng: 88.4795 },
  { id: 'dum-dum', name: 'Dum Dum', city: 'Kolkata', pincode: '700028', lat: 22.6245, lng: 88.4201 },
  { id: 'garia', name: 'Garia', city: 'Kolkata', pincode: '700084', lat: 22.4631, lng: 88.3932 },
  { id: 'barasat', name: 'Barasat', city: 'Kolkata', pincode: '700124', lat: 22.7248, lng: 88.4789 },
];

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates straight-line Haversine distance, converts to estimated road distance
 * via roadMultiplier, and computes Mr. Baker's distance-based delivery fee.
 *
 * Default rule:
 * - <= 10 km: ₹0 (Free Delivery)
 * - > 10 km: ₹10 per started 5 km slab (e.g. 12 km = ₹10, 17 km = ₹20)
 */
export function calculateMrBakerDelivery(
  userLat: number,
  userLng: number,
  config: DeliveryConfig = DEFAULT_DELIVERY_CONFIG,
): DeliveryCalculation {
  const safeLat = Number.isFinite(userLat) ? userLat : config.kitchenLat;
  const safeLng = Number.isFinite(userLng) ? userLng : config.kitchenLng;

  const dLat = toRadians(safeLat - config.kitchenLat);
  const dLng = toRadians(safeLng - config.kitchenLng);
  const lat1 = toRadians(config.kitchenLat);
  const lat2 = toRadians(safeLat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLineKm = EARTH_RADIUS_KM * c;

  const multiplier = config.roadMultiplier > 0 ? config.roadMultiplier : 1.25;
  const estimatedRoadKm = Math.round(straightLineKm * multiplier * 10) / 10;

  const freeRadius = Math.max(0, config.freeDeliveryRadiusKm);
  const slabKm = config.extraSlabKm > 0 ? config.extraSlabKm : 5;
  const slabFee = Math.max(0, config.extraSlabFeeRs);

  let deliveryFee = 0;
  let isFreeDelivery = true;

  if (estimatedRoadKm > freeRadius) {
    const extraKm = estimatedRoadKm - freeRadius;
    const slabs = Math.ceil(extraKm / slabKm);
    deliveryFee = slabs * slabFee;
    isFreeDelivery = deliveryFee === 0;
  }

  return {
    estimatedRoadKm,
    deliveryFee,
    isFreeDelivery,
    isOutsideServiceZone:
      config.maxServiceableRadiusKm > 0 && estimatedRoadKm > config.maxServiceableRadiusKm,
  };
}

export function formatDistanceLabel(
  distanceKm: number,
  deliveryFee: number,
  freeDeliveryRadiusKm = DEFAULT_DELIVERY_CONFIG.freeDeliveryRadiusKm,
): string {
  const formattedKm = distanceKm.toFixed(1);
  if (deliveryFee === 0) {
    return `${formattedKm} km from Mr. Baker Kitchen — Free Delivery (Within ${freeDeliveryRadiusKm} km)`;
  }
  return `${formattedKm} km away — ₹${deliveryFee} Delivery Charge`;
}

export function formatShortDistance(distanceKm: number, deliveryFee: number): string {
  const formattedKm = distanceKm.toFixed(1);
  return deliveryFee === 0
    ? `${formattedKm} km · Free`
    : `${formattedKm} km · ₹${deliveryFee}`;
}

export function inferCityFromCoords(lat: number, lng: number): City {
  // Approximate Hooghly River divider near Howrah/Kolkata
  if (lng < 88.338 && lat > 22.54) {
    return 'Howrah';
  }
  return 'Kolkata';
}

export interface ReverseGeocodeResult {
  line1: string;
  fullAddress: string;
  locality: string;
  city: City;
  pincode: string;
}

/**
 * Reverse-geocodes coordinates using free OpenStreetMap Nominatim.
 * Includes a timeout and clean fallback so checkout never blocks if Nominatim is slow/rate-limited.
 */
export async function reverseGeocodeNominatim(
  lat: number,
  lng: number,
): Promise<ReverseGeocodeResult> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5500);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(6),
    )}&lon=${encodeURIComponent(lng.toFixed(6))}&addressdetails=1&zoom=18`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
    });

    if (!res.ok) {
      throw new Error(`Reverse geocoding status ${res.status}`);
    }

    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string | undefined>;
    };

    const addr = data.address || {};
    const combinedGeo = [
      addr.city,
      addr.county,
      addr.state_district,
      addr.suburb,
      addr.town,
      data.display_name,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const city: City = combinedGeo.includes('howrah')
      ? 'Howrah'
      : combinedGeo.includes('kolkata')
        ? 'Kolkata'
        : inferCityFromCoords(lat, lng);

    const locality =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.village ||
      addr.town ||
      addr.city_district ||
      city;

    const lineParts = [
      addr.house_number,
      addr.road,
      addr.neighbourhood,
      addr.suburb,
    ].filter((part, idx, arr) => !!part && arr.indexOf(part) === idx);

    const line1 = (lineParts.join(', ') || locality || `${lat.toFixed(4)}, ${lng.toFixed(4)}`).slice(0, 220);
    const rawPin = (addr.postcode || '').replace(/\D/g, '');
    const pincode = rawPin.length === 6 ? rawPin : '';
    const fullAddress = (data.display_name || `${line1}, ${city}`).slice(0, 420);

    return {
      line1,
      fullAddress,
      locality: locality.slice(0, 60),
      city,
      pincode,
    };
  } catch {
    const city = inferCityFromCoords(lat, lng);
    const fallbackLine = `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    return {
      line1: fallbackLine,
      fullAddress: `${fallbackLine}, ${city}`,
      locality: city,
      city,
      pincode: '',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function sanitizeDeliveryConfig(raw: Partial<DeliveryConfig> | undefined): DeliveryConfig {
  if (!raw) return DEFAULT_DELIVERY_CONFIG;
  return {
    kitchenLat:
      typeof raw.kitchenLat === 'number' && Number.isFinite(raw.kitchenLat)
        ? raw.kitchenLat
        : DEFAULT_DELIVERY_CONFIG.kitchenLat,
    kitchenLng:
      typeof raw.kitchenLng === 'number' && Number.isFinite(raw.kitchenLng)
        ? raw.kitchenLng
        : DEFAULT_DELIVERY_CONFIG.kitchenLng,
    roadMultiplier:
      typeof raw.roadMultiplier === 'number' && raw.roadMultiplier > 0 && raw.roadMultiplier <= 5
        ? raw.roadMultiplier
        : DEFAULT_DELIVERY_CONFIG.roadMultiplier,
    freeDeliveryRadiusKm:
      typeof raw.freeDeliveryRadiusKm === 'number' && raw.freeDeliveryRadiusKm >= 0 && raw.freeDeliveryRadiusKm <= 50
        ? raw.freeDeliveryRadiusKm
        : DEFAULT_DELIVERY_CONFIG.freeDeliveryRadiusKm,
    extraSlabKm:
      typeof raw.extraSlabKm === 'number' && raw.extraSlabKm > 0 && raw.extraSlabKm <= 50
        ? raw.extraSlabKm
        : DEFAULT_DELIVERY_CONFIG.extraSlabKm,
    extraSlabFeeRs:
      typeof raw.extraSlabFeeRs === 'number' && raw.extraSlabFeeRs >= 0 && raw.extraSlabFeeRs <= 500
        ? raw.extraSlabFeeRs
        : DEFAULT_DELIVERY_CONFIG.extraSlabFeeRs,
    maxServiceableRadiusKm:
      typeof raw.maxServiceableRadiusKm === 'number' && raw.maxServiceableRadiusKm > 0 && raw.maxServiceableRadiusKm <= 150
        ? raw.maxServiceableRadiusKm
        : DEFAULT_DELIVERY_CONFIG.maxServiceableRadiusKm,
  };
}
