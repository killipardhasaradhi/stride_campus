import React, { useEffect, useState } from 'react';
import { Award, Check, Copy, Download, Flame, MessageCircle, Share2, X } from 'lucide-react';
import { renderStoryCardPng, StoryCardPayload } from '../lib/storyCardGenerator';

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-story-title"
    >
      <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-2xl my-auto">
        <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            {payload.kind === 'streak' ? (
              <Flame className="w-4 h-4 text-amber-500" />
            ) : (
              <Award className="w-4 h-4 text-emerald-500" />
            )}
            <h3 id="share-story-title" className="text-sm font-bold text-zinc-950 dark:text-white">
              Share Story / Status Card
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Close share card modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aspect switcher */}
        <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg w-fit mx-auto">
          <button
            type="button"
            onClick={() => setAspect('story')}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
              aspect === 'story'
                ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            IG Story / WA Status (9:16)
          </button>
          <button
            type="button"
            onClick={() => setAspect('square')}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
              aspect === 'square'
                ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            Feed Card (1:1)
          </button>
        </div>

        {/* Graphic Card Preview */}
        <div className="flex justify-center bg-zinc-100 dark:bg-zinc-950 rounded-xl p-3 border border-zinc-200 dark:border-zinc-800">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`${payload.title} graphic card`}
              className={`rounded-xl shadow-md object-contain ${
                aspect === 'story' ? 'max-h-[340px]' : 'max-h-[280px]'
              }`}
            />
          ) : (
            <div className="h-[260px] flex items-center justify-center text-xs text-zinc-500">
              Rendering graphic card...
            </div>
          )}
        </div>

        {/* Share & Download Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Save Story Image
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp Share
          </a>

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              Post to Stories
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyCaption()}
            className="min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center justify-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied Link!' : 'Copy Link'}
          </button>
        </div>
      </div>
    </div>
  );
};
