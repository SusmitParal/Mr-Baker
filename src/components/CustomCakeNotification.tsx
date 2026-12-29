import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, X, ArrowRight } from 'lucide-react';
import { WHATSAPP_ORDER_NUMBER } from '../data/catalog';

interface CustomCakeNotificationProps {
  /** Pause/hide while a modal or drawer is open so it never overlaps checkout or forms */
  suppressed?: boolean;
}

const INITIAL_DELAY_MS = 5000;
const VISIBLE_DURATION_MS = 10000;
const REPEAT_INTERVAL_MS = 28000;
const DISMISS_COOLDOWN_MS = 35000;

export function CustomCakeNotification({ suppressed = false }: CustomCakeNotificationProps) {
  const [visible, setVisible] = useState(false);
  const showTimerRef = useRef<number | undefined>(undefined);
  const hideTimerRef = useRef<number | undefined>(undefined);
  const suppressedRef = useRef(suppressed);

  suppressedRef.current = suppressed;

  const whatsappHref = `https://wa.me/${WHATSAPP_ORDER_NUMBER}?text=${encodeURIComponent(
    'Hello Mr. Baker! I have a customized cake idea in mind and would love to discuss design, flavour, and price.',
  )}`;

  const clearTimers = () => {
    if (showTimerRef.current) window.clearTimeout(showTimerRef.current);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    showTimerRef.current = undefined;
    hideTimerRef.current = undefined;
  };

  const scheduleCycle = (delay: number) => {
    clearTimers();
    showTimerRef.current = window.setTimeout(() => {
      if (suppressedRef.current) return;
      setVisible(true);
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        if (!suppressedRef.current) {
          scheduleCycle(REPEAT_INTERVAL_MS);
        }
      }, VISIBLE_DURATION_MS);
    }, delay);
  };

  useEffect(() => {
    if (suppressed) {
      clearTimers();
      setVisible(false);
      return;
    }

    scheduleCycle(INITIAL_DELAY_MS);
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suppressed]);

  const handleDismiss = () => {
    setVisible(false);
    if (!suppressedRef.current) {
      scheduleCycle(DISMISS_COOLDOWN_MS);
    }
  };

  return (
    <AnimatePresence>
      {visible && !suppressed && (
        <motion.div
          initial={{ opacity: 0, y: -28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -24, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          className="fixed top-[72px] sm:top-[82px] left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-24px)] max-w-md"
          role="region"
          aria-label="Custom cake inquiry"
        >
          <div className="relative flex items-center gap-2.5 rounded-2xl border border-[#4A3125] bg-[#1F130E]/97 backdrop-blur-md p-2.5 pr-9 shadow-[0_18px_40px_-14px_rgba(20,10,6,0.55)]">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setVisible(false)}
              className="flex flex-1 min-w-0 items-center gap-3 group cursor-pointer"
            >
              <span className="w-10 h-10 rounded-xl bg-[#25D366] text-[#0E2416] flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                <MessageCircle className="w-5 h-5 fill-current" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-[#F5D37F] leading-tight">
                  Have a cake design in mind?
                </span>
                <span className="mt-0.5 block text-[11px] sm:text-xs text-[#F5E8DF] leading-snug">
                  Tap to chat on WhatsApp for customized cakes.
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-[#25D366] shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </a>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss notification"
              className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center text-[#B89F90] hover:text-[#FFF8F1] hover:bg-[#3A241B] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
