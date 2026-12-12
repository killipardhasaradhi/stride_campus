import React, { useState } from 'react';
import { Flag, HelpCircle, ShieldCheck, Users } from 'lucide-react';
import {
  AuditLogItem,
  ChallengeItem,
  ReportItem,
  SupportTicketItem,
  UserProfile,
} from '../types/platform';
import { InitialAvatar } from './BrandLogo';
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
} from './ui/Primitives';

interface AdminModerationViewProps {
  reports: ReportItem[];
  auditLogs: AuditLogItem[];
  allUsers: UserProfile[];
  challenges: ChallengeItem[];
  supportTickets: SupportTicketItem[];
  onResolveReport: (
    rep: ReportItem,
    status: 'resolved' | 'dismissed',
    note: string
  ) => Promise<void>;
  onWarnOrSuspendUser: (
    targetUser: UserProfile,
    action: 'warn' | 'suspend' | 'activate',
    warningMessage: string
  ) => Promise<void>;
  onFlagChallenge: (ch: ChallengeItem, flagged: boolean) => Promise<void>;
  onReplySupportTicket: (
    ticket: SupportTicketItem,
    status: SupportTicketItem['status'],
    reply: string
  ) => Promise<void>;
}

type AdminSection = 'queues' | 'users' | 'support' | 'logs';

export const AdminModerationView: React.FC<AdminModerationViewProps> = ({
  reports,
  auditLogs,
  allUsers,
  challenges,
  supportTickets,
  onResolveReport,
  onWarnOrSuspendUser,
  onFlagChallenge,
  onReplySupportTicket,
}) => {
  const [adminTab, setAdminTab] = useState<AdminSection>('queues');
  const [warnTexts, setWarnTexts] = useState<Record<string, string>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  const openReports = reports.filter((r) => r.status === 'open').length;
  const openTickets = supportTickets.filter((t) => t.status !== 'resolved').length;

  return (
    <div className="space-y-5">
      <Surface className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-[#111827] dark:text-[#F3F4F6] inline-flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
            Administration &amp; Moderation
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Essential V1 moderation for reports, challenge fairness, accounts, support, and audit
            logs.
          </p>
        </div>
        <span className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
          {allUsers.length} users · {challenges.length} challenges
        </span>
      </Surface>

      <SegmentedTabs<AdminSection>
        ariaLabel="Admin sections"
        layoutId="adminTabIndicator"
        value={adminTab}
        onChange={setAdminTab}
        items={[
          { id: 'queues', label: 'Reports & Challenges', count: openReports },
          { id: 'users', label: 'Users', count: allUsers.length },
          { id: 'support', label: 'Support Inbox', count: openTickets },
          { id: 'logs', label: 'Audit Logs', count: auditLogs.length },
        ]}
      />

      {adminTab === 'queues' && (
        <Surface className="p-5 space-y-5">
          <SectionHeader
            title="Challenge Moderation & Reports"
            description="Flag or restore challenges and resolve user fairness reports."
            right={<Flag className="w-4 h-4 text-[#6B7280]" />}
          />

          {challenges.length > 0 && (
            <div className="space-y-2 pb-4 border-b border-[#E5E7EB] dark:border-white/[0.08]">
              <p className="text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                Active Challenges ({challenges.length})
              </p>
              <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07] max-h-56 overflow-y-auto">
                {challenges.slice(0, 15).map((ch) => (
                  <div
                    key={ch.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="truncate font-medium text-[#111827] dark:text-[#F3F4F6]">
                      {ch.title}{' '}
                      <span className="text-[#6B7280] dark:text-[#9CA3AF]">({ch.status})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void onFlagChallenge(ch, ch.status !== 'flagged')}
                      className={`${btnSecondary} min-h-[34px] text-xs px-3`}
                    >
                      {ch.status === 'flagged' ? 'Restore' : 'Flag'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {reports.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No reports in queue"
              description="Fairness and moderation reports will appear here."
            />
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      [{rep.targetType}] {rep.reason}
                    </p>
                    <StatusText tone={rep.status === 'open' ? 'amber' : 'neutral'} className="mt-1">
                      Status: {rep.status}
                    </StatusText>
                  </div>
                  {rep.status === 'open' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void onResolveReport(rep, 'resolved', 'Reviewed and actioned')}
                        className={`${btnPrimary} min-h-[34px] text-xs px-3`}
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => void onResolveReport(rep, 'dismissed', 'No violation found')}
                        className={`${btnSecondary} min-h-[34px] text-xs px-3`}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}

      {adminTab === 'users' && (
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title={`User Accounts (${allUsers.length})`}
            description="Issue account warnings, suspend access, or restore accounts."
            right={<Users className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />}
          />
          <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07] max-h-[30rem] overflow-y-auto">
            {allUsers.map((u) => (
              <div key={u.uid} className="py-3.5 space-y-2.5 text-xs">
                <div className="flex items-center gap-2.5">
                  <InitialAvatar name={u.displayName} size="xs" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#111827] dark:text-[#F3F4F6] truncate">
                      {u.displayName}{' '}
                      <span className="font-normal text-[#6B7280]">@{u.username}</span>
                    </p>
                    <p className="text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                      Role: {u.role} · Lv {u.level} · {u.xp} XP
                    </p>
                  </div>
                </div>
                {u.role !== 'admin' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={warnTexts[u.uid] || ''}
                      onChange={(e) =>
                        setWarnTexts((prev) => ({ ...prev, [u.uid]: e.target.value }))
                      }
                      placeholder="Moderation note..."
                      className={`${inputClass} flex-1 min-w-[160px] min-h-[36px] text-xs`}
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await onWarnOrSuspendUser(
                          u,
                          'warn',
                          (warnTexts[u.uid] || '').trim() || 'Please follow platform guidelines.'
                        );
                        setWarnTexts((prev) => ({ ...prev, [u.uid]: '' }));
                      }}
                      className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                    >
                      Warn
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onWarnOrSuspendUser(
                          u,
                          'suspend',
                          (warnTexts[u.uid] || '').trim() || 'Account suspended due to review.'
                        );
                        setWarnTexts((prev) => ({ ...prev, [u.uid]: '' }));
                      }}
                      className={`${btnDanger} min-h-[36px] text-xs px-3`}
                    >
                      Suspend
                    </button>
                    <button
                      type="button"
                      onClick={() => void onWarnOrSuspendUser(u, 'activate', '')}
                      className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                    >
                      Restore
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Surface>
      )}

      {adminTab === 'support' && (
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title="Support Tickets"
            description="Respond to user bug reports and account inquiries."
          />
          {supportTickets.length === 0 ? (
            <EmptyState
              icon={HelpCircle}
              title="No support tickets"
              description="Submitted student support tickets will appear here."
            />
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07]">
              {supportTickets.map((t) => (
                <div key={t.id} className="py-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      [{t.category}] {t.subject}
                    </span>
                    <StatusText tone={t.status === 'resolved' ? 'emerald' : 'amber'}>
                      {t.status}
                    </StatusText>
                  </div>
                  <p className="text-[#6B7280] dark:text-[#9CA3AF]">
                    From {t.userName}: {t.message}
                  </p>
                  {t.status !== 'resolved' && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={ticketReplies[t.id] || ''}
                        onChange={(e) =>
                          setTicketReplies((p) => ({ ...p, [t.id]: e.target.value }))
                        }
                        placeholder="Write resolution reply..."
                        className={`${inputClass} flex-1 min-h-[36px] text-xs`}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await onReplySupportTicket(
                            t,
                            'resolved',
                            (ticketReplies[t.id] || '').trim() || 'Resolved by admin.'
                          );
                          setTicketReplies((p) => ({ ...p, [t.id]: '' }));
                        }}
                        className={`${btnPrimary} min-h-[36px] text-xs px-3`}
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

      {adminTab === 'logs' && (
        <Surface className="p-5 space-y-4">
          <SectionHeader
            title="Administrative Audit Logs"
            description="Immutable trail of administrative actions."
          />
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] py-4">
              No audit entries recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.07] max-h-96 overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                  <p className="font-semibold text-[#111827] dark:text-[#F3F4F6] font-mono">
                    {log.action} · {log.targetType} ({log.targetId})
                  </p>
                  <p className="text-[#6B7280] dark:text-[#9CA3AF]">
                    {log.details || log.actorEmail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}
    </div>
  );
};
