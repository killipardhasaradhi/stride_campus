import React, { useState } from 'react';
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
        className={
          compact
            ? `${btnSecondary} min-h-[36px] text-xs px-3`
            : `${btnPrimary} text-xs`
        }
      >
        {isIOS ? <Smartphone className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
        <span>{isIOS ? 'Add to Home Screen' : label}</span>
      </button>

      {showGuide && (
        <ModalShell
          title="Install & Pin Home Widget"
          subtitle="Android, iOS & Desktop PWA shortcut"
          onClose={() => setShowGuide(false)}
          maxWidth="max-w-sm"
        >
          <div className="space-y-4">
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
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-2 border-t border-zinc-200/80 dark:border-white/[0.08]">
                Any challenge invite link you opened is automatically saved and drops you right into
                that challenge room after signing in.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className={`${btnPrimary} w-full`}
            >
              Got It
            </button>
          </div>
        </ModalShell>
      )}
    </>
  );
};
