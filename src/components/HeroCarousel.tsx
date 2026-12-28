import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { HERO_BANNERS } from '../data/catalog';
import { SafeImage } from './SafeImage';

interface HeroCarouselProps {
  onSelectCategory: (categorySlug: string) => void;
}

export function HeroCarousel({ onSelectCategory }: HeroCarouselProps) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % HERO_BANNERS.length);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [paused]);

  const banner = HERO_BANNERS[active];

  const prev = () =>
    setActive((i) => (i - 1 + HERO_BANNERS.length) % HERO_BANNERS.length);
  const next = () => setActive((i) => (i + 1) % HERO_BANNERS.length);

  return (
    <section
      className="relative w-full overflow-hidden bg-[#2B1710]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Featured promotions"
    >
      <div className="relative min-h-[420px] sm:h-[460px] lg:h-[520px] w-full flex items-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={banner.id}
            initial={{ opacity: 0.35 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.25 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 overflow-hidden"
          >
            <SafeImage
              src={banner.imageUrl}
              alt=""
              loading="eager"
              aria-hidden="true"
              className="w-full h-full object-cover object-center blur-2xl scale-110 opacity-45"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#24120B]/92 via-[#24120B]/78 to-[#24120B]/55"
              aria-hidden="true"
            />
          </motion.div>
        </AnimatePresence>

        <div className="relative z-10 w-full h-full max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-6 flex flex-col-reverse sm:flex-row items-center justify-between gap-6 sm:gap-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={banner.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-xl text-center sm:text-left"
            >
              <p className="text-xs sm:text-sm font-medium text-[#F5D37F] tracking-wide mb-2.5 sm:mb-3">
                Baked Fresh Daily · Howrah &amp; Kolkata
              </p>
              <h1
                className="font-display text-3xl sm:text-5xl font-semibold text-[#FFFDF9] leading-[1.08] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                {banner.title}
              </h1>
              <p className="mt-3 sm:mt-4 text-sm sm:text-base text-[#FAF0E6]/90 leading-relaxed max-w-md mx-auto sm:mx-0">
                {banner.subtitle}
              </p>
              <div className="mt-6 sm:mt-7 flex items-center justify-center sm:justify-start gap-3">
                <button
                  type="button"
                  onClick={() => onSelectCategory(banner.targetCategory)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C81D5E] text-white text-sm font-semibold hover:bg-[#A91B4E] active:scale-[0.98] transition-all shadow-lg shadow-[#C81D5E]/25 whitespace-nowrap cursor-pointer"
                >
                  <span>{banner.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${banner.id}-img`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="w-[210px] h-[250px] sm:w-[290px] sm:h-[380px] lg:w-[340px] lg:h-[440px] shrink-0 flex items-center justify-center"
            >
              <SafeImage
                src={banner.imageUrl}
                alt={banner.title}
                loading="eager"
                className="w-full h-full object-contain rounded-2xl drop-shadow-2xl"
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Desktop Arrows */}
        <button
          type="button"
          onClick={prev}
          className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#FFFDF9]/15 hover:bg-[#FFFDF9]/30 backdrop-blur-sm text-white items-center justify-center transition-colors cursor-pointer"
          aria-label="Previous slide"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={next}
          className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#FFFDF9]/15 hover:bg-[#FFFDF9]/30 backdrop-blur-sm text-white items-center justify-center transition-colors cursor-pointer"
          aria-label="Next slide"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Dots Indicator */}
        <div
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2"
          role="tablist"
          aria-label="Hero slides"
        >
          {HERO_BANNERS.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={idx === active}
              aria-label={`Show slide ${idx + 1}: ${slide.title}`}
              onClick={() => setActive(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === active
                  ? 'w-7 bg-[#FFFDF9]'
                  : 'w-2 bg-[#FFFDF9]/45 hover:bg-[#FFFDF9]/75'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
