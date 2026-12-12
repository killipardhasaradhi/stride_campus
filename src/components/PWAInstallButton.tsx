import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ModalShell, btnPrimary, btnSecondary } from './ui/Primitives';

interface PWAInstallButtonProps {
  compact?: boolean;
  showGuideEvenIfUnsupported?: boolean;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  showGuideEvenIfUnsupported = false,
  label = 'Install App',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled && !showGuideEvenIfUnsupported) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  if (!isInstallable && !isIOS && !showGuideEvenIfUnsupported) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={compact ? `${btnSecondary} min-h-[38px] text-xs px-3` : `${btnPrimary} text-xs`}
      >
        {isIOS ? <Smartphone className="w-4 h-4" /> : <Download className="w-4 h-4" />}
        <span>{isIOS ? 'Add to Home Screen' : label}</span>
      </button>

      <AnimatePresence>
        {showGuide && (
          <ModalShell
            title="Install StrideCampus"
            subtitle="Use StrideCampus like an app on Android, iOS, or desktop"
            onClose={() => setShowGuide(false)}
            maxWidth="max-w-sm"
          >
            <div className="space-y-4 text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
              {isIOS ? (
                <div className="space-y-2">
                  <p className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    iPhone &amp; iPad (Safari)
                  </p>
                  <p>1. Tap the Share button in Safari&apos;s toolbar.</p>
                  <p>2. Scroll down and tap Add to Home Screen.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                    Android Chrome &amp; Desktop
                  </p>
                  <p>1. Open the browser menu (three dots) in the address bar.</p>
                  <p>2. Tap Install app or Add to Home screen.</p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className={`${btnPrimary} w-full`}
              >
                Done
              </button>
            </div>
          </ModalShell>
        )}
      </AnimatePresence>
    </>
  );
};
