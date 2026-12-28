import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Minus, Plus, ZoomIn, Check } from 'lucide-react';
import type { MbProduct, WeightOption } from '../types';
import {
  EGGLESS_ADDON_PRICE,
  FLAVOR_ADDONS,
  FROSTING_COLORS,
  type FlavorAddonOption,
} from '../data/catalog';
import { SafeImage } from './SafeImage';

interface ProductQuickViewProps {
  product: MbProduct | null;
  onClose: () => void;
  onAddToCart: (payload: {
    product: MbProduct;
    weight: WeightOption;
    flavor: string;
    frostingColor?: string;
    isEggless: boolean;
    cakeMessage: string;
    note: string;
    quantity: number;
  }) => void;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const MAX_CAKE_MESSAGE_LEN = 30;

export function ProductQuickView({
  product,
  onClose,
  onAddToCart,
}: ProductQuickViewProps) {
  const [selectedWeight, setSelectedWeight] = useState<WeightOption | null>(null);
  const [selectedFlavor, setSelectedFlavor] = useState<FlavorAddonOption['name'] | ''>('');
  const [frostingColor, setFrostingColor] = useState<string>('');
  const [selectedDigit, setSelectedDigit] = useState<string>('1');
  const [eggChoice, setEggChoice] = useState<'egg' | 'eggless' | null>(null);
  const [cakeMessage, setCakeMessage] = useState('');
  const [note, setNote] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [validationMsg, setValidationMsg] = useState('');

  const isAddon = product?.categorySlug === 'party-addons';
  const isAgeCandle = product?.slug === 'number-age-candle';

  useEffect(() => {
    if (!product) return;
    const weights =
      product.weights && product.weights.length > 0
        ? product.weights
        : [{ label: product.categorySlug === 'party-addons' ? '1 pc' : '1 lb', multiplier: 1, price: product.basePrice }];
    const exactBase = weights.find((w) => w.price === product.basePrice) || weights[0];
    setSelectedWeight(exactBase);
    setSelectedFlavor('');
    setFrostingColor('');
    setSelectedDigit('1');
    setEggChoice(null);
    setCakeMessage('');
    setNote('');
    setQuantity(1);
    setZoomed(false);
    setValidationMsg('');
  }, [product]);

  const baseUnitPrice = selectedWeight?.price ?? product?.basePrice ?? 0;
  const flavorOption = FLAVOR_ADDONS.find((f) => f.name === selectedFlavor) || null;
  const flavorAddOn = isAddon ? 0 : flavorOption?.addOnPrice ?? 0;
  const egglessAddOn = isAddon ? 0 : eggChoice === 'eggless' ? EGGLESS_ADDON_PRICE : 0;
  const finalUnitPrice = isAddon ? baseUnitPrice : baseUnitPrice + flavorAddOn + egglessAddOn;

  const handleSelectFlavor = (flavorName: FlavorAddonOption['name']) => {
    setSelectedFlavor(flavorName);
    // Conditional color picker: clear frosting color when leaving Vanilla
    if (flavorName !== 'Vanilla') {
      setFrostingColor('');
    }
    setValidationMsg('');
  };

  const handleConfirmAdd = () => {
    if (!product) return;

    if (isAddon) {
      const weight = selectedWeight || { label: '1 pc', multiplier: 1, price: product.basePrice };
      const flavorLabel = isAgeCandle ? `Digit ${selectedDigit}` : product.flavors?.[0] || 'Standard';
      onAddToCart({
        product,
        weight,
        flavor: flavorLabel,
        isEggless: false,
        cakeMessage: '',
        note: note.trim(),
        quantity,
      });
      onClose();
      return;
    }

    if (!selectedWeight) {
      setValidationMsg('Please select a cake size.');
      return;
    }
    if (!selectedFlavor) {
      setValidationMsg('Please choose a flavour (Vanilla, Chocolate, or Butterscotch).');
      return;
    }
    if (selectedFlavor === 'Vanilla' && !frostingColor) {
      setValidationMsg('Please pick a frosting color for your Vanilla cake.');
      return;
    }
    if (!eggChoice) {
      setValidationMsg('Please choose With Egg or Eggless.');
      return;
    }

    onAddToCart({
      product,
      weight: {
        ...selectedWeight,
        price: finalUnitPrice,
      },
      flavor: selectedFlavor,
      ...(selectedFlavor === 'Vanilla' && frostingColor ? { frostingColor } : {}),
      isEggless: eggChoice === 'eggless',
      cakeMessage: cakeMessage.trim().slice(0, MAX_CAKE_MESSAGE_LEN),
      note: note.trim(),
      quantity,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {product && (
        <div
          className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#120A07]/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.92 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.6 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 w-full sm:max-w-3xl max-h-[92vh] bg-[#1D120D] text-[#FFF8F1] rounded-t-3xl sm:rounded-3xl border border-[#3B261C] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-[#4E3529]" />
            </div>

            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-[#2B1B14]/90 backdrop-blur-sm border border-[#4A3226] flex items-center justify-center text-[#FFF8F1] hover:bg-[#3A241B] shadow-sm cursor-pointer"
              aria-label="Close options"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2">
              {/* Full uncropped image with tap-to-zoom */}
              <div className="relative bg-[#140B07] overflow-hidden flex items-center justify-center p-2 sm:p-4 max-h-[58vh] md:max-h-none md:min-h-[460px]">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className={`w-full h-full flex items-center justify-center overflow-hidden ${
                    zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                  aria-label="Toggle image zoom"
                >
                  <SafeImage
                    src={product.imageUrl}
                    alt={product.name}
                    className={`w-full h-full max-h-[52vh] md:max-h-[64vh] object-contain rounded-xl transition-transform duration-500 ${
                      zoomed ? 'scale-150' : 'scale-100'
                    }`}
                  />
                </button>
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#120A07]/85 border border-[#4A3226] text-[#FFF8F1] text-[11px] pointer-events-none">
                  <ZoomIn className="w-3 h-3" />
                  {zoomed ? 'Reset' : 'Zoom'}
                </span>
              </div>

              {/* Choices */}
              <div className="p-5 sm:p-6 flex flex-col gap-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#FFF8F1] leading-tight pr-8">
                    {product.name}
                  </h2>
                  <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                    <span className="text-2xl font-bold text-[#F5D37F] tabular-nums">
                      ₹{finalUnitPrice.toLocaleString('en-IN')}
                    </span>
                    {product.mrp && baseUnitPrice === product.basePrice && product.mrp > baseUnitPrice && (
                      <span className="text-sm text-[#A98D7E] line-through tabular-nums">
                        ₹{product.mrp.toLocaleString('en-IN')}
                      </span>
                    )}
                    {selectedWeight && (
                      <span className="text-xs text-[#D5BEB0]">· {selectedWeight.label}</span>
                    )}
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-[#CCB5A7] leading-relaxed">
                    {product.description}
                  </p>
                </div>

                {isAddon ? (
                  <>
                    {isAgeCandle && (
                      <div>
                        <label className="block text-xs font-semibold text-[#F5D37F] mb-2">
                          Choose Candle Number
                        </label>
                        <div className="grid grid-cols-5 gap-2">
                          {DIGITS.map((digit) => (
                            <button
                              key={digit}
                              type="button"
                              onClick={() => setSelectedDigit(digit)}
                              className={`h-10 rounded-xl text-sm font-bold border transition-all tabular-nums cursor-pointer ${
                                selectedDigit === digit
                                  ? 'bg-[#C81D5E] text-white border-[#C81D5E]'
                                  : 'bg-[#281913] text-[#FFF8F1] border-[#422B20] hover:border-[#F5D37F]/60'
                              }`}
                            >
                              {digit}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="addon-note"
                        className="block text-xs font-semibold text-[#E9D7CB] mb-1.5"
                      >
                        Note (optional)
                      </label>
                      <input
                        id="addon-note"
                        type="text"
                        maxLength={240}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={isAgeCandle ? 'Pair with another digit or color note...' : 'Any packing preference...'}
                        className="w-full rounded-xl border border-[#422B20] bg-[#281913] px-3.5 py-2.5 text-sm text-[#FFF8F1] placeholder:text-[#8E7467] focus:outline-none focus:border-[#C81D5E]"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    {/* 1. Size Selector */}
                    <div>
                      <label className="block text-xs font-semibold text-[#F5D37F] mb-2">
                        1. Choose Size *
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {(product.weights || []).map((w) => (
                          <button
                            key={w.label}
                            type="button"
                            onClick={() => {
                              setSelectedWeight(w);
                              setValidationMsg('');
                            }}
                            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer tabular-nums ${
                              selectedWeight?.label === w.label
                                ? 'bg-[#C81D5E] text-white border-[#C81D5E]'
                                : 'bg-[#281913] text-[#E9D7CB] border-[#422B20] hover:border-[#F5D37F]/50'
                            }`}
                          >
                            {w.label} · ₹{w.price.toLocaleString('en-IN')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 2. Flavour Selector (Required with exact add-on pricing) */}
                    <div>
                      <label className="block text-xs font-semibold text-[#F5D37F] mb-2">
                        2. Choose Flavour *
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {FLAVOR_ADDONS.map((opt) => {
                          const active = selectedFlavor === opt.name;
                          return (
                            <button
                              key={opt.name}
                              type="button"
                              onClick={() => handleSelectFlavor(opt.name)}
                              className={`py-2.5 px-2 rounded-xl text-center border transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#C81D5E] text-white border-[#C81D5E] shadow-sm'
                                  : 'bg-[#281913] text-[#E9D7CB] border-[#422B20] hover:border-[#F5D37F]/50'
                              }`}
                            >
                              <span className="block text-xs font-semibold leading-tight">
                                {opt.name}
                              </span>
                              <span
                                className={`block text-[11px] tabular-nums mt-0.5 ${
                                  active ? 'text-[#FFE4EE]' : 'text-[#A98D7E]'
                                }`}
                              >
                                +₹{opt.addOnPrice}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Conditional Frosting Color Picker (ONLY when Vanilla is selected) */}
                    <AnimatePresence initial={false}>
                      {selectedFlavor === 'Vanilla' && (
                        <motion.div
                          key="vanilla-color-picker"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden"
                        >
                          <div className="rounded-2xl border border-[#422B20] bg-[#281913] p-3.5">
                            <div className="flex items-center justify-between mb-2.5">
                              <label className="text-xs font-semibold text-[#F5D37F]">
                                Frosting Color (Vanilla Only) *
                              </label>
                              {frostingColor && (
                                <span className="text-[11px] font-medium text-[#FFF8F1]">
                                  {frostingColor}
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                              {FROSTING_COLORS.map((swatch) => {
                                const selected = frostingColor === swatch.name;
                                const isLight =
                                  swatch.name === 'Classic White' ||
                                  swatch.name === 'Sunshine Yellow' ||
                                  swatch.name === 'Peach' ||
                                  swatch.name === 'Mint Green';
                                return (
                                  <button
                                    key={swatch.name}
                                    type="button"
                                    onClick={() => {
                                      setFrostingColor(swatch.name);
                                      setValidationMsg('');
                                    }}
                                    className={`flex flex-col items-center gap-1.5 py-2 px-1 rounded-xl border transition-all cursor-pointer ${
                                      selected
                                        ? 'border-[#F5D37F] bg-[#362219]'
                                        : 'border-transparent hover:bg-[#322018]'
                                    }`}
                                  >
                                    <span
                                      className={`w-7 h-7 rounded-full flex items-center justify-center border shadow-inner ${
                                        selected
                                          ? 'border-[#F5D37F] ring-2 ring-[#F5D37F]/40'
                                          : 'border-[#5D4135]'
                                      }`}
                                      style={{ backgroundColor: swatch.hex }}
                                    >
                                      {selected && (
                                        <Check
                                          className={`w-3.5 h-3.5 ${
                                            isLight ? 'text-[#24120B]' : 'text-white'
                                          }`}
                                          strokeWidth={3}
                                        />
                                      )}
                                    </span>
                                    <span className="text-[10px] text-[#DEC9BC] text-center leading-tight line-clamp-2">
                                      {swatch.name}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* 3. Dietary / Egg Option (Required) */}
                    <div>
                      <label className="block text-xs font-semibold text-[#F5D37F] mb-2">
                        3. Egg / Eggless *
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEggChoice('egg');
                            setValidationMsg('');
                          }}
                          className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            eggChoice === 'egg'
                              ? 'bg-[#C81D5E] text-white border-[#C81D5E]'
                              : 'bg-[#281913] text-[#E9D7CB] border-[#422B20] hover:border-[#F5D37F]/50'
                          }`}
                        >
                          With Egg <span className="opacity-80 tabular-nums">(+₹0)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEggChoice('eggless');
                            setValidationMsg('');
                          }}
                          className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            eggChoice === 'eggless'
                              ? 'bg-[#C81D5E] text-white border-[#C81D5E]'
                              : 'bg-[#281913] text-[#E9D7CB] border-[#422B20] hover:border-[#F5D37F]/50'
                          }`}
                        >
                          Eggless <span className="opacity-80 tabular-nums">(+₹{EGGLESS_ADDON_PRICE})</span>
                        </button>
                      </div>
                    </div>

                    {/* Optional Cake Message (max 30 chars) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="cake-message"
                          className="text-xs font-semibold text-[#E9D7CB]"
                        >
                          Message on Cake (optional)
                        </label>
                        <span className="text-[11px] text-[#A98D7E] tabular-nums">
                          {cakeMessage.length}/{MAX_CAKE_MESSAGE_LEN}
                        </span>
                      </div>
                      <input
                        id="cake-message"
                        type="text"
                        maxLength={MAX_CAKE_MESSAGE_LEN}
                        value={cakeMessage}
                        onChange={(e) => setCakeMessage(e.target.value.slice(0, MAX_CAKE_MESSAGE_LEN))}
                        placeholder="Happy Birthday!"
                        className="w-full rounded-xl border border-[#422B20] bg-[#281913] px-3.5 py-2.5 text-sm text-[#FFF8F1] placeholder:text-[#8E7467] focus:outline-none focus:border-[#C81D5E]"
                      />
                    </div>

                    {/* Live Price Breakdown */}
                    <div className="rounded-2xl border border-[#3E291F] bg-[#241611] p-3.5 space-y-1.5 text-xs">
                      <div className="flex justify-between text-[#D5BEB0]">
                        <span>Base price ({selectedWeight?.label || 'Std'})</span>
                        <span className="tabular-nums">₹{baseUnitPrice.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-[#D5BEB0]">
                        <span>Flavour{selectedFlavor ? ` (${selectedFlavor})` : ''}</span>
                        <span className="tabular-nums">+₹{flavorAddOn}</span>
                      </div>
                      <div className="flex justify-between text-[#D5BEB0]">
                        <span>
                          {eggChoice === 'eggless'
                            ? 'Eggless upgrade'
                            : eggChoice === 'egg'
                              ? 'With Egg'
                              : 'Egg / Eggless'}
                        </span>
                        <span className="tabular-nums">+₹{egglessAddOn}</span>
                      </div>
                      <div className="pt-2 border-t border-[#3E291F] flex justify-between text-sm font-bold text-[#F5D37F]">
                        <span>Final Price (per cake)</span>
                        <span className="tabular-nums">₹{finalUnitPrice.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </>
                )}

                {validationMsg && (
                  <p className="text-xs font-semibold text-[#FF7FA9]">
                    {validationMsg}
                  </p>
                )}
              </div>
            </div>

            {/* Sticky Purchase Bar */}
            <div className="px-5 py-4 border-t border-[#3B261C] bg-[#180F0A] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center border border-[#422B20] rounded-xl bg-[#281913] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-10 flex items-center justify-center text-[#FFF8F1] hover:bg-[#3A241B] cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center text-sm font-bold text-[#FFF8F1] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="w-10 h-10 flex items-center justify-center text-[#FFF8F1] hover:bg-[#3A241B] cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirmAdd}
                className="flex-1 h-11 rounded-xl bg-[#C81D5E] text-white text-sm font-semibold hover:bg-[#A91B4E] active:scale-[0.98] transition-all tabular-nums cursor-pointer"
              >
                Add to Cart · ₹{(finalUnitPrice * quantity).toLocaleString('en-IN')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
