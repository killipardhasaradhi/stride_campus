import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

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
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-xs transition-colors whitespace-nowrap shrink-0'
        }
      >
        {isIOS ? <Smartphone className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
        <span>{isIOS ? 'Add to Home Screen' : label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3
                  id="pwa-install-guide-title"
                  className="text-sm font-bold text-zinc-950 dark:text-white"
                >
                  Install &amp; Pin Home Widget
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {isIOS ? (
                <div className="space-y-2">
                  <p className="font-semibold text-zinc-900 dark:text-white">
                    iPhone &amp; iPad (Safari):
                  </p>
                  <p>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</p>
                  <p>2. Tap <strong>Add to Home Screen</strong> to install StrideCampus.</p>
                  <p>
                    3. Tip: Open <strong>Widget Mode</strong> first before tapping{' '}
                    <strong>Add to Home Screen</strong> to pin a one-tap daily habit check-off tile
                    straight onto your iPhone Home Screen.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="font-semibold text-zinc-900 dark:text-white">
                    Android Chrome &amp; Desktop:
                  </p>
                  <p>
                    1. Tap browser menu (<strong>⋮</strong>) → <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </p>
                  <p>
                    2. Long-press the installed StrideCampus icon anytime to launch the{' '}
                    <strong>Quick Habit Widget</strong> shortcut straight from your home screen.
                  </p>
                </div>
              )}
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-1 border-t border-zinc-100 dark:border-zinc-800">
                Any challenge invite link you opened is automatically saved and drops you right into
                that challenge room after signing in.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
