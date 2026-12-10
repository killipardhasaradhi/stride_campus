import React, { useEffect, useState } from 'react';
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
  ShieldCheck,
  Sparkles,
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

  const openChallengeRoom = async (ch: ChallengeItem) => {
    setRoomChallenge(ch);
    if (onLoadRoomParticipants) {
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
      if (onLoadRoomParticipants) {
        setRoomLoading(true);
        void onLoadRoomParticipants(target.id).finally(() => setRoomLoading(false));
      }
      onClearInitialRoom?.();
    }
  }, [initialRoomChallengeId, challenges, onLoadRoomParticipants, onClearInitialRoom]);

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
        <section className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl p-4 space-y-2.5">
          <p className="text-xs font-bold text-blue-900 dark:text-blue-200">
            Challenge Invitations ({pendingInvites.length})
          </p>
          <div className="divide-y divide-blue-100 dark:divide-blue-900/50">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="text-zinc-900 dark:text-zinc-100">
                  <strong>{inv.senderName}</strong> invited you to{' '}
                  <strong>{inv.challengeTitle}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRespondChallengeInvite(inv, true)}
                    className="px-3 py-1 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                  >
                    Accept &amp; Join
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondChallengeInvite(inv, false)}
                    className="px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Peer Verification Requests Assigned to Current User (VER-02) */}
      {pendingPeerReviews.length > 0 && onReviewPeerSubmission && (
        <section className="bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/60 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" />
              Friend Verification Requests ({pendingPeerReviews.length})
            </p>
          </div>
          <div className="divide-y divide-amber-200/70 dark:divide-amber-900/50">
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
                  {sub.evidenceUrl && sub.evidenceUrl.startsWith('data:image/') && (
                    <img
                      src={sub.evidenceUrl}
                      alt="Submitted proof"
                      className="h-16 rounded-lg border border-zinc-200 dark:border-zinc-700 object-cover mt-1"
                    />
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReviewPeerSubmission(sub, 'approved')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  >
                    Verify Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => onReviewPeerSubmission(sub, 'rejected')}
                    className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Clean Two-Row Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl overflow-x-auto no-scrollbar min-w-0">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'featured', label: 'Featured' },
                { id: 'joined', label: `Joined (${joinedMap.size})` },
                { id: 'official', label: 'Official' },
                { id: 'student', label: 'Student' },
                { id: 'completed', label: 'History' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScopeFilter(item.id)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === item.id
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2.5 border-t border-zinc-100 dark:border-zinc-800">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search challenges..."
              className="w-full pl-9 pr-3 py-2 min-h-[38px] text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter challenges by category"
              className="flex-1 sm:w-40 px-3 py-2 min-h-[38px] text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 capitalize"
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
              className="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 overflow-hidden shrink-0"
            >
              <input
                type="text"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                placeholder="Invite code"
                className="w-24 px-2.5 py-2 min-h-[38px] text-xs bg-transparent font-mono uppercase text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-2 min-h-[38px] text-xs font-semibold border-l border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
              >
                Join
              </button>
            </form>
          </div>
        </div>
      </div>

      {uploadError && (
        <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
          {uploadError}
        </p>
      )}

      {/* Create Challenge Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Create New Challenge
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Set your targets, duration, and verification method before publishing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Close create challenge form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Challenge Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., 7-Day Reading Sprint"
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Challenge Type
              </label>
              <select
                value={creatorRole}
                onChange={(e) => setCreatorRole(e.target.value as ChallengeCreatorRole)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="student">Student Challenge</option>
                {(isApprovedOrganiser || isAdmin) && (
                  <option value="organiser">Official College Organiser Challenge</option>
                )}
                {isAdmin && (
                  <option value="platform">Platform-Created Challenge</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white capitalize"
              >
                {STUDENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Goal Target &amp; Unit
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  value={targetValue}
                  onChange={(e) => setTargetValue(Number(e.target.value))}
                  className="w-24 px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 tabular-nums text-zinc-950 dark:text-white"
                />
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="pages / mins"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Duration (days) &amp; Max Participants
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-1/2 px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 tabular-nums text-zinc-950 dark:text-white"
                />
                <input
                  type="number"
                  min={2}
                  max={10000}
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(Number(e.target.value))}
                  className="w-1/2 px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 tabular-nums text-zinc-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Visibility
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="public">Public</option>
                <option value="private">Private (invite code)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Verification
              </label>
              <select
                value={verificationType}
                onChange={(e) => setVerificationType(e.target.value as VerificationType)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              >
                <option value="self">Self-check verification</option>
                <option value="friend">Friend confirmation</option>
                <option value="evidence">Evidence note / image</option>
                <option value="organiser">Organiser verification</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Season Tag (optional)
              </label>
              <input
                type="text"
                value={seasonTag}
                onChange={(e) => setSeasonTag(e.target.value)}
                placeholder="e.g., Spring 2026"
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Rules Summary
              </label>
              <input
                type="text"
                required
                value={rulesSummary}
                onChange={(e) => setRulesSummary(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Outline how participants succeed and what counts toward daily targets..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>

            {(isApprovedOrganiser || isAdmin) && (
              <label className="md:col-span-3 flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                />
                Pin in Featured Challenges highlights
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              Publish Challenge
            </button>
          </div>
        </form>
      )}

      {/* Rule Preview Modal before joining */}
      {previewChallenge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="challenge-preview-title"
        >
          <div className="max-w-lg w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-zinc-100 dark:border-zinc-800 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {previewChallenge.creatorRole === 'organiser'
                    ? 'Official College Challenge'
                    : previewChallenge.creatorRole === 'platform'
                    ? 'Platform Challenge'
                    : 'Student Challenge'}{' '}
                  · {previewChallenge.category}
                  {previewChallenge.seasonTag ? ` · ${previewChallenge.seasonTag}` : ''}
                </p>
                <h3
                  id="challenge-preview-title"
                  className="text-lg font-bold text-zinc-950 dark:text-white mt-0.5"
                >
                  {previewChallenge.title}
                </h3>
              </div>
              <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            </div>

            <div className="p-6 space-y-4">
              {previewChallenge.description && (
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {previewChallenge.description}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3 p-4 rounded-lg bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-800 text-xs">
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
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Rules &amp; Eligibility
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {previewChallenge.rulesSummary}
                </p>
              </div>
            </div>

            <div className="px-6 py-4 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-100 dark:border-zinc-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewChallenge(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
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
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                Accept Rules &amp; Join
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Friend Modal */}
      {inviteModalChallenge && onInviteFriendToChallenge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Invite Friend to Challenge
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5 truncate">
                  {inviteModalChallenge.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteModalChallenge(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {friends.length === 0 ? (
              <p className="text-xs text-zinc-500 py-3">
                Connect with classmates in Social first to send direct challenge invites, or copy the shareable challenge link.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-64 overflow-y-auto">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <Send className="w-3 h-3" />
                      Invite
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Certificate Modal (CHL-15) */}
      {certificateChallenge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-lg w-full bg-white dark:bg-zinc-900 border-2 border-amber-400/70 rounded-2xl p-6 space-y-5 shadow-2xl text-center">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400 font-semibold">
                StrideCampus Certificate of Completion
              </span>
              <button
                type="button"
                onClick={() => setCertificateChallenge(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 print:hidden"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3 py-3 border-y border-zinc-100 dark:border-zinc-800">
              <UserAvatar
                displayName={profile.displayName}
                avatarId={profile.avatarId}
                photoDataUrl={profile.photoDataUrl}
                avatarFrame={profile.avatarFrame || 'gold_crest'}
                size="xl"
              />
              <div>
                <p className="text-xs text-zinc-500">Awarded to</p>
                <h3 className="text-xl font-bold text-zinc-950 dark:text-white mt-0.5">
                  {profile.displayName}
                </h3>
                {profile.collegeName && (
                  <p className="text-xs text-zinc-500 mt-0.5">{profile.collegeName}</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 w-full space-y-1">
                <p className="text-xs text-zinc-500">Successfully completed</p>
                <p className="text-base font-bold text-zinc-950 dark:text-white">
                  {certificateChallenge.title}
                </p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Story Card
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Certificate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Challenge Room Modal: Deep link, Live Roster & Friend Nudges */}
      {roomChallenge && (() => {
        const roomPart = joinedMap.get(roomChallenge.id);
        const participants = [...(roomParticipantsMap[roomChallenge.id] || [])].sort(
          (a, b) => b.progressValue - a.progressValue
        );
        const hoursLeft = computeChallengeRemainingHours(roomChallenge);
        const isUrgent = hoursLeft !== null && hoursLeft > 0 && hoursLeft <= 3;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 backdrop-blur-xs p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="challenge-room-title"
          >
            <div className="max-w-xl w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden my-auto">
              <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      Challenge Room
                    </span>
                    <span className="text-zinc-400">·</span>
                    <span className="capitalize text-zinc-500 dark:text-zinc-400">
                      {roomChallenge.category} · {roomChallenge.durationDays}d
                    </span>
                    {hoursLeft !== null && hoursLeft > 0 && hoursLeft <= 24 && (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                          isUrgent
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {hoursLeft <= 3
                          ? `${Math.max(1, Math.round(hoursLeft * 60))}m left`
                          : `${Math.round(hoursLeft)}h left`}
                      </span>
                    )}
                  </div>
                  <h3
                    id="challenge-room-title"
                    className="text-lg font-bold text-zinc-950 dark:text-white leading-snug"
                  >
                    {roomChallenge.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRoomChallenge(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
                  aria-label="Close challenge room"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
                {roomChallenge.description && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {roomChallenge.description}
                  </p>
                )}

                {/* One-tap Viral WhatsApp & Story Share Bar */}
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                  <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Share Challenge Room Link
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildWhatsAppShareUrl(roomChallenge)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp Deep Link
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyInviteLink(roomChallenge)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      {copiedId === roomChallenge.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === roomChallenge.id ? 'Copied Link!' : 'Copy Room URL'}
                    </button>
                    {onOpenShareCard && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenShareCard(roomChallenge, Boolean(roomPart?.completed))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        Story Card
                      </button>
                    )}
                  </div>
                </div>

                {/* Room Participants & Friend Nudges */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      Room Standings &amp; Peer Nudges ({participants.length || roomChallenge.participantCount})
                    </h4>
                    <span className="text-[11px] text-zinc-500 tabular-nums">
                      Goal: {roomChallenge.targetValue} {roomChallenge.unit}
                    </span>
                  </div>

                  {roomLoading ? (
                    <p className="text-xs text-zinc-500 py-4 text-center">
                      Loading live room roster...
                    </p>
                  ) : participants.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-4 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
                      No participants loaded yet. Join the room or invite classmates via WhatsApp!
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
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
                              isSelf ? 'bg-blue-50/40 dark:bg-blue-950/15' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span className="w-5 text-xs font-mono font-bold text-zinc-400 tabular-nums shrink-0">
                                #{idx + 1}
                              </span>
                              <UserAvatar
                                displayName={p.displayName}
                                size="xs"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                                  {p.displayName}
                                  {isSelf ? ' (You)' : ''}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                  <div className="flex-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden max-w-[140px]">
                                    <div
                                      className={`h-full rounded-full ${
                                        p.completed ? 'bg-emerald-600' : 'bg-blue-600'
                                      }`}
                                      style={{ width: `${pPct}%` }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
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
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                                  alreadyNudged
                                    ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 cursor-default'
                                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/40'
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
                            {p.completed && (
                              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Done
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-500 truncate max-w-[260px]">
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
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Award className="w-3.5 h-3.5" />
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
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                    >
                      Quick Log (+1 {roomChallenge.unit})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRoomChallenge(null)}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950"
                    >
                      Log With Proof on Card
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Challenges Grid */}
      {visibleChallenges.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center space-y-3">
          <Target className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
              No challenges match these filters
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Clear your search or create a new challenge for your peers.
            </p>
          </div>
          {(catFilter !== 'all' || scopeFilter !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setCatFilter('all');
                setScopeFilter('all');
                setSearchQuery('');
              }}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              Reset Filters
            </button>
          )}
        </div>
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

            return (
              <div
                key={ch.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3 relative">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            ch.creatorRole === 'organiser'
                              ? 'text-amber-600 dark:text-amber-400 font-semibold'
                              : ch.creatorRole === 'platform'
                              ? 'text-blue-600 dark:text-blue-400 font-semibold'
                              : ''
                          }
                        >
                          {roleLabel}
                        </span>
                        {ch.featured && (
                          <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                            · <Sparkles className="w-3 h-3" /> Featured
                          </span>
                        )}
                        {ch.seasonTag && <span>· {ch.seasonTag}</span>}
                        <span>
                          · {ch.category} · {ch.durationDays}d
                        </span>
                      </p>
                      <h3 className="text-base font-bold text-zinc-950 dark:text-white leading-snug">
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
                        className="p-2 rounded-xl text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenCardMenuId((prev) => (prev === ch.id ? null : ch.id))
                        }
                        aria-label={`More actions for ${ch.title}`}
                        className="p-2 rounded-xl text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>

                    {openCardMenuId === ch.id && (
                      <div className="absolute right-0 top-10 z-20 w-48 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-lg py-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyInviteLink(ch);
                            setOpenCardMenuId(null);
                          }}
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                        >
                          {copiedId === ch.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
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
                            className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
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
                            className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800"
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
                          className="w-full px-3.5 py-2 text-left flex items-center gap-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          Report Challenge
                        </button>
                      </div>
                    )}
                  </div>

                  {ch.description && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      {ch.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    <span>
                      Target:{' '}
                      <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {ch.targetValue} {ch.unit}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {ch.participantCount} joined
                    </span>
                    {(() => {
                      const hrs = ch.status === 'active' ? computeChallengeRemainingHours(ch) : null;
                      if (hrs === null || hrs <= 0 || hrs > 24) return null;
                      return (
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            hrs <= 3
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {hrs <= 3
                            ? `${Math.max(1, Math.round(hrs * 60))}m left`
                            : `${Math.round(hrs)}h left`}
                        </span>
                      );
                    })()}
                    {ch.inviteCode && (
                      <span className="font-mono text-zinc-600 dark:text-zinc-300">
                        Code: {ch.inviteCode}
                      </span>
                    )}
                    {ch.status === 'flagged' && (
                      <span className="text-red-600 font-semibold">Flagged for review</span>
                    )}
                  </div>

                  {reportTargetId === ch.id && (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder="Reason for reporting this challenge..."
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!reportReason.trim()) return;
                          await onReportTarget('challenge', ch.id, reportReason.trim());
                          setReportReason('');
                          setReportTargetId(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                      >
                        Submit Report
                      </button>
                    </div>
                  )}
                </div>

                {part ? (
                  <div className="space-y-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">
                          {part.progressValue} / {ch.targetValue} {ch.unit} ({pct}%)
                        </span>
                        {part.completed ? (
                          <button
                            type="button"
                            onClick={() => setCertificateChallenge(ch)}
                            className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
                          >
                            <Award className="w-3.5 h-3.5" />
                            View Certificate
                          </button>
                        ) : (
                          <span className="text-zinc-400 text-[11px]">
                            {pct >= 75
                              ? '75% Milestone'
                              : pct >= 50
                              ? '50% Milestone'
                              : pct >= 25
                              ? '25% Milestone'
                              : 'Started'}
                          </span>
                        )}
                      </div>
                      <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            part.completed ? 'bg-emerald-600' : 'bg-blue-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-zinc-400">
                        <span className={pct >= 25 ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''}>25%</span>
                        <span className={pct >= 50 ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''}>50%</span>
                        <span className={pct >= 75 ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''}>75%</span>
                        <span className={pct >= 100 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''}>100%</span>
                      </div>
                    </div>

                    {!part.completed && (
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
                            className="w-20 min-h-[34px] px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white tabular-nums"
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
                                className="flex-1 min-w-[150px] min-h-[34px] px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                              />
                              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0">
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
                              className="flex-1 min-w-[150px] min-h-[34px] px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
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
                            className="min-h-[34px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                          >
                            Log Progress
                          </button>
                          <button
                            type="button"
                            onClick={() => void openChallengeRoom(ch)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                          >
                            <DoorOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            Room
                          </button>
                          <button
                            type="button"
                            onClick={() => onLeaveChallenge(ch)}
                            className="min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                          >
                            Leave
                          </button>
                        </div>
                      </div>
                    )}
                    {part.completed && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void openChallengeRoom(ch)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <DoorOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                          Open Room
                        </button>
                        {onOpenShareCard && (
                          <button
                            type="button"
                            onClick={() => onOpenShareCard(ch, true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            Share Story Card
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {ch.rulesSummary}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void openChallengeRoom(ch)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                      >
                        <DoorOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        Room
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewChallenge(ch)}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap"
                      >
                        Preview &amp; Join
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Verification Submissions & Appeals */}
      {submissions.length > 0 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Verification Submissions &amp; Appeals
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Track verification status and appeal rejected submissions.
              </p>
            </div>
            <CheckCircle2 className="w-4 h-4 text-zinc-400" />
          </div>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {submissions.map((sub) => (
              <div key={sub.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-950 dark:text-white">
                    {sub.challengeTitle || sub.challengeId}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Status:{' '}
                    <span
                      className={`font-medium capitalize ${
                        sub.status === 'approved'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : sub.status === 'rejected'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {sub.status}
                    </span>{' '}
                    · Note: {sub.evidenceNote || 'None'}
                    {sub.verifierName ? ` · Verifier: ${sub.verifierName}` : ''}
                  </p>
                  {sub.evidenceUrl && sub.evidenceUrl.startsWith('data:image/') && (
                    <img
                      src={sub.evidenceUrl}
                      alt="Evidence attachment"
                      className="h-14 rounded-lg border border-zinc-200 dark:border-zinc-700 object-cover mt-1"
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
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!appealText.trim()) return;
                            await onAppealSubmission(sub, appealText.trim());
                            setAppealText('');
                            setAppealSubId(null);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                        >
                          Submit Appeal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAppealSubId(sub.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                      >
                        Appeal Decision
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
