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
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Administration &amp; Moderation Console
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Restricted strictly to verified platform administrator (pardhukilli273@gmail.com).
            </p>
          </div>
          <span className="text-xs font-mono text-zinc-500">
            {allUsers.length} users · {challenges.length} challenges
          </span>
        </div>

        {/* Queue Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Pending Organisers</p>
            <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {pendingOrganisers}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Open Reports</p>
            <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {openReports}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Verification Queue</p>
            <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {pendingSubmissions}
              {suspiciousCount > 0 && (
                <span className="text-xs text-red-600 ml-1.5">({suspiciousCount} flagged)</span>
              )}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Support Tickets</p>
            <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {openTicketsCount}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Pending Fulfilments</p>
            <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
              {pendingFulfilments}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* User Management (ADM-02) */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              User Moderation ({allUsers.length})
            </h3>
          </div>
          {allUsers.length === 0 ? (
            <p className="text-xs text-zinc-500 py-3">No registered student records loaded.</p>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-80 overflow-y-auto">
              {allUsers.map((u) => (
                <div key={u.uid} className="py-3 space-y-2 text-xs">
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
                        <p className="text-zinc-500 tabular-nums">
                          Role: {u.role} · Lv {u.level} · {u.xp} XP
                        </p>
                      </div>
                    </div>
                  </div>
                  {onWarnOrSuspendUser && u.role !== 'admin' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={warnTexts[u.uid] || ''}
                        onChange={(e) =>
                          setWarnTexts((prev) => ({ ...prev, [u.uid]: e.target.value }))
                        }
                        placeholder="Warning / moderation notice..."
                        className="flex-1 min-w-[150px] px-2.5 py-1 text-xs rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800"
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
                        className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-semibold"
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
                        className="px-2.5 py-1 rounded-md bg-red-600 text-white font-semibold"
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        onClick={() => onWarnOrSuspendUser(u, 'activate', '')}
                        className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700"
                      >
                        Restore
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Support Tickets Inbox */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-blue-600" />
              Help &amp; Support Inbox
            </h3>
            <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setTicketFilter('open')}
                className={`px-2 py-0.5 rounded font-semibold ${
                  ticketFilter === 'open'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white'
                    : 'text-zinc-500'
                }`}
              >
                Open ({openTicketsCount})
              </button>
              <button
                type="button"
                onClick={() => setTicketFilter('all')}
                className={`px-2 py-0.5 rounded font-semibold ${
                  ticketFilter === 'all'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white'
                    : 'text-zinc-500'
                }`}
              >
                All ({supportTickets.length})
              </button>
            </div>
          </div>

          {visibleTickets.length === 0 ? (
            <p className="text-xs text-zinc-500 py-3">No support tickets in this queue.</p>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-80 overflow-y-auto">
              {visibleTickets.map((t) => (
                <div key={t.id} className="py-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-950 dark:text-white">
                      [{t.category.replace('_', ' ')}] {t.subject}
                    </span>
                    <span className="capitalize font-mono text-zinc-500">{t.status}</span>
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300">
                    From {t.userName}: {t.message}
                  </p>
                  {t.status !== 'resolved' && onReplySupportTicket && (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={ticketReplies[t.id] || ''}
                        onChange={(e) =>
                          setTicketReplies((p) => ({ ...p, [t.id]: e.target.value }))
                        }
                        placeholder="Write resolution reply..."
                        className="flex-1 px-2.5 py-1 text-xs rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800"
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
                        className="px-2.5 py-1 rounded-md bg-blue-600 text-white font-semibold"
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* College Verification & Organiser Approval */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white border-b border-zinc-100 dark:border-zinc-800 pb-3">
            College Verification &amp; Organiser Approvals
          </h3>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-zinc-500">Colleges ({colleges.length})</p>
            {colleges.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">No college verification requests yet.</p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {colleges.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs py-2.5 gap-3">
                    <span className="text-zinc-800 dark:text-zinc-200">
                      {c.name} ·{' '}
                      <span
                        className={
                          c.verified
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400 font-semibold'
                        }
                      >
                        {c.verified ? 'Verified' : 'Unverified'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onVerifyCollege(c, !c.verified)}
                      className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                    >
                      {c.verified ? 'Revoke' : 'Verify College'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <p className="text-xs font-semibold text-zinc-500">Organiser Requests</p>
            {organiserRequests.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">No organiser applications in queue.</p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {organiserRequests.map((req) => (
                  <div key={req.id} className="flex items-center justify-between text-xs py-2.5 gap-3">
                    <div>
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {req.displayName || req.userId} · {req.collegeName || req.collegeId}
                      </p>
                      <p className="text-zinc-500 mt-0.5 capitalize">
                        {req.department} · Status: {req.status}
                      </p>
                    </div>
                    {req.status === 'pending' && (
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReviewOrganiser(req, 'approved')}
                          className="px-2.5 py-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onReviewOrganiser(req, 'rejected')}
                          className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Reports, Challenge Moderation & Verification Appeals */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white border-b border-zinc-100 dark:border-zinc-800 pb-3">
            Reports, Challenges &amp; Verification Queue
          </h3>

          {challenges.length > 0 && onFlagChallenge && (
            <div className="space-y-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <p className="text-xs font-semibold text-zinc-500 inline-flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5" />
                Challenge Moderation ({challenges.length})
              </p>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-40 overflow-y-auto">
                {challenges.slice(0, 12).map((ch) => (
                  <div key={ch.id} className="py-2 flex items-center justify-between text-xs gap-2">
                    <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                      {ch.title}{' '}
                      <span className="text-zinc-400">({ch.status})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onFlagChallenge(ch, ch.status !== 'flagged')}
                      className={`px-2 py-0.5 rounded font-semibold shrink-0 ${
                        ch.status === 'flagged'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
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
            <p className="text-xs text-zinc-500 py-4">No open reports or verification submissions.</p>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-72 overflow-y-auto">
              {reports.map((rep) => (
                <div key={rep.id} className="flex items-center justify-between text-xs py-2.5 gap-3">
                  <div>
                    <p className="font-semibold text-zinc-950 dark:text-white">
                      Report [{rep.targetType}]: {rep.reason}
                    </p>
                    <p className="text-zinc-500 capitalize mt-0.5">Status: {rep.status}</p>
                  </div>
                  {rep.status === 'open' && (
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResolveReport(rep, 'resolved', 'Reviewed and actioned')}
                        className="px-2.5 py-1 rounded-md bg-blue-600 text-white hover:bg-blue-700 font-semibold"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveReport(rep, 'dismissed', 'No violation found')}
                        className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {submissions.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between text-xs py-2.5 gap-3">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                      Submission ({sub.challengeTitle || sub.challengeId}):{' '}
                      {sub.evidenceNote || 'No note'}
                      {sub.flaggedSuspicious && (
                        <span title="Flagged for suspicious rapid logging" className="inline-flex">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        </span>
                      )}
                    </p>
                    <p className="text-zinc-500 capitalize">
                      Status: {sub.status}
                      {sub.appealReason ? ` · Appeal: ${sub.appealReason}` : ''}
                    </p>
                  </div>
                  {(sub.status === 'pending' || sub.status === 'appealed') && (
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onReviewSubmission(sub, 'approved')}
                        className="px-2.5 py-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewSubmission(sub, 'rejected')}
                        className="px-2.5 py-1 rounded-md bg-red-600 text-white hover:bg-red-700 font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Reward & Sponsor Administration */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <h3 className="text-base font-bold text-zinc-950 dark:text-white border-b border-zinc-100 dark:border-zinc-800 pb-3">
            Rewards &amp; Fulfilment Administration
          </h3>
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
              className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
            />
            <select
              value={rwType}
              onChange={(e) => setRwType(e.target.value as RewardItem['type'])}
              className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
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
              className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white tabular-nums"
            />
            <input
              type="text"
              value={rwSponsor}
              onChange={(e) => setRwSponsor(e.target.value)}
              placeholder="Sponsor name (if sponsored)"
              className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
            />
            <input
              type="text"
              value={rwDesc}
              onChange={(e) => setRwDesc(e.target.value)}
              placeholder="Reward description"
              className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
            />
            <div>
              <input
                type="date"
                value={rwExpiresAt}
                onChange={(e) => setRwExpiresAt(e.target.value)}
                aria-label="Reward expiration date"
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
              />
            </div>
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
            <button
              type="submit"
              className="sm:col-span-2 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              Publish Reward
            </button>
          </form>

          {pendingFulfilments > 0 && (
            <div className="space-y-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <p className="text-xs font-semibold text-zinc-500">Pending Fulfilment</p>
              {redemptions
                .filter((r) => r.fulfilmentStatus !== 'fulfilled')
                .map((rd) => (
                  <div key={rd.id} className="flex items-center justify-between text-xs py-1">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {rd.rewardTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => onFulfilRedemption(rd)}
                      className="px-2.5 py-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
                    >
                      Mark Fulfilled
                    </button>
                  </div>
                ))}
            </div>
          )}
        </section>

        {/* Immutable Audit Logs */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              Administrative Audit Logs
            </h3>
            <span className="text-xs text-zinc-400 tabular-nums">{auditLogs.length} entries</span>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">No audit entries recorded yet.</p>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-80 overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                  <p className="font-semibold text-zinc-800 dark:text-zinc-200 font-mono">
                    {log.action} · {log.targetType} ({log.targetId})
                  </p>
                  <p className="text-zinc-500">{log.details || log.actorEmail}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
