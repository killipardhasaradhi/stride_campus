import React, { useState } from 'react';
import {
  AlertTriangle,
  Flag,
  HelpCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  AuditLogItem,
  ChallengeItem,
  CollegeItem,
  OrganiserRequestItem,
  RedemptionItem,
  ReportItem,
  RewardItem,
  SupportTicketItem,
  UserProfile,
  VerificationSubmission,
} from '../types/platform';
import { UserAvatar } from './UserAvatar';
import {
  EmptyState,
  SectionHeader,
  SegmentedTabs,
  StatusText,
  Surface,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
  selectClass,
} from './ui/Primitives';

interface AdminModerationViewProps {
  colleges: CollegeItem[];
  organiserRequests: OrganiserRequestItem[];
  reports: ReportItem[];
  submissions: VerificationSubmission[];
  redemptions: RedemptionItem[];
  auditLogs: AuditLogItem[];
  allUsers?: UserProfile[];
  challenges?: ChallengeItem[];
  supportTickets?: SupportTicketItem[];
  onVerifyCollege: (college: CollegeItem, verified: boolean) => Promise<void>;
  onReviewOrganiser: (req: OrganiserRequestItem, status: 'approved' | 'rejected') => Promise<void>;
  onResolveReport: (
    rep: ReportItem,
    status: 'resolved' | 'dismissed',
    note: string
  ) => Promise<void>;
  onReviewSubmission: (
    sub: VerificationSubmission,
    status: 'approved' | 'rejected'
  ) => Promise<void>;
  onFulfilRedemption: (rd: RedemptionItem) => Promise<void>;
  onCreateReward: (payload: {
    title: string;
    description: string;
    type: RewardItem['type'];
    costCoins: number;
    sponsorName: string;
    fulfilmentConfirmed: boolean;
    expiresAt?: string;
  }) => Promise<void>;
  onWarnOrSuspendUser?: (
    targetUser: UserProfile,
    action: 'warn' | 'suspend' | 'activate',
    warningMessage: string
  ) => Promise<void>;
  onFlagChallenge?: (ch: ChallengeItem, flagged: boolean) => Promise<void>;
  onReplySupportTicket?: (
    ticket: SupportTicketItem,
    status: SupportTicketItem['status'],
    reply: string
  ) => Promise<void>;
}

type AdminSection = 'queues' | 'users' | 'colleges' | 'support' | 'rewards';

export const AdminModerationView: React.FC<AdminModerationViewProps> = ({
  colleges,
  organiserRequests,
  reports,
  submissions,
  redemptions,
  auditLogs,
  allUsers = [],
  challenges = [],
  supportTickets = [],
  onVerifyCollege,
  onReviewOrganiser,
  onResolveReport,
  onReviewSubmission,
  onFulfilRedemption,
  onCreateReward,
  onWarnOrSuspendUser,
  onFlagChallenge,
  onReplySupportTicket,
}) => {
  const [adminTab, setAdminTab] = useState<AdminSection>('queues');

  const [rwTitle, setRwTitle] = useState('');
  const [rwDesc, setRwDesc] = useState('');
  const [rwType, setRwType] = useState<RewardItem['type']>('virtual_item');
  const [rwCost, setRwCost] = useState(50);
  const [rwSponsor, setRwSponsor] = useState('');
  const [rwExpiresAt, setRwExpiresAt] = useState('');
  const [rwConfirmed, setRwConfirmed] = useState(true);

  const [warnTexts, setWarnTexts] = useState<Record<string, string>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [ticketFilter, setTicketFilter] = useState<'open' | 'all'>('open');

  const pendingOrganisers = organiserRequests.filter((r) => r.status === 'pending').length;
  const openReports = reports.filter((r) => r.status === 'open').length;
  const pendingSubmissions = submissions.filter(
    (s) => s.status === 'pending' || s.status === 'appealed'
  ).length;
  const suspiciousCount = submissions.filter((s) => s.flaggedSuspicious).length;
  const openTicketsCount = supportTickets.filter((t) => t.status !== 'resolved').length;
  const pendingFulfilments = redemptions.filter((r) => r.fulfilmentStatus !== 'fulfilled').length;

  const visibleTickets = supportTickets.filter((t) =>
    ticketFilter === 'open' ? t.status !== 'resolved' : true
  );

  return (
    <div className="space-y-5">
      {/* Header & Unified 5-Cell Summary Strip */}
      <Surface className="overflow-hidden">
        <div className="p-5 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/[0.08]">
          <div>
            <h2 className="text-[16px] font-semibold tracking-tight text-zinc-950 dark:text-white inline-flex items-center gap-2">
              <ShieldCheck className="w-4.5 h-4.5 text-blue-500" />
              Administration &amp; Moderation Console
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Restricted to verified platform administrator (pardhukilli273@gmail.com).
            </p>
          </div>
          <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
            {allUsers.length} users · {challenges.length} challenges
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 dark:divide-white/[0.08]">
          <div className="p-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Pending Organisers</p>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {pendingOrganisers}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Open Reports</p>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {openReports}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Verification Queue</p>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {pendingSubmissions}
              {suspiciousCount > 0 && (
                <span className="text-xs text-rose-500 ml-1.5">({suspiciousCount} flagged)</span>
              )}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Support Tickets</p>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {openTicketsCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Pending Fulfilments</p>
            <p className="text-xl font-semibold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {pendingFulfilments}
            </p>
          </div>
        </div>
      </Surface>

      {/* Focused Operational Workspace Switcher */}
      <SegmentedTabs<AdminSection>
        ariaLabel="Admin operational queues"
        value={adminTab}
        onChange={setAdminTab}
        items={[
          { id: 'queues', label: 'Reports & Queue', count: openReports + pendingSubmissions },
          { id: 'users', label: 'Users', count: allUsers.length },
          { id: 'colleges', label: 'Colleges & Organisers', count: pendingOrganisers },
          { id: 'support', label: 'Support Inbox', count: openTicketsCount },
          { id: 'rewards', label: 'Rewards & Logs', count: pendingFulfilments },
        ]}
      />

      {/* Reports, Challenge Moderation & Verification Appeals */}
      {adminTab === 'queues' && (
        <Surface className="p-5 space-y-5">
          <SectionHeader
            title="Reports, Challenges & Verification Queue"
            description="Review flagged challenges, user reports, and verification appeals."
            right={<Flag className="w-4 h-4 text-zinc-400" />}
          />

          {challenges.length > 0 && onFlagChallenge && (
            <div className="space-y-2.5 pb-4 border-b border-zinc-200/80 dark:border-white/[0.07]">
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5" />
                Challenge Moderation ({challenges.length})
              </p>
              <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] max-h-56 overflow-y-auto">
                {challenges.slice(0, 12).map((ch) => (
                  <div
                    key={ch.id}
                    className="py-2.5 flex items-center justify-between text-xs gap-3"
                  >
                    <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                      {ch.title}{' '}
                      <span className="text-zinc-400 dark:text-zinc-500">({ch.status})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onFlagChallenge(ch, ch.status !== 'flagged')}
                      className={`${btnSecondary} min-h-[32px] text-xs px-2.5 shrink-0 ${
                        ch.status === 'flagged'
                          ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                          : 'text-rose-600 dark:text-rose-400 border-rose-500/30'
                      }`}
                    >
                      {ch.status === 'flagged' ? 'Unflag' : 'Flag'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {reports.length === 0 && submissions.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="Queue is clear"
              description="No open reports or pending verification appeals right now."
            />
          ) : (
            <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] max-h-96 overflow-y-auto">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between text-xs py-3 gap-3"
                >
                  <div>
                    <p className="font-semibold text-zinc-950 dark:text-white">
                      Report [{rep.targetType}]: {rep.reason}
                    </p>
                    <StatusText
                      tone={rep.status === 'open' ? 'amber' : 'neutral'}
                      className="capitalize mt-1"
                    >
                      Status: {rep.status}
                    </StatusText>
                  </div>
                  {rep.status === 'open' && (
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResolveReport(rep, 'resolved', 'Reviewed and actioned')}
                        className={`${btnPrimary} min-h-[34px] text-xs px-3`}
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveReport(rep, 'dismissed', 'No violation found')}
                        className={`${btnSecondary} min-h-[34px] text-xs px-3`}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between text-xs py-3 gap-3"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                      Submission ({sub.challengeTitle || sub.challengeId}):{' '}
                      {sub.evidenceNote || 'No note'}
                      {sub.flaggedSuspicious && (
                        <span title="Flagged for suspicious rapid logging" className="inline-flex">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        </span>
                      )}
                    </p>
                    <p className="text-zinc-500 dark:text-zinc-400 capitalize">
                      Status: {sub.status}
                      {sub.appealReason ? ` · Appeal: ${sub.appealReason}` : ''}
                    </p>
                  </div>
                  {(sub.status === 'pending' || sub.status === 'appealed') && (
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onReviewSubmission(sub, 'approved')}
                        className="inline-flex items-center justify-center min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewSubmission(sub, 'rejected')}
                        className={`${btnDanger} min-h-[34px] text-xs px-3`}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}

      {/* User Management */}
      {adminTab === 'users' && (
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title={`User Moderation (${allUsers.length})`}
            description="Issue warnings, suspend accounts, or restore verified student access."
            right={<Users className="w-4 h-4 text-blue-500" />}
          />
          {allUsers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No student records loaded"
              description="Registered student profiles will appear here once loaded."
            />
          ) : (
            <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] max-h-[32rem] overflow-y-auto">
              {allUsers.map((u) => (
                <div key={u.uid} className="py-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar
                        displayName={u.displayName}
                        avatarId={u.avatarId}
                        photoDataUrl={u.photoDataUrl}
                        avatarFrame={u.avatarFrame}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-950 dark:text-white truncate">
                          {u.displayName}{' '}
                          <span className="font-normal text-zinc-400">@{u.username}</span>
                        </p>
                        <p className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                          Role: {u.role} · Lv {u.level} · {u.xp} XP
                        </p>
                      </div>
                    </div>
                  </div>
                  {onWarnOrSuspendUser && u.role !== 'admin' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={warnTexts[u.uid] || ''}
                        onChange={(e) =>
                          setWarnTexts((prev) => ({ ...prev, [u.uid]: e.target.value }))
                        }
                        placeholder="Warning / moderation notice..."
                        className={`${inputClass} flex-1 min-w-[160px] h-9 text-xs`}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const msg =
                            (warnTexts[u.uid] || '').trim() ||
                            'Please follow fair-play challenge & community guidelines.';
                          await onWarnOrSuspendUser(u, 'warn', msg);
                          setWarnTexts((prev) => ({ ...prev, [u.uid]: '' }));
                        }}
                        className={`${btnSecondary} min-h-[34px] text-xs px-3 text-amber-600 dark:text-amber-400 border-amber-500/30`}
                      >
                        Warn
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const msg =
                            (warnTexts[u.uid] || '').trim() ||
                            'Account suspended due to policy review.';
                          await onWarnOrSuspendUser(u, 'suspend', msg);
                          setWarnTexts((prev) => ({ ...prev, [u.uid]: '' }));
                        }}
                        className={`${btnDanger} min-h-[34px] text-xs px-3`}
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        onClick={() => onWarnOrSuspendUser(u, 'activate', '')}
                        className={`${btnSecondary} min-h-[34px] text-xs px-3`}
                      >
                        Restore
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}

      {/* College Verification & Organiser Approval */}
      {adminTab === 'colleges' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <Surface className="p-5 space-y-4">
            <SectionHeader
              title={`Colleges (${colleges.length})`}
              description="Verify official campus domains before opening campus leagues."
            />
            {colleges.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3">
                No college verification requests yet.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
                {colleges.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between text-xs py-3 gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium text-zinc-900 dark:text-white">{c.name}</p>
                      <StatusText tone={c.verified ? 'emerald' : 'amber'}>
                        {c.verified ? 'Verified' : 'Unverified'}
                      </StatusText>
                    </div>
                    <button
                      type="button"
                      onClick={() => onVerifyCollege(c, !c.verified)}
                      className={`${btnSecondary} min-h-[34px] text-xs px-3 shrink-0`}
                    >
                      {c.verified ? 'Revoke' : 'Verify College'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Surface>

          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Organiser Requests"
              description="Approve verified student council or department representatives."
            />
            {organiserRequests.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3">
                No organiser applications in queue.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
                {organiserRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between text-xs py-3 gap-3"
                  >
                    <div>
                      <p className="font-semibold text-zinc-900 dark:text-white">
                        {req.displayName || req.userId} · {req.collegeName || req.collegeId}
                      </p>
                      <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 capitalize">
                        {req.department} · Status: {req.status}
                      </p>
                    </div>
                    {req.status === 'pending' && (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReviewOrganiser(req, 'approved')}
                          className="inline-flex items-center justify-center min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onReviewOrganiser(req, 'rejected')}
                          className={`${btnSecondary} min-h-[34px] text-xs px-3`}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>
      )}

      {/* Help & Support Inbox */}
      {adminTab === 'support' && (
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title="Help & Support Inbox"
            description="Respond to user bug reports, account questions, and fairness appeals."
            right={
              <SegmentedTabs<'open' | 'all'>
                ariaLabel="Support ticket filter"
                value={ticketFilter}
                onChange={setTicketFilter}
                items={[
                  { id: 'open', label: 'Open', count: openTicketsCount },
                  { id: 'all', label: 'All', count: supportTickets.length },
                ]}
              />
            }
          />

          {visibleTickets.length === 0 ? (
            <EmptyState
              icon={HelpCircle}
              title="No support tickets in this view"
              description="Submitted tickets from student accounts will appear here."
            />
          ) : (
            <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] max-h-[30rem] overflow-y-auto">
              {visibleTickets.map((t) => (
                <div key={t.id} className="py-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-950 dark:text-white">
                      [{t.category.replace('_', ' ')}] {t.subject}
                    </span>
                    <StatusText
                      tone={t.status === 'resolved' ? 'emerald' : 'amber'}
                      className="capitalize"
                    >
                      {t.status}
                    </StatusText>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300">
                    From {t.userName}: {t.message}
                  </p>
                  {t.status !== 'resolved' && onReplySupportTicket && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={ticketReplies[t.id] || ''}
                        onChange={(e) =>
                          setTicketReplies((p) => ({ ...p, [t.id]: e.target.value }))
                        }
                        placeholder="Write resolution reply..."
                        className={`${inputClass} flex-1 h-9 text-xs`}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await onReplySupportTicket(
                            t,
                            'resolved',
                            (ticketReplies[t.id] || '').trim() || 'Resolved by platform admin.'
                          );
                          setTicketReplies((p) => ({ ...p, [t.id]: '' }));
                        }}
                        className={`${btnPrimary} min-h-[34px] text-xs px-3`}
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}

      {/* Rewards & Immutable Audit Logs */}
      {adminTab === 'rewards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Rewards & Fulfilment Administration"
              description="Publish store items or mark pending sponsor redemptions fulfilled."
            />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!rwTitle.trim()) return;
                await onCreateReward({
                  title: rwTitle.trim(),
                  description: rwDesc.trim(),
                  type: rwType,
                  costCoins: rwCost,
                  sponsorName: rwSponsor.trim(),
                  fulfilmentConfirmed: rwConfirmed,
                  expiresAt: rwExpiresAt || undefined,
                });
                setRwTitle('');
                setRwDesc('');
                setRwExpiresAt('');
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <input
                type="text"
                required
                value={rwTitle}
                onChange={(e) => setRwTitle(e.target.value)}
                placeholder="Reward title"
                className={inputClass}
              />
              <select
                value={rwType}
                onChange={(e) => setRwType(e.target.value as RewardItem['type'])}
                className={`${selectClass} w-full`}
              >
                <option value="virtual_item">Virtual item</option>
                <option value="avatar_pack">Avatar pack</option>
                <option value="sponsored_reward">Sponsored reward</option>
              </select>
              <input
                type="number"
                min={0}
                value={rwCost}
                onChange={(e) => setRwCost(Number(e.target.value))}
                placeholder="Coin cost"
                className={`${inputClass} tabular-nums`}
              />
              <input
                type="text"
                value={rwSponsor}
                onChange={(e) => setRwSponsor(e.target.value)}
                placeholder="Sponsor name (if sponsored)"
                className={inputClass}
              />
              <input
                type="text"
                value={rwDesc}
                onChange={(e) => setRwDesc(e.target.value)}
                placeholder="Reward description"
                className={inputClass}
              />
              <input
                type="date"
                value={rwExpiresAt}
                onChange={(e) => setRwExpiresAt(e.target.value)}
                aria-label="Reward expiration date"
                className={inputClass}
              />
              <div className="sm:col-span-2 flex items-center justify-between gap-2 py-1">
                <span className="text-xs text-zinc-600 dark:text-zinc-300">
                  Fulfilment arrangement confirmed
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rwConfirmed}
                  aria-label="Fulfilment arrangement confirmed"
                  onClick={() => setRwConfirmed((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    rwConfirmed ? 'bg-blue-600' : 'bg-zinc-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      rwConfirmed ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <button type="submit" className={`${btnPrimary} sm:col-span-2`}>
                Publish Reward
              </button>
            </form>

            {pendingFulfilments > 0 && (
              <div className="space-y-2 pt-3 border-t border-zinc-200/80 dark:border-white/[0.07]">
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Pending Fulfilment
                </p>
                {redemptions
                  .filter((r) => r.fulfilmentStatus !== 'fulfilled')
                  .map((rd) => (
                    <div key={rd.id} className="flex items-center justify-between text-xs py-1.5">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {rd.rewardTitle}
                      </span>
                      <button
                        type="button"
                        onClick={() => onFulfilRedemption(rd)}
                        className="inline-flex items-center justify-center min-h-[32px] px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                      >
                        Mark Fulfilled
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </Surface>

          <Surface className="p-5 space-y-4">
            <SectionHeader
              title="Administrative Audit Logs"
              right={
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {auditLogs.length} entries
                </span>
              }
            />
            {auditLogs.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4">
                No audit entries recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] max-h-96 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200 font-mono">
                      {log.action} · {log.targetType} ({log.targetId})
                    </p>
                    <p className="text-zinc-500 dark:text-zinc-400">
                      {log.details || log.actorEmail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>
      )}
    </div>
  );
};
