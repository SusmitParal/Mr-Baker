import { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'w-full flex items-center justify-center gap-2 rounded-xl border border-[#C81D5E]/30 bg-[#FAF4EC] px-4 py-2.5 text-sm font-semibold text-[#C81D5E] hover:bg-[#C81D5E] hover:text-white transition-colors cursor-pointer'
            : 'inline-flex items-center gap-2 rounded-xl bg-[#C81D5E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A91B4E] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isIOS ? 'Add Mr. Baker App' : 'Install App'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#3A2016]/45 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install Mr. Baker on iPhone or iPad"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] p-6 shadow-2xl border border-[#ECE0D4]">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-xl font-semibold text-[#3A2016]">
                Install Mr. Baker
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#66483B] hover:bg-[#F3E9DD] cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-[#66483B] leading-relaxed">
              1. Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-[#C81D5E]" /> <strong>Share</strong> button in Safari.
              <br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#C81D5E] py-2.5 text-sm font-semibold text-white hover:bg-[#A91B4E] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-[85] flex items-center gap-2 rounded-xl bg-[#3A2016] px-4 py-2.5 text-xs font-medium text-[#FFFDF9] shadow-lg"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#D4A017]" />
      <span>Offline mode — showing saved bakery menu</span>
    </div>
  );
}
