import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Share2 } from 'lucide-react';
import { renderStoryCardPng, StoryCardPayload } from '../lib/storyCardGenerator';
import {
  ModalShell,
  SegmentedTabs,
  btnPrimary,
  btnSecondary,
  subSurfaceClass,
} from './ui/Primitives';

interface ShareAchievementModalProps {
  payload: StoryCardPayload;
  onClose: () => void;
}

export const ShareAchievementModal: React.FC<ShareAchievementModalProps> = ({
  payload,
  onClose,
}) => {
  const [aspect, setAspect] = useState<'story' | 'square'>('story');
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    void renderStoryCardPng(payload, aspect).then((url) => {
      if (mounted) setDataUrl(url);
    });
    return () => {
      mounted = false;
    };
  }, [payload, aspect]);

  const whatsappText = encodeURIComponent(
    `${payload.title} (${payload.statValue}) on StrideCampus! Join me here: ${payload.inviteUrl}`
  );
  const whatsappHref = `https://wa.me/?text=${whatsappText}`;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `stridecampus-${payload.kind}-${aspect}.png`;
    a.click();
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      if (dataUrl && navigator.canShare) {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], `stridecampus-${payload.kind}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: payload.title,
            text: `${payload.title} on StrideCampus — ${payload.inviteUrl}`,
            files: [file],
          });
          return;
        }
      }
      await navigator.share({
        title: payload.title,
        text: `${payload.title} (${payload.statValue}) on StrideCampus!`,
        url: payload.inviteUrl,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(
        `${payload.title} (${payload.statValue}) on StrideCampus! Join: ${payload.inviteUrl}`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <ModalShell
      title="Share Story / Status Card"
      subtitle={`${payload.title} · ${payload.statValue}`}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex justify-center">
          <SegmentedTabs<'story' | 'square'>
            ariaLabel="Story card aspect ratio"
            value={aspect}
            onChange={setAspect}
            items={[
              { id: 'story', label: 'Story / Status (9:16)' },
              { id: 'square', label: 'Feed Card (1:1)' },
            ]}
          />
        </div>

        <div className={`flex justify-center p-3 ${subSurfaceClass}`}>
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`${payload.title} graphic card`}
              className={`rounded-lg object-contain ${
                aspect === 'story' ? 'max-h-[340px]' : 'max-h-[280px]'
              }`}
            />
          ) : (
            <div className="h-[260px] flex items-center justify-center text-xs text-zinc-500">
              Rendering graphic card...
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className={`${btnPrimary} text-xs`}
          >
            <Download className="w-3.5 h-3.5" />
            Save Image
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp Share
          </a>

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className={`${btnSecondary} text-xs`}
            >
              <Share2 className="w-3.5 h-3.5" />
              Post to Stories
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyCaption()}
            className={`${btnSecondary} text-xs`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied Link' : 'Copy Link'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
