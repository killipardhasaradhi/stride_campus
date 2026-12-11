import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DoorOpen,
  Flag,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Printer,
  Search,
  Send,
  Share2,
  Target,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ChallengeCreatorRole,
  ChallengeInviteItem,
  ChallengeItem,
  ChallengeParticipant,
  UserProfile,
  VerificationSubmission,
  VerificationType,
} from '../types/platform';
import { STUDENT_CATEGORIES } from '../lib/catalog';
import { computeChallengeRemainingHours } from '../engines/socialAlertEngine';
import { UserAvatar } from './UserAvatar';
import { processEvidenceImageFile } from '../lib/imageUtils';
import {
  EmptyState,
  ModalShell,
  SectionHeader,
  SegmentedTabs,
  StatusText,
  Surface,
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSecondary,
  inputClass,
  selectClass,
  subSurfaceClass,
  textareaClass,
} from './ui/Primitives';

interface ChallengesViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  challenges: ChallengeItem[];
  participations: ChallengeParticipant[];
  submissions: VerificationSubmission[];
  peerSubmissions?: VerificationSubmission[];
  challengeInvites?: ChallengeInviteItem[];
  friends?: UserProfile[];
  roomParticipantsMap?: Record<string, ChallengeParticipant[]>;
  sentNudgesToday?: string[];
  initialRoomChallengeId?: string | null;
  onClearInitialRoom?: () => void;
  onLoadRoomParticipants?: (challengeId: string) => Promise<void>;
  onSendChallengeNudge?: (
    challenge: ChallengeItem,
    participant: ChallengeParticipant
  ) => Promise<void>;
  onOpenShareCard?: (challenge: ChallengeItem, completed?: boolean) => void;
  isApprovedOrganiser: boolean;
  onCreateChallenge: (payload: {
    title: string;
    description: string;
    category: string;
    targetValue: number;
    unit: string;
    durationDays: number;
    visibility: 'public' | 'private';
    verificationType: VerificationType;
    rulesSummary: string;
    creatorRole: ChallengeCreatorRole;
    maxParticipants: number;
    featured?: boolean;
    seasonTag?: string;
  }) => Promise<void>;
  onJoinChallenge: (challenge: ChallengeItem) => Promise<void>;
  onLeaveChallenge: (challenge: ChallengeItem) => Promise<void>;
  onLogChallengeProgress: (
    challenge: ChallengeItem,
    delta: number,
    evidenceNote?: string,
    evidenceUrl?: string,
    verifierId?: string,
    verifierName?: string
  ) => Promise<void>;
  onJoinByInviteCode: (code: string) => Promise<void>;
  onInviteFriendToChallenge?: (challenge: ChallengeItem, friend: UserProfile) => Promise<void>;
  onRespondChallengeInvite?: (invite: ChallengeInviteItem, accept: boolean) => Promise<void>;
  onReviewPeerSubmission?: (
    sub: VerificationSubmission,
    status: 'approved' | 'rejected'
  ) => Promise<void>;
  onReportTarget: (
    targetType: 'challenge' | 'submission',
    targetId: string,
    reason: string
  ) => Promise<void>;
  onAppealSubmission: (sub: VerificationSubmission, reason: string) => Promise<void>;
}

type ChallengeScopeFilter =
  | 'all'
  | 'featured'
  | 'joined'
  | 'official'
  | 'student'
  | 'completed';

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  profile,
  isAdmin,
  challenges,
  participations,
  submissions,
  peerSubmissions = [],
  challengeInvites = [],
  friends = [],
  roomParticipantsMap = {},
  sentNudgesToday = [],
  initialRoomChallengeId = null,
  onClearInitialRoom,
  onLoadRoomParticipants,
  onSendChallengeNudge,
  onOpenShareCard,
  isApprovedOrganiser,
  onCreateChallenge,
  onJoinChallenge,
  onLeaveChallenge,
  onLogChallengeProgress,
  onJoinByInviteCode,
  onInviteFriendToChallenge,
  onRespondChallengeInvite,
  onReviewPeerSubmission,
  onReportTarget,
  onAppealSubmission,
}) => {
  const [catFilter, setCatFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState<ChallengeScopeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [previewChallenge, setPreviewChallenge] = useState<ChallengeItem | null>(null);
  const [roomChallenge, setRoomChallenge] = useState<ChallengeItem | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const [nudgingKey, setNudgingKey] = useState<string | null>(null);
  const [certificateChallenge, setCertificateChallenge] = useState<ChallengeItem | null>(null);
  const [inviteModalChallenge, setInviteModalChallenge] = useState<ChallengeItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null);

  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [progressInputs, setProgressInputs] = useState<Record<string, string>>({});
  const [evidenceInputs, setEvidenceInputs] = useState<Record<string, string>>({});
  const [evidenceImages, setEvidenceImages] = useState<Record<string, string>>({});
  const [verifierSelections, setVerifierSelections] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [appealSubId, setAppealSubId] = useState<string | null>(null);
  const [appealText, setAppealText] = useState('');

  // Create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('study');
  const [targetValue, setTargetValue] = useState(7);
  const [unit, setUnit] = useState('sessions');
  const [durationDays, setDurationDays] = useState(7);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [verificationType, setVerificationType] = useState<VerificationType>('self');
  const [rulesSummary, setRulesSummary] = useState(
    'Log genuine daily progress once per day. No duplicate entries.'
  );
  const [creatorRole, setCreatorRole] = useState<ChallengeCreatorRole>('student');
  const [maxParticipants, setMaxParticipants] = useState(100);
  const [featured, setFeatured] = useState(false);
  const [seasonTag, setSeasonTag] = useState('');

  const joinedMap = new Map<string, ChallengeParticipant>(
    participations
      .filter((p) => p.userId === profile.uid)
      .map((p) => [p.challengeId, p])
  );
  const pendingInvites = challengeInvites.filter((inv) => inv.status === 'pending');
  const pendingPeerReviews = peerSubmissions.filter((s) => s.status === 'pending');

  const visibleChallenges = challenges.filter((c) => {
    const part = joinedMap.get(c.id);
    if (catFilter !== 'all' && c.category !== catFilter) return false;
    if (scopeFilter === 'featured' && !c.featured && !c.seasonTag) return false;
    if (scopeFilter === 'joined' && !part) return false;
    if (scopeFilter === 'official' && c.creatorRole === 'student') return false;
    if (scopeFilter === 'student' && c.creatorRole !== 'student') return false;
    if (scopeFilter === 'completed' && !part?.completed && c.status !== 'completed') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.seasonTag || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const buildChallengeDeepLink = (ch: ChallengeItem) => {
    const code = ch.inviteCode || ch.id;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?challenge=${encodeURIComponent(ch.id)}&join=${encodeURIComponent(code)}`;
  };

  const buildWhatsAppShareUrl = (ch: ChallengeItem) => {
    const link = buildChallengeDeepLink(ch);
    const text = `Join "${ch.title}" on StrideCampus (${ch.targetValue} ${ch.unit} · ${ch.durationDays}d)! Enter Challenge Room: ${link}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const canLoadRoomRoster = useCallback(
    (ch: ChallengeItem) =>
      ch.visibility === 'public' ||
      ch.creatorId === profile.uid ||
      participations.some((p) => p.userId === profile.uid && p.challengeId === ch.id),
    [participations, profile.uid]
  );

  const openChallengeRoom = async (ch: ChallengeItem) => {
    setRoomChallenge(ch);
    if (onLoadRoomParticipants && canLoadRoomRoster(ch)) {
      setRoomLoading(true);
      try {
        await onLoadRoomParticipants(ch.id);
      } finally {
        setRoomLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!initialRoomChallengeId) return;
    const target = challenges.find((c) => c.id === initialRoomChallengeId);
    if (target) {
      setRoomChallenge(target);
      if (onLoadRoomParticipants && canLoadRoomRoster(target)) {
        setRoomLoading(true);
        void onLoadRoomParticipants(target.id).finally(() => setRoomLoading(false));
      }
      onClearInitialRoom?.();
    }
  }, [initialRoomChallengeId, challenges, onLoadRoomParticipants, onClearInitialRoom, canLoadRoomRoster]);

  const handleCopyInviteLink = async (ch: ChallengeItem) => {
    const url = buildChallengeDeepLink(ch);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(ch.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === ch.id ? null : prev)), 2200);
    } catch {
      setCopiedId(null);
    }
  };

  const handleEvidenceFile = async (challengeId: string, file: File | null) => {
    setUploadError(null);
    if (!file) return;
    try {
      const dataUrl = await processEvidenceImageFile(file);
      setEvidenceImages((prev) => ({ ...prev, [challengeId]: dataUrl }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to attach proof image.');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateChallenge({
      title: title.trim(),
      description: description.trim(),
      category,
      targetValue,
      unit,
      durationDays,
      visibility,
      verificationType,
      rulesSummary: rulesSummary.trim(),
      creatorRole,
      maxParticipants,
      featured: isApprovedOrganiser || isAdmin ? featured : false,
      seasonTag: seasonTag.trim() || undefined,
    });
    setTitle('');
    setDescription('');
    setFeatured(false);
    setSeasonTag('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-5">
      {/* Incoming Challenge Invites */}
      {pendingInvites.length > 0 && onRespondChallengeInvite && (
        <section className="rounded-xl border border-blue-500/25 bg-blue-500/[0.08] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <StatusText tone="blue">Challenge invitations</StatusText>
            <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {pendingInvites.length} pending
            </span>
          </div>
          <div className="divide-y divide-blue-500/15">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <span className="text-zinc-900 dark:text-zinc-100">
                  <strong className="font-semibold">{inv.senderName}</strong> invited you to{' '}
                  <strong className="font-semibold">{inv.challengeTitle}</strong>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRespondChallengeInvite(inv, true)}
                    className={`${btnPrimary} min-h-[36px] text-xs px-3`}
                  >
                    Accept &amp; Join
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondChallengeInvite(inv, false)}
                    className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Peer Verification Requests */}
      {pendingPeerReviews.length > 0 && onReviewPeerSubmission && (
        <section className="rounded-xl border border-amber-500/25 bg-amber-500/[0.08] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
              <UserCheck className="w-4 h-4" />
              Friend Verification Requests ({pendingPeerReviews.length})
            </span>
          </div>
          <div className="divide-y divide-amber-500/15">
            {pendingPeerReviews.map((sub) => (
              <div
                key={sub.id}
                className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-zinc-950 dark:text-white">
                    {sub.challengeTitle || sub.challengeId}
                  </p>
                  <p className="text-zinc-600 dark:text-zinc-300">
                    Note: {sub.evidenceNote || 'Friend confirmation requested'}
                  </p>
                  {sub.evidenceUrl && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(sub.evidenceUrl) && (
                    <img
                      src={sub.evidenceUrl}
                      alt="Submitted proof"
                      className="h-16 rounded-lg border border-zinc-200 dark:border-white/[0.1] object-cover mt-1"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReviewPeerSubmission(sub, 'approved')}
                    className="inline-flex items-center justify-center min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors"
                  >
                    Verify Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => onReviewPeerSubmission(sub, 'rejected')}
                    className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Toolbar */}
      <Surface className="p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs<ChallengeScopeFilter>
            ariaLabel="Challenge filters"
            value={scopeFilter}
            onChange={setScopeFilter}
            items={[
              { id: 'all', label: 'All' },
              { id: 'featured', label: 'Featured' },
              { id: 'joined', label: 'Joined', count: joinedMap.size },
              { id: 'official', label: 'Official' },
              { id: 'student', label: 'Student' },
              { id: 'completed', label: 'History' },
            ]}
          />

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className={btnPrimary}
          >
            <Plus className="w-4 h-4" />
            {showCreate ? 'Close Form' : 'New Challenge'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-3 border-t border-zinc-200/80 dark:border-white/[0.07]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search challenges by title, category, or season..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter challenges by category"
              className={`${selectClass} flex-1 sm:w-44 capitalize`}
            >
              <option value="all">All categories</option>
              {STUDENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!inviteCodeInput.trim()) return;
                await onJoinByInviteCode(inviteCodeInput.trim().toUpperCase());
                setInviteCodeInput('');
              }}
              className="flex items-center rounded-lg border border-zinc-200 dark:border-white/[0.11] bg-white dark:bg-[#0D1016] overflow-hidden shrink-0 h-10"
            >
              <input
                type="text"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                placeholder="Invite code"
                className="w-28 px-3 h-full text-xs bg-transparent font-mono uppercase text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="submit"
                className="h-full px-3 text-xs font-medium border-l border-zinc-200 dark:border-white/[0.11] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
              >
                Join
              </button>
            </form>
          </div>
        </div>
      </Surface>

      {uploadError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-400">
          {uploadError}
        </div>
      )}

      {/* Create Challenge Form */}
      {showCreate && (
        <Surface className="p-5">
          <form onSubmit={handleCreate} className="space-y-5">
            <SectionHeader
              title="Create Challenge"
              description="Set target goals, duration, and verification policy before publishing."
              right={
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className={btnGhost}
                  aria-label="Close create challenge form"
                >
                  <X className="w-4 h-4" />
                </button>
              }
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Challenge Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 7-Day Reading Sprint"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Challenge Type
                </label>
                <select
                  value={creatorRole}
                  onChange={(e) => setCreatorRole(e.target.value as ChallengeCreatorRole)}
                  className={`${selectClass} w-full`}
                >
                  <option value="student">Student Challenge</option>
                  {(isApprovedOrganiser || isAdmin) && (
                    <option value="organiser">Official College Organiser Challenge</option>
                  )}
                  {isAdmin && <option value="platform">Platform Challenge</option>}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`${selectClass} w-full capitalize`}
                >
                  {STUDENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Goal Target &amp; Unit
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    value={targetValue}
                    onChange={(e) => setTargetValue(Number(e.target.value))}
                    className={`${inputClass} w-24 tabular-nums`}
                  />
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="pages / mins"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Duration (days) &amp; Max Participants
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                  <input
                    type="number"
                    min={2}
                    max={10000}
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(Number(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Visibility
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                  className={`${selectClass} w-full`}
                >
                  <option value="public">Public</option>
                  <option value="private">Private (invite code)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Verification
                </label>
                <select
                  value={verificationType}
                  onChange={(e) => setVerificationType(e.target.value as VerificationType)}
                  className={`${selectClass} w-full`}
                >
                  <option value="self">Self-check verification</option>
                  <option value="friend">Friend confirmation</option>
                  <option value="evidence">Evidence note / image</option>
                  <option value="organiser">Organiser verification</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Season Tag (optional)
                </label>
                <input
                  type="text"
                  value={seasonTag}
                  onChange={(e) => setSeasonTag(e.target.value)}
                  placeholder="e.g., Spring 2026"
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Rules Summary
                </label>
                <input
                  type="text"
                  required
                  value={rulesSummary}
                  onChange={(e) => setRulesSummary(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Outline how participants succeed and what counts toward daily targets..."
                  className={textareaClass}
                />
              </div>

              {(isApprovedOrganiser || isAdmin) && (
                <label className="md:col-span-3 flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="rounded border-zinc-300 dark:border-zinc-700"
                  />
                  Pin in Featured Challenges highlights
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200/80 dark:border-white/[0.07]">
              <button type="button" onClick={() => setShowCreate(false)} className={btnSecondary}>
                Cancel
              </button>
              <button type="submit" className={btnPrimary}>
                Publish Challenge
              </button>
            </div>
          </form>
        </Surface>
      )}

      {/* Rule Preview Modal before joining */}
      {previewChallenge && (
        <ModalShell
          title={previewChallenge.title}
          subtitle={`${
            previewChallenge.creatorRole === 'organiser'
              ? 'Official College Challenge'
              : previewChallenge.creatorRole === 'platform'
              ? 'Platform Challenge'
              : 'Student Challenge'
          } · ${previewChallenge.category}${
            previewChallenge.seasonTag ? ` · ${previewChallenge.seasonTag}` : ''
          }`}
          onClose={() => setPreviewChallenge(null)}
        >
          <div className="space-y-4">
            {previewChallenge.description && (
              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {previewChallenge.description}
              </p>
            )}

            <div className={`grid grid-cols-2 gap-3 p-4 text-xs ${subSurfaceClass}`}>
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Target Goal</p>
                <p className="font-semibold text-zinc-950 dark:text-white tabular-nums mt-0.5">
                  {previewChallenge.targetValue} {previewChallenge.unit}
                </p>
              </div>
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Duration</p>
                <p className="font-semibold text-zinc-950 dark:text-white tabular-nums mt-0.5">
                  {previewChallenge.durationDays} days
                </p>
              </div>
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Verification</p>
                <p className="font-semibold text-zinc-950 dark:text-white capitalize mt-0.5">
                  {previewChallenge.verificationType} check
                </p>
              </div>
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Visibility</p>
                <p className="font-semibold text-zinc-950 dark:text-white capitalize mt-0.5">
                  {previewChallenge.visibility}
                  {previewChallenge.inviteCode ? ` (${previewChallenge.inviteCode})` : ''}
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Rules &amp; Eligibility
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {previewChallenge.rulesSummary}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200/80 dark:border-white/[0.07]">
              <button
                type="button"
                onClick={() => setPreviewChallenge(null)}
                className={btnSecondary}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = previewChallenge;
                  setPreviewChallenge(null);
                  await onJoinChallenge(target);
                }}
                className={btnPrimary}
              >
                Accept Rules &amp; Join
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Invite Friend Modal */}
      {inviteModalChallenge && onInviteFriendToChallenge && (
        <ModalShell
          title="Invite Friend to Challenge"
          subtitle={inviteModalChallenge.title}
          onClose={() => setInviteModalChallenge(null)}
          maxWidth="max-w-md"
        >
          {friends.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No connected friends yet"
              description="Add classmates on the Friends & Groups page, or copy the Challenge Room link to invite anyone directly."
            />
          ) : (
            <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] max-h-72 overflow-y-auto">
              {friends.map((fr) => (
                <div key={fr.uid} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      displayName={fr.displayName}
                      avatarId={fr.avatarId}
                      photoDataUrl={fr.photoDataUrl}
                      avatarFrame={fr.avatarFrame}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                        {fr.displayName}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">@{fr.username}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onInviteFriendToChallenge(inviteModalChallenge, fr);
                      setInviteModalChallenge(null);
                    }}
                    className={`${btnPrimary} min-h-[34px] text-xs px-3`}
                  >
                    <Send className="w-3 h-3" />
                    Invite
                  </button>
                </div>
              ))}
            </div>
          )}
        </ModalShell>
      )}

      {/* Printable Certificate Modal */}
      {certificateChallenge && (
        <ModalShell
          title="Certificate of Completion"
          subtitle={`Verified completion · ${certificateChallenge.title}`}
          onClose={() => setCertificateChallenge(null)}
        >
          <div className="space-y-5 text-center">
            <div className="flex flex-col items-center gap-3 py-4 border-y border-zinc-200/80 dark:border-white/[0.08]">
              <UserAvatar
                displayName={profile.displayName}
                avatarId={profile.avatarId}
                photoDataUrl={profile.photoDataUrl}
                avatarFrame={profile.avatarFrame || 'gold_crest'}
                size="xl"
              />
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Awarded to</p>
                <h3 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white mt-0.5">
                  {profile.displayName}
                </h3>
                {profile.collegeName && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {profile.collegeName}
                  </p>
                )}
              </div>

              <div className={`p-4 w-full space-y-1 ${subSurfaceClass}`}>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Successfully completed</p>
                <p className="text-base font-semibold text-zinc-950 dark:text-white">
                  {certificateChallenge.title}
                </p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                  {certificateChallenge.targetValue} {certificateChallenge.unit} · Verified via{' '}
                  {certificateChallenge.verificationType} check
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <span>@{profile.username}</span>
              <div className="flex items-center gap-2 print:hidden">
                {onOpenShareCard && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = certificateChallenge;
                      setCertificateChallenge(null);
                      onOpenShareCard(target, true);
                    }}
                    className={btnSecondary}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Story Card
                  </button>
                )}
                <button type="button" onClick={() => window.print()} className={btnPrimary}>
                  <Printer className="w-3.5 h-3.5" />
                  Print Certificate
                </button>
              </div>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Challenge Room Modal: Deep link, Live Roster & Peer Nudges */}
      {roomChallenge && (() => {
        const roomPart = joinedMap.get(roomChallenge.id);
        const participants = [...(roomParticipantsMap[roomChallenge.id] || [])].sort(
          (a, b) => b.progressValue - a.progressValue
        );
        const hoursLeft = computeChallengeRemainingHours(roomChallenge);
        const isUrgent = hoursLeft !== null && hoursLeft > 0 && hoursLeft <= 3;

        return (
          <ModalShell
            title={roomChallenge.title}
            subtitle={`Challenge Room · ${roomChallenge.category} · ${roomChallenge.durationDays}d${
              hoursLeft !== null && hoursLeft > 0 && hoursLeft <= 24
                ? ` · ${
                    hoursLeft <= 3
                      ? `${Math.max(1, Math.round(hoursLeft * 60))}m left`
                      : `${Math.round(hoursLeft)}h left`
                  }`
                : ''
            }`}
            onClose={() => setRoomChallenge(null)}
            maxWidth="max-w-xl"
          >
            <div className="space-y-5">
              {hoursLeft !== null && hoursLeft > 0 && hoursLeft <= 24 && (
                <div className="flex items-center gap-2">
                  <StatusText tone={isUrgent ? 'rose' : 'amber'}>
                    {isUrgent
                      ? `Ending soon (${Math.max(1, Math.round(hoursLeft * 60))}m remaining)`
                      : `${Math.round(hoursLeft)}h remaining in challenge window`}
                  </StatusText>
                </div>
              )}

              {roomChallenge.description && (
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {roomChallenge.description}
                </p>
              )}

              {/* Viral WhatsApp & Story Share Bar */}
              <div className={`p-3.5 space-y-2.5 ${subSurfaceClass}`}>
                <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  Share Challenge Room
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildWhatsAppShareUrl(roomChallenge)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp Deep Link
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyInviteLink(roomChallenge)}
                    className={`${btnSecondary} min-h-[38px] text-xs px-3`}
                  >
                    {copiedId === roomChallenge.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === roomChallenge.id ? 'Copied Link' : 'Copy Room URL'}
                  </button>
                  {onOpenShareCard && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenShareCard(roomChallenge, Boolean(roomPart?.completed))
                      }
                      className={`${btnSecondary} min-h-[38px] text-xs px-3`}
                    >
                      <Share2 className="w-3.5 h-3.5 text-blue-500" />
                      Story Card
                    </button>
                  )}
                </div>
              </div>

              {/* Room Standings & Peer Nudges */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-zinc-900 dark:text-white inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-500" />
                    Room Standings &amp; Peer Nudges ({participants.length || roomChallenge.participantCount})
                  </h4>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    Goal: {roomChallenge.targetValue} {roomChallenge.unit}
                  </span>
                </div>

                {roomLoading ? (
                  <p className="text-xs text-zinc-500 py-5 text-center">
                    Loading live room roster...
                  </p>
                ) : !canLoadRoomRoster(roomChallenge) ? (
                  <div className="rounded-lg border border-dashed border-zinc-200 dark:border-white/[0.1] p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    Join this private challenge room to view live participant standings and peer nudges.
                  </div>
                ) : participants.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-zinc-200 dark:border-white/[0.1] p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No participants loaded yet. Join the room or invite classmates via WhatsApp.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] border border-zinc-200/80 dark:border-white/[0.08] rounded-lg overflow-hidden">
                    {participants.map((p, idx) => {
                      const isSelf = p.userId === profile.uid;
                      const pPct = Math.min(
                        100,
                        Math.round((p.progressValue / roomChallenge.targetValue) * 100)
                      );
                      const nudgeKey = `${roomChallenge.id}_${p.userId}`;
                      const alreadyNudged = sentNudgesToday.includes(nudgeKey);

                      return (
                        <div
                          key={p.id}
                          className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                            isSelf ? 'bg-blue-500/[0.06]' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span className="w-5 text-xs font-mono text-zinc-400 tabular-nums shrink-0">
                              #{idx + 1}
                            </span>
                            <UserAvatar displayName={p.displayName} size="xs" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-zinc-950 dark:text-white truncate">
                                {p.displayName}
                                {isSelf ? ' (You)' : ''}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <div className="flex-1 h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden max-w-[140px]">
                                  <div
                                    className={`h-full rounded-full ${
                                      p.completed ? 'bg-emerald-500' : 'bg-blue-500'
                                    }`}
                                    style={{ width: `${pPct}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                                  {p.progressValue}/{roomChallenge.targetValue}
                                </span>
                              </div>
                            </div>
                          </div>

                          {!isSelf && !p.completed && onSendChallengeNudge && (
                            <button
                              type="button"
                              disabled={alreadyNudged || nudgingKey === nudgeKey}
                              onClick={async () => {
                                setNudgingKey(nudgeKey);
                                try {
                                  await onSendChallengeNudge(roomChallenge, p);
                                } finally {
                                  setNudgingKey(null);
                                }
                              }}
                              className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                                alreadyNudged
                                  ? 'bg-zinc-100 dark:bg-[#171B24] text-zinc-500 cursor-default'
                                  : 'border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                              }`}
                            >
                              {alreadyNudged ? (
                                <>
                                  <BellRing className="w-3 h-3" />
                                  Nudged
                                </>
                              ) : (
                                <>
                                  <Zap className="w-3 h-3" />
                                  {nudgingKey === nudgeKey ? 'Sending...' : 'Nudge'}
                                </>
                              )}
                            </button>
                          )}
                          {p.completed && <StatusText tone="emerald">Done</StatusText>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate max-w-[260px]">
                  Rules: {roomChallenge.rulesSummary}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {!roomPart ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onJoinChallenge(roomChallenge);
                        if (onLoadRoomParticipants) {
                          await onLoadRoomParticipants(roomChallenge.id);
                        }
                      }}
                      className={btnPrimary}
                    >
                      Accept Rules &amp; Join Room
                    </button>
                  ) : roomPart.completed ? (
                    <button
                      type="button"
                      onClick={() => {
                        const target = roomChallenge;
                        setRoomChallenge(null);
                        setCertificateChallenge(target);
                      }}
                      className={btnPrimary}
                    >
                      <Award className="w-4 h-4" />
                      Certificate &amp; Share
                    </button>
                  ) : roomChallenge.verificationType === 'self' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onLogChallengeProgress(roomChallenge, 1);
                        if (onLoadRoomParticipants) {
                          await onLoadRoomParticipants(roomChallenge.id);
                        }
                      }}
                      className={btnPrimary}
                    >
                      Quick Log (+1 {roomChallenge.unit})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRoomChallenge(null)}
                      className={btnSecondary}
                    >
                      Log With Proof on Card
                    </button>
                  )}
                </div>
              </div>
            </div>
          </ModalShell>
        );
      })()}

      {/* Challenges Grid */}
      {visibleChallenges.length === 0 ? (
        <Surface>
          <EmptyState
            icon={Target}
            title="No challenges match these filters"
            description="Clear your search query or create a new challenge for classmates and campus leagues."
            action={
              (catFilter !== 'all' || scopeFilter !== 'all' || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setCatFilter('all');
                    setScopeFilter('all');
                    setSearchQuery('');
                  }}
                  className={btnSecondary}
                >
                  Reset Filters
                </button>
              )
            }
          />
        </Surface>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleChallenges.map((ch) => {
            const part = joinedMap.get(ch.id);
            const pct = part
              ? Math.min(100, Math.round((part.progressValue / ch.targetValue) * 100))
              : 0;
            const roleLabel =
              ch.creatorRole === 'organiser'
                ? 'Official College'
                : ch.creatorRole === 'platform'
                ? 'Platform'
                : 'Student';
            const hrs = ch.status === 'active' ? computeChallengeRemainingHours(ch) : null;

            return (
              <Surface key={ch.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3 relative">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                        <span
                          className={
                            ch.creatorRole === 'organiser'
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : ch.creatorRole === 'platform'
                              ? 'text-blue-600 dark:text-blue-400 font-medium'
                              : ''
                          }
                        >
                          {roleLabel}
                        </span>
                        {ch.featured && <span>· Featured</span>}
                        {ch.seasonTag && <span>· {ch.seasonTag}</span>}
                        <span>
                          · {ch.category} · {ch.durationDays}d
                        </span>
                      </p>
                      <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white leading-snug">
                        {ch.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={buildWhatsAppShareUrl(ch)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Share direct room link on WhatsApp"
                        aria-label={`Share ${ch.title} on WhatsApp`}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenCardMenuId((prev) => (prev === ch.id ? null : ch.id))
                        }
                        aria-label={`More actions for ${ch.title}`}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>

                    {openCardMenuId === ch.id && (
                      <div className="absolute right-0 top-10 z-20 w-48 bg-white dark:bg-[#171B24] border border-zinc-200 dark:border-white/[0.1] rounded-xl py-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyInviteLink(ch);
                            setOpenCardMenuId(null);
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                        >
                          {copiedId === ch.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-zinc-400" />
                          )}
                          {copiedId === ch.id ? 'Link Copied' : 'Copy Room Link'}
                        </button>
                        {onInviteFriendToChallenge && (
                          <button
                            type="button"
                            onClick={() => {
                              setInviteModalChallenge(ch);
                              setOpenCardMenuId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                          >
                            <Send className="w-3.5 h-3.5 text-zinc-400" />
                            Invite Friend
                          </button>
                        )}
                        {onOpenShareCard && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenShareCard(ch, Boolean(part?.completed));
                              setOpenCardMenuId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
                          >
                            <Share2 className="w-3.5 h-3.5 text-zinc-400" />
                            Share Story Card
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setReportTargetId(reportTargetId === ch.id ? null : ch.id);
                            setOpenCardMenuId(null);
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          Report Challenge
                        </button>
                      </div>
                    )}
                  </div>

                  {ch.description && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {ch.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    <span>
                      Target:{' '}
                      <strong className="font-medium text-zinc-800 dark:text-zinc-200">
                        {ch.targetValue} {ch.unit}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {ch.participantCount} joined
                    </span>
                    {hrs !== null && hrs > 0 && hrs <= 24 && (
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          hrs <= 3
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {hrs <= 3
                          ? `${Math.max(1, Math.round(hrs * 60))}m left`
                          : `${Math.round(hrs)}h left`}
                      </span>
                    )}
                    {ch.inviteCode && (
                      <span className="font-mono text-zinc-600 dark:text-zinc-300">
                        Code: {ch.inviteCode}
                      </span>
                    )}
                    {ch.status === 'flagged' && (
                      <StatusText tone="rose">Flagged for review</StatusText>
                    )}
                  </div>

                  {reportTargetId === ch.id && (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder="Reason for reporting this challenge..."
                        className={`${inputClass} h-9 text-xs flex-1`}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!reportReason.trim()) return;
                          await onReportTarget('challenge', ch.id, reportReason.trim());
                          setReportReason('');
                          setReportTargetId(null);
                        }}
                        className={`${btnDanger} min-h-[36px] text-xs px-3`}
                      >
                        Submit Report
                      </button>
                    </div>
                  )}
                </div>

                {part ? (
                  <div className="space-y-3 pt-3 border-t border-zinc-200/80 dark:border-white/[0.07]">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">
                          {part.progressValue} / {ch.targetValue} {ch.unit} ({pct}%)
                        </span>
                        {part.completed ? (
                          <button
                            type="button"
                            onClick={() => setCertificateChallenge(ch)}
                            className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
                          >
                            <Award className="w-3.5 h-3.5" />
                            View Certificate
                          </button>
                        ) : (
                          <span className="text-zinc-400 dark:text-zinc-500 text-[11px]">
                            {pct >= 75
                              ? '75% Milestone'
                              : pct >= 50
                              ? '50% Milestone'
                              : pct >= 25
                              ? '25% Milestone'
                              : 'In progress'}
                          </span>
                        )}
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            part.completed ? 'bg-emerald-500' : 'bg-blue-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                        <span className={pct >= 25 ? 'text-blue-500 font-semibold' : ''}>25%</span>
                        <span className={pct >= 50 ? 'text-blue-500 font-semibold' : ''}>50%</span>
                        <span className={pct >= 75 ? 'text-blue-500 font-semibold' : ''}>75%</span>
                        <span className={pct >= 100 ? 'text-emerald-500 font-semibold' : ''}>
                          100%
                        </span>
                      </div>
                    </div>

                    {!part.completed ? (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            placeholder="1"
                            value={progressInputs[ch.id] ?? ''}
                            onChange={(e) =>
                              setProgressInputs((p) => ({ ...p, [ch.id]: e.target.value }))
                            }
                            aria-label={`Log delta for ${ch.title}`}
                            className={`${inputClass} w-20 h-9 text-xs tabular-nums`}
                          />
                          {(ch.verificationType === 'evidence' ||
                            ch.verificationType === 'organiser') && (
                            <>
                              <input
                                type="text"
                                placeholder="Evidence note (required)"
                                value={evidenceInputs[ch.id] ?? ''}
                                onChange={(e) =>
                                  setEvidenceInputs((p) => ({ ...p, [ch.id]: e.target.value }))
                                }
                                className={`${inputClass} flex-1 min-w-[150px] h-9 text-xs`}
                              />
                              <label className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-zinc-200 dark:border-white/[0.11] bg-white dark:bg-[#171B24] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.06] cursor-pointer shrink-0">
                                <Camera className="w-3.5 h-3.5" />
                                {evidenceImages[ch.id] ? 'Proof Ready' : 'Photo'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) =>
                                    void handleEvidenceFile(ch.id, e.target.files?.[0] || null)
                                  }
                                />
                              </label>
                            </>
                          )}
                          {ch.verificationType === 'friend' && (
                            <select
                              value={verifierSelections[ch.id] || ''}
                              onChange={(e) =>
                                setVerifierSelections((p) => ({ ...p, [ch.id]: e.target.value }))
                              }
                              className={`${selectClass} flex-1 min-w-[150px] h-9 text-xs`}
                            >
                              <option value="">Select friend verifier...</option>
                              {friends.map((fr) => (
                                <option key={fr.uid} value={fr.uid}>
                                  {fr.displayName} (@{fr.username})
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const selectedFriend = friends.find(
                                (f) => f.uid === verifierSelections[ch.id]
                              );
                              await onLogChallengeProgress(
                                ch,
                                Math.max(1, Number(progressInputs[ch.id] || 1)),
                                evidenceInputs[ch.id],
                                evidenceImages[ch.id],
                                selectedFriend?.uid,
                                selectedFriend?.displayName
                              );
                              setEvidenceImages((prev) => {
                                const next = { ...prev };
                                delete next[ch.id];
                                return next;
                              });
                            }}
                            className={`${btnPrimary} min-h-[36px] text-xs px-3.5`}
                          >
                            Log Progress
                          </button>
                          <button
                            type="button"
                            onClick={() => void openChallengeRoom(ch)}
                            className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                          >
                            <DoorOpen className="w-3.5 h-3.5 text-blue-500" />
                            Room
                          </button>
                          <button
                            type="button"
                            onClick={() => onLeaveChallenge(ch)}
                            className={`${btnGhost} min-h-[36px] text-xs px-2.5`}
                          >
                            Leave
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void openChallengeRoom(ch)}
                          className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                        >
                          <DoorOpen className="w-3.5 h-3.5 text-blue-500" />
                          Open Room
                        </button>
                        {onOpenShareCard && (
                          <button
                            type="button"
                            onClick={() => onOpenShareCard(ch, true)}
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            Share Story Card
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.07] flex items-center justify-between gap-3">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {ch.rulesSummary}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void openChallengeRoom(ch)}
                        className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                      >
                        <DoorOpen className="w-3.5 h-3.5 text-blue-500" />
                        Room
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewChallenge(ch)}
                        className={`${btnPrimary} min-h-[36px] text-xs px-3.5`}
                      >
                        Preview &amp; Join
                      </button>
                    </div>
                  </div>
                )}
              </Surface>
            );
          })}
        </div>
      )}

      {/* Verification Submissions & Appeals */}
      {submissions.length > 0 && (
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title="Verification Submissions & Appeals"
            description="Track approval status and appeal rejected proof entries."
            right={<CheckCircle2 className="w-4 h-4 text-zinc-400" />}
          />
          <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-950 dark:text-white">
                    {sub.challengeTitle || sub.challengeId}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <StatusText
                      tone={
                        sub.status === 'approved'
                          ? 'emerald'
                          : sub.status === 'rejected'
                          ? 'rose'
                          : 'amber'
                      }
                      className="capitalize"
                    >
                      {sub.status}
                    </StatusText>
                    <span>· Note: {sub.evidenceNote || 'None'}</span>
                    {sub.verifierName && <span>· Verifier: {sub.verifierName}</span>}
                  </div>
                  {sub.evidenceUrl && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(sub.evidenceUrl) && (
                    <img
                      src={sub.evidenceUrl}
                      alt="Evidence attachment"
                      className="h-14 rounded-lg border border-zinc-200 dark:border-white/[0.1] object-cover mt-1"
                    />
                  )}
                </div>
                {sub.status === 'rejected' && (
                  <div className="flex items-center gap-2">
                    {appealSubId === sub.id ? (
                      <>
                        <input
                          type="text"
                          value={appealText}
                          onChange={(e) => setAppealText(e.target.value)}
                          placeholder="Reason for appeal..."
                          className={`${inputClass} h-9 text-xs`}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!appealText.trim()) return;
                            await onAppealSubmission(sub, appealText.trim());
                            setAppealText('');
                            setAppealSubId(null);
                          }}
                          className={`${btnPrimary} min-h-[36px] text-xs px-3`}
                        >
                          Submit Appeal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAppealSubId(sub.id)}
                        className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                      >
                        Appeal Decision
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Surface>
      )}
    </div>
  );
};
