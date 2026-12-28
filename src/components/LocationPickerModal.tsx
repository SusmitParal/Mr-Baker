import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  X,
  LocateFixed,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Truck,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { City, CustomerLocation, DeliveryConfig } from '../types';
import {
  calculateMrBakerDelivery,
  formatDistanceLabel,
  inferCityFromCoords,
  reverseGeocodeNominatim,
} from '../lib/delivery';

interface LocationPickerModalProps {
  open: boolean;
  onClose: () => void;
  config: DeliveryConfig;
  currentLocation: CustomerLocation | null;
  onConfirmLocation: (loc: CustomerLocation) => void;
}

function createPinIcon(color: string, label?: string) {
  return L.divIcon({
    className: 'mb-leaflet-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:none;">
      ${
        label
          ? `<span style="background:#3A2016;color:#FFFDF9;font-size:10px;font-weight:700;padding:2px 6px;border-radius:999px;margin-bottom:2px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.2);">${label}</span>`
          : ''
      }
      <div style="width:20px;height:20px;border-radius:999px 999px 999px 0;background:${color};transform:rotate(-45deg);border:2.5px solid #FFFDF9;box-shadow:0 3px 10px rgba(0,0,0,0.28);"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function formatTimeLabel(timestamp?: number): string {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function LocationPickerModal({
  open,
  onClose,
  config,
  currentLocation,
  onConfirmLocation,
}: LocationPickerModalProps) {
  const existingGps = currentLocation?.source === 'gps' ? currentLocation : null;

  const [lat, setLat] = useState<number | null>(existingGps?.lat ?? null);
  const [lng, setLng] = useState<number | null>(existingGps?.lng ?? null);
  const [accuracyMeters, setAccuracyMeters] = useState<number | undefined>(
    existingGps?.accuracyMeters,
  );
  const [detectedAt, setDetectedAt] = useState<number | undefined>(existingGps?.detectedAt);
  const [label, setLabel] = useState(existingGps?.label || '');
  const [fullAddress, setFullAddress] = useState(existingGps?.fullAddress || '');
  const [city, setCity] = useState<City>(existingGps?.city || 'Howrah');
  const [pincode, setPincode] = useState(existingGps?.pincode || '');

  const [detecting, setDetecting] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const customerMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const geocodeSeqRef = useRef(0);
  const lastGeocodedCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

  const hasLiveFix = lat !== null && lng !== null;
  const calc = hasLiveFix ? calculateMrBakerDelivery(lat, lng, config) : null;

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const updateMapPosition = useCallback(
    (nextLat: number, nextLng: number, nextAccuracy?: number) => {
      const map = mapRef.current;
      if (!map) return;

      if (!customerMarkerRef.current) {
        customerMarkerRef.current = L.marker([nextLat, nextLng], {
          draggable: false,
          interactive: false,
          icon: createPinIcon('#C81D5E', 'Your Live GPS'),
        }).addTo(map);
      } else {
        customerMarkerRef.current.setLatLng([nextLat, nextLng]);
      }

      if (nextAccuracy && Number.isFinite(nextAccuracy)) {
        if (!accuracyCircleRef.current) {
          accuracyCircleRef.current = L.circle([nextLat, nextLng], {
            radius: Math.max(nextAccuracy, 20),
            color: '#C81D5E',
            weight: 1.5,
            fillColor: '#C81D5E',
            fillOpacity: 0.12,
            interactive: false,
          }).addTo(map);
        } else {
          accuracyCircleRef.current.setLatLng([nextLat, nextLng]);
          accuracyCircleRef.current.setRadius(Math.max(nextAccuracy, 20));
        }
      }

      map.setView([nextLat, nextLng], 15, { animate: true });
    },
    [],
  );

  const applyReverseGeocode = useCallback(async (nextLat: number, nextLng: number) => {
    // Avoid spamming Nominatim if user moved less than ~30m
    const prev = lastGeocodedCoordsRef.current;
    if (
      prev &&
      Math.abs(prev.lat - nextLat) < 0.0003 &&
      Math.abs(prev.lng - nextLng) < 0.0003
    ) {
      return;
    }
    lastGeocodedCoordsRef.current = { lat: nextLat, lng: nextLng };

    const seq = ++geocodeSeqRef.current;
    setGeocoding(true);
    try {
      const result = await reverseGeocodeNominatim(nextLat, nextLng);
      if (seq !== geocodeSeqRef.current) return;
      setLabel(result.locality || result.city);
      setFullAddress(result.fullAddress);
      setCity(result.city);
      if (result.pincode) setPincode(result.pincode);
    } finally {
      if (seq === geocodeSeqRef.current) setGeocoding(false);
    }
  }, []);

  const handlePositionSuccess = useCallback(
    (pos: GeolocationPosition) => {
      const nextLat = pos.coords.latitude;
      const nextLng = pos.coords.longitude;
      const nextAccuracy = Math.round(pos.coords.accuracy);
      const nextTimestamp = pos.timestamp || Date.now();

      setLat(nextLat);
      setLng(nextLng);
      setAccuracyMeters(nextAccuracy);
      setDetectedAt(nextTimestamp);
      setCity(inferCityFromCoords(nextLat, nextLng));
      setDetecting(false);
      setErrorMsg(null);
      updateMapPosition(nextLat, nextLng, nextAccuracy);
      void applyReverseGeocode(nextLat, nextLng);
    },
    [applyReverseGeocode, updateMapPosition],
  );

  const handlePositionError = useCallback((err: GeolocationPositionError) => {
    setDetecting(false);
    if (err.code === err.PERMISSION_DENIED) {
      setErrorMsg(
        'Location permission is blocked. Allow location access in your browser/device settings, then tap Retry Live GPS.',
      );
    } else if (err.code === err.TIMEOUT) {
      setErrorMsg(
        'Live GPS signal timed out. Move near a window or turn on high-accuracy GPS, then tap Retry Live GPS.',
      );
    } else {
      setErrorMsg(
        'Could not get a live GPS lock right now. Turn on device location services and tap Retry Live GPS.',
      );
    }
  }, []);

  const startLiveTracking = useCallback(() => {
    if (!navigator.geolocation) {
      setDetecting(false);
      setErrorMsg(
        'Real-time GPS location is not supported in this browser. Please open Mr. Baker in Chrome or Safari.',
      );
      return;
    }

    stopWatch();
    setDetecting(true);
    setErrorMsg(null);

    // Immediate fresh reading (maximumAge: 0 guarantees real-time fix)
    navigator.geolocation.getCurrentPosition(handlePositionSuccess, handlePositionError, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });

    // Continuous real-time refinement while the modal is open
    watchIdRef.current = navigator.geolocation.watchPosition(
      handlePositionSuccess,
      () => {
        // Initial getCurrentPosition already surfaces user-facing errors
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  }, [handlePositionError, handlePositionSuccess, stopWatch]);

  // Auto-start live GPS detection whenever modal opens
  useEffect(() => {
    if (!open) {
      stopWatch();
      return;
    }
    lastGeocodedCoordsRef.current = null;
    startLiveTracking();
    return () => {
      stopWatch();
    };
  }, [open, startLiveTracking, stopWatch]);

  // Initialize read-only live OpenStreetMap Leaflet map
  useEffect(() => {
    if (!open) return;

    const timer = window.setTimeout(() => {
      const el = mapContainerRef.current;
      if (!el || mapRef.current) return;

      const centerLat = existingGps?.lat ?? config.kitchenLat;
      const centerLng = existingGps?.lng ?? config.kitchenLng;

      const map = L.map(el, {
        center: [centerLat, centerLng],
        zoom: existingGps ? 15 : 12,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      // Free delivery radius circle around Mr. Baker Kitchen
      L.circle([config.kitchenLat, config.kitchenLng], {
        radius: (config.freeDeliveryRadiusKm / config.roadMultiplier) * 1000,
        color: '#1F7A3E',
        weight: 1.5,
        dashArray: '6 5',
        fillColor: '#1F7A3E',
        fillOpacity: 0.06,
        interactive: false,
      }).addTo(map);

      // Kitchen marker
      L.marker([config.kitchenLat, config.kitchenLng], {
        icon: createPinIcon('#3A2016', 'Mr. Baker Kitchen'),
        interactive: false,
      }).addTo(map);

      mapRef.current = map;

      if (existingGps) {
        updateMapPosition(existingGps.lat, existingGps.lng, existingGps.accuracyMeters);
      }

      window.setTimeout(() => map.invalidateSize(), 150);
    }, 80);

    return () => {
      window.clearTimeout(timer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        customerMarkerRef.current = null;
        accuracyCircleRef.current = null;
      }
    };
  }, [
    open,
    config.kitchenLat,
    config.kitchenLng,
    config.freeDeliveryRadiusKm,
    config.roadMultiplier,
    updateMapPosition,
  ]);

  const handleConfirm = () => {
    if (lat === null || lng === null) return;
    const result = calculateMrBakerDelivery(lat, lng, config);
    onConfirmLocation({
      label: label.trim() || city,
      fullAddress: fullAddress.trim() || `${city} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      city,
      pincode: pincode || undefined,
      lat,
      lng,
      distanceKm: result.estimatedRoadKm,
      deliveryFee: result.deliveryFee,
      isFreeDelivery: result.isFreeDelivery,
      isOutsideServiceZone: result.isOutsideServiceZone,
      source: 'gps',
      accuracyMeters,
      detectedAt: detectedAt || Date.now(),
    });
    stopWatch();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Real-time GPS location detector"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#24120B]/50 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.92 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.7 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full sm:max-w-xl max-h-[92vh] bg-[#FFFDF9] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#EFE3D6] flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#3A2016]">
                  Live Location Detector
                </h2>
                <p className="text-xs text-[#66483B]">
                  Automatic real-time GPS distance from our kitchen
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66483B] hover:bg-[#F3E9DD] cursor-pointer"
                aria-label="Close live location detector"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Live GPS Status + Refresh */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5D5C4] bg-[#FAF4EC] px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  {detecting ? (
                    <Loader2 className="w-4 h-4 text-[#C81D5E] animate-spin shrink-0" />
                  ) : hasLiveFix ? (
                    <ShieldCheck className="w-4 h-4 text-[#1F7A3E] shrink-0" />
                  ) : (
                    <LocateFixed className="w-4 h-4 text-[#C81D5E] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#3A2016] truncate">
                      {detecting
                        ? 'Detecting live GPS location...'
                        : hasLiveFix
                          ? 'Live GPS Locked'
                          : 'Waiting for GPS permission'}
                    </p>
                    {hasLiveFix && (
                      <p className="text-[11px] text-[#66483B] truncate">
                        {accuracyMeters ? `Accuracy ±${accuracyMeters} m · ` : ''}
                        Updated {formatTimeLabel(detectedAt)}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startLiveTracking}
                  disabled={detecting}
                  className="px-3 py-1.5 rounded-xl bg-[#C81D5E] text-white text-[11px] font-semibold hover:bg-[#A91B4E] disabled:opacity-70 transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${detecting ? 'animate-spin' : ''}`} />
                  <span>{hasLiveFix ? 'Refresh' : 'Retry Live GPS'}</span>
                </button>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-[#FFF4E5] border border-[#F0D1A5] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#7A4400]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Read-only Live GPS Map */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#66483B]">
                  Live view only — your pin updates automatically from your device GPS.
                </p>
                <div className="relative h-60 sm:h-64 w-full rounded-2xl overflow-hidden border border-[#E5D5C4] bg-[#F3E9DD]">
                  <div ref={mapContainerRef} className="w-full h-full z-0" />
                </div>
              </div>

              {/* Distance & Fee Calculation Banner */}
              {calc && hasLiveFix && (
                <div
                  className={`rounded-2xl p-3.5 border flex items-start gap-2.5 ${
                    calc.isOutsideServiceZone
                      ? 'bg-[#FFF0F0] border-[#F2C2C2] text-[#8B2635]'
                      : calc.isFreeDelivery
                        ? 'bg-[#F0FAF3] border-[#BDE5C8] text-[#1F7A3E]'
                        : 'bg-[#FAF4EC] border-[#E5D5C4] text-[#3A2016]'
                  }`}
                >
                  {calc.isOutsideServiceZone ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B42318]" />
                  ) : calc.isFreeDelivery ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#1F7A3E]" />
                  ) : (
                    <Truck className="w-4 h-4 shrink-0 mt-0.5 text-[#C81D5E]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold">
                      {formatDistanceLabel(
                        calc.estimatedRoadKm,
                        calc.deliveryFee,
                        config.freeDeliveryRadiusKm,
                      )}
                    </p>
                    <p className="text-[11px] opacity-85 mt-0.5 break-words">
                      {geocoding
                        ? 'Resolving your live street address...'
                        : fullAddress || `${city} (${lat.toFixed(5)}, ${lng.toFixed(5)})`}
                    </p>
                    {calc.isOutsideServiceZone && (
                      <p className="text-[11px] font-semibold mt-1">
                        Your live GPS is outside our usual {config.maxServiceableRadiusKm} km Howrah/Kolkata delivery radius. Please contact us before ordering.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Footer */}
            <div className="px-5 py-4 border-t border-[#EFE3D6] bg-white">
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!hasLiveFix || !calc}
                className="w-full h-12 rounded-xl bg-[#3A2016] text-white text-sm font-semibold hover:bg-[#2A160F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {hasLiveFix && calc
                  ? `Use Live Location · ${calc.estimatedRoadKm.toFixed(1)} km (${
                      calc.isFreeDelivery ? 'Free Delivery' : `₹${calc.deliveryFee} Delivery`
                    })`
                  : 'Waiting for Live GPS Location...'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
