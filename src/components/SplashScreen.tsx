import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SplashScreenProps {
  visible: boolean;
  onFinish: () => void;
}

const SPLASH_DURATION_MS = 1900;

export function SplashScreen({ visible, onFinish }: SplashScreenProps) {
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(onFinish, SPLASH_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [visible, onFinish]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="mr-baker-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          onClick={onFinish}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#090503] px-6 cursor-pointer select-none overflow-hidden"
          role="status"
          aria-label="Loading Mr. Baker"
        >
          {/* Warm ambient golden halo matching logo */}
          <div
            className="pointer-events-none absolute w-[420px] h-[420px] sm:w-[540px] sm:h-[540px] rounded-full opacity-35 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(245,180,65,0.55) 0%, rgba(200,29,94,0.22) 45%, rgba(9,5,3,0) 72%)',
            }}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.78, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="relative z-10 flex flex-col items-center"
          >
            <div className="relative w-44 h-44 sm:w-56 sm:h-56 rounded-full p-1 bg-gradient-to-tr from-[#C81D5E] via-[#F5C542] to-[#FF8A3D] shadow-[0_0_60px_rgba(245,185,66,0.35)]">
              <img
                src="/assets/brand/mr-baker-logo.png"
                alt="Mr. Baker"
                className="w-full h-full rounded-full object-cover bg-black"
              />
            </div>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#FFF8F1]"
            >
              Mr. Baker
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.42, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="mt-1.5 text-xs sm:text-sm font-medium tracking-widest uppercase text-[#F5D37F]/90"
            >
              Howrah &amp; Kolkata
            </motion.p>

            <div className="mt-7 h-1 w-36 overflow-hidden rounded-full bg-white/15">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 1.55, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#C81D5E] via-[#F5C542] to-[#FF9D42]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
