import React, { useState } from 'react';
import { Award, CheckCircle2, Flag, Plus, Search, ShieldCheck, Target, Users, X } from 'lucide-react';
import {
  ChallengeCreatorRole,
  ChallengeItem,
  ChallengeParticipant,
  UserProfile,
  VerificationSubmission,
  VerificationType,
} from '../types/platform';
import { STUDENT_CATEGORIES } from '../lib/catalog';

interface ChallengesViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  challenges: ChallengeItem[];
  participations: ChallengeParticipant[];
  submissions: VerificationSubmission[];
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
  }) => Promise<void>;
  onJoinChallenge: (challenge: ChallengeItem) => Promise<void>;
  onLeaveChallenge: (challenge: ChallengeItem) => Promise<void>;
  onLogChallengeProgress: (challenge: ChallengeItem, delta: number, evidenceNote?: string) => Promise<void>;
  onJoinByInviteCode: (code: string) => Promise<void>;
  onReportTarget: (targetType: 'challenge' | 'submission', targetId: string, reason: string) => Promise<void>;
  onAppealSubmission: (sub: VerificationSubmission, reason: string) => Promise<void>;
}

type ChallengeScopeFilter = 'all' | 'joined' | 'official' | 'student';

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  profile,
  isAdmin,
  challenges,
  participations,
  submissions,
  isApprovedOrganiser,
  onCreateChallenge,
  onJoinChallenge,
  onLeaveChallenge,
  onLogChallengeProgress,
  onJoinByInviteCode,
  onReportTarget,
  onAppealSubmission,
}) => {
  const [catFilter, setCatFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState<ChallengeScopeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [previewChallenge, setPreviewChallenge] = useState<ChallengeItem | null>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [progressInputs, setProgressInputs] = useState<Record<string, string>>({});
  const [evidenceInputs, setEvidenceInputs] = useState<Record<string, string>>({});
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
  const [rulesSummary, setRulesSummary] = useState('Log genuine daily progress once per day. No duplicate entries.');
  const [creatorRole, setCreatorRole] = useState<ChallengeCreatorRole>('student');
  const [maxParticipants, setMaxParticipants] = useState(100);

  const joinedIds = new Set(
    participations.filter((p) => p.userId === profile.uid).map((p) => p.challengeId)
  );

  const visibleChallenges = challenges.filter((c) => {
    if (catFilter !== 'all' && c.category !== catFilter) return false;
    if (scopeFilter === 'joined' && !joinedIds.has(c.id)) return false;
    if (scopeFilter === 'official' && c.creatorRole === 'student') return false;
    if (scopeFilter === 'student' && c.creatorRole !== 'student') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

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
    });
    setTitle('');
    setDescription('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'joined', label: `Joined (${joinedIds.size})` },
                { id: 'official', label: 'Official' },
                { id: 'student', label: 'Student' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScopeFilter(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === item.id
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search challenges..."
              className="w-44 sm:w-52 pl-8 pr-3 py-1.5 min-h-[34px] text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Filter challenges by category"
            className="px-3 py-1.5 min-h-[34px] text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 capitalize"
          >
            <option value="all">All categories</option>
            {STUDENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!inviteCodeInput.trim()) return;
              await onJoinByInviteCode(inviteCodeInput.trim().toUpperCase());
              setInviteCodeInput('');
            }}
            className="flex items-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 overflow-hidden"
          >
            <input
              type="text"
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value)}
              placeholder="Invite code"
              className="w-28 px-2.5 py-1.5 min-h-[34px] text-xs bg-transparent font-mono uppercase text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 min-h-[34px] text-xs font-semibold border-l border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
            >
              Join Code
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Challenge
          </button>
        </div>
      </div>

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
                <option value="evidence">Evidence note required</option>
                <option value="organiser">Organiser verification</option>
              </select>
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
            const part = participations.find(
              (p) => p.challengeId === ch.id && p.userId === profile.uid
            );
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
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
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
                        </span>{' '}
                        · {ch.category} · {ch.durationDays}d · {ch.verificationType} check
                      </p>
                      <h3 className="text-base font-bold text-zinc-950 dark:text-white leading-snug">
                        {ch.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReportTargetId(reportTargetId === ch.id ? null : ch.id)}
                      title="Report challenge"
                      aria-label={`Report ${ch.title}`}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>

                  {ch.description && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      {ch.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    <span>
                      Target: <strong className="font-semibold text-zinc-800 dark:text-zinc-200">{ch.targetValue} {ch.unit}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {ch.participantCount} joined
                    </span>
                    {ch.inviteCode && (
                      <span className="font-mono text-zinc-600 dark:text-zinc-300">
                        Code: {ch.inviteCode}
                      </span>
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
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <Award className="w-3.5 h-3.5" />
                            Certificate Earned
                          </span>
                        ) : (
                          <span className="text-zinc-400 text-[11px]">
                            {pct >= 50 ? 'Halfway reached' : 'In progress'}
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
                    </div>

                    {!part.completed && (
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
                        {(ch.verificationType === 'evidence' || ch.verificationType === 'organiser') && (
                          <input
                            type="text"
                            placeholder="Evidence note (required)"
                            value={evidenceInputs[ch.id] ?? ''}
                            onChange={(e) =>
                              setEvidenceInputs((p) => ({ ...p, [ch.id]: e.target.value }))
                            }
                            className="flex-1 min-w-[160px] min-h-[34px] px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onLogChallengeProgress(
                              ch,
                              Math.max(1, Number(progressInputs[ch.id] || 1)),
                              evidenceInputs[ch.id]
                            )
                          }
                          className="min-h-[34px] px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                        >
                          Log Progress
                        </button>
                        <button
                          type="button"
                          onClick={() => onLeaveChallenge(ch)}
                          className="min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                        >
                          Leave
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {ch.rulesSummary}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewChallenge(ch)}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      Preview &amp; Join
                    </button>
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
                <div className="space-y-0.5">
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
                  </p>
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
