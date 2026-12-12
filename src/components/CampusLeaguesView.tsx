import React, { useState } from 'react';
import {
  Building2,
  CalendarCheck,
  Flag,
  Megaphone,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ChallengeItem,
  CollegeAnnouncement,
  CollegeItem,
  CompetitionEntryItem,
  CompetitionItem,
  CompetitionScope,
  FriendshipItem,
  GroupItem,
  OrganiserRequestItem,
  UserProfile,
} from '../types/platform';
import { UserAvatar } from './UserAvatar';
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

interface CampusLeaguesViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  colleges: CollegeItem[];
  announcements: CollegeAnnouncement[];
  organiserRequest: OrganiserRequestItem | null;
  competitions: CompetitionItem[];
  competitionEntries?: Record<string, CompetitionEntryItem[]>;
  challenges?: ChallengeItem[];
  groups?: GroupItem[];
  publicStudents: UserProfile[];
  friendships: FriendshipItem[];
  onJoinCollege: (college: CollegeItem) => Promise<void>;
  onRegisterCollege: (name: string, city: string, domain: string) => Promise<void>;
  onApplyOrganiser: (college: CollegeItem, department: string, reason: string) => Promise<void>;
  onPostAnnouncement: (
    collegeId: string,
    title: string,
    body: string,
    subCommunity: string,
    isEvent?: boolean,
    eventDate?: string
  ) => Promise<void>;
  onRsvpAnnouncement?: (collegeId: string, ann: CollegeAnnouncement) => Promise<void>;
  onCreateCompetition: (payload: {
    title: string;
    scope: CompetitionScope;
    rules: string;
    collegeId?: string;
    season?: string;
  }) => Promise<void>;
  onJoinCompetition: (comp: CompetitionItem, teamName?: string) => Promise<void>;
  onLoadCompetitionEntries?: (compId: string) => Promise<void>;
  onUpdateCompetition?: (
    comp: CompetitionItem,
    updates: { status: CompetitionItem['status']; winnerName?: string }
  ) => Promise<void>;
  onReportTarget?: (
    targetType: 'community',
    targetId: string,
    reason: string
  ) => Promise<void>;
}

type LeaderboardScope = 'global' | 'friends' | 'group' | 'college' | 'department' | 'hostel';
type LeaderboardTimeframe = 'all_time' | 'weekly' | 'monthly';

export const CampusLeaguesView: React.FC<CampusLeaguesViewProps> = ({
  profile,
  isAdmin,
  colleges,
  announcements,
  organiserRequest,
  competitions,
  competitionEntries = {},
  groups = [],
  publicStudents,
  friendships,
  onJoinCollege,
  onRegisterCollege,
  onApplyOrganiser,
  onPostAnnouncement,
  onRsvpAnnouncement,
  onCreateCompetition,
  onJoinCompetition,
  onLoadCompetitionEntries,
  onUpdateCompetition,
  onReportTarget,
}) => {
  const [tab, setTab] = useState<'colleges' | 'competitions' | 'leaderboards'>('colleges');
  const [lbScope, setLbScope] = useState<LeaderboardScope>('global');
  const [lbTimeframe, setLbTimeframe] = useState<LeaderboardTimeframe>('all_time');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.id || '');

  const [newCollegeName, setNewCollegeName] = useState('');
  const [newCollegeCity, setNewCollegeCity] = useState('');
  const [newCollegeDomain, setNewCollegeDomain] = useState('');

  const [orgDept, setOrgDept] = useState(profile.department || 'CSE');
  const [orgReason, setOrgReason] = useState('');

  const [annSubFilter, setAnnSubFilter] = useState('All');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annSub, setAnnSub] = useState('All Campus');
  const [annIsEvent, setAnnIsEvent] = useState(false);
  const [annEventDate, setAnnEventDate] = useState('');

  const [reportCollegeOpen, setReportCollegeOpen] = useState(false);
  const [reportCollegeReason, setReportCollegeReason] = useState('');

  const [compFilter, setCompFilter] = useState<'active' | 'history'>('active');
  const [compTitle, setCompTitle] = useState('');
  const [compScope, setCompScope] = useState<CompetitionScope>('individual');
  const [compSeason, setCompSeason] = useState('Spring Cup 2026');
  const [compRules, setCompRules] = useState(
    'Ranked by total verified XP earned during competition window.'
  );
  const [joinTeamNames, setJoinTeamNames] = useState<Record<string, string>>({});
  const [standingsComp, setStandingsComp] = useState<CompetitionItem | null>(null);
  const [standingsMode, setStandingsMode] = useState<'individual' | 'team'>('individual');
  const [winnerInput, setWinnerInput] = useState('');

  const currentCollege = colleges.find((c) => c.id === profile.collegeId);
  const isApprovedOrg =
    (organiserRequest?.status === 'approved' && organiserRequest.collegeId === profile.collegeId) ||
    isAdmin;

  const filteredAnnouncements = announcements.filter((a) => {
    if (annSubFilter === 'All') return true;
    if (annSubFilter === 'Events') return Boolean(a.isEvent);
    return (a.subCommunity || 'All Campus') === annSubFilter;
  });

  const campusDirectory = currentCollege
    ? publicStudents.filter((s) => s.collegeId === currentCollege.id)
    : [];

  const filteredCompetitions = competitions.filter((c) =>
    compFilter === 'history' ? c.status === 'completed' : c.status !== 'completed'
  );

  const friendUids = new Set(
    friendships.filter((f) => f.status === 'accepted').flatMap((f) => f.participants)
  );
  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || groups[0];
  const groupMemberSet = new Set(selectedGroup?.memberIds || []);

  const getScoreForTimeframe = (u: UserProfile) => {
    if (lbTimeframe === 'weekly') return u.weeklyXp ?? u.xp;
    if (lbTimeframe === 'monthly') return u.monthlyXp ?? u.xp;
    return u.xp;
  };

  const eligibleUsers = [
    ...(profile.showOnLeaderboard ? [profile] : []),
    ...publicStudents.filter((s) => s.uid !== profile.uid && s.showOnLeaderboard),
  ];

  const rankedUsers = eligibleUsers
    .filter((u) => {
      if (lbScope === 'friends') return u.uid === profile.uid || friendUids.has(u.uid);
      if (lbScope === 'group') return groupMemberSet.has(u.uid);
      if (lbScope === 'college') return Boolean(profile.collegeId && u.collegeId === profile.collegeId);
      if (lbScope === 'department')
        return Boolean(
          profile.department &&
            u.department &&
            u.department.toLowerCase() === profile.department.toLowerCase()
        );
      if (lbScope === 'hostel')
        return Boolean(
          profile.hostel && u.hostel && u.hostel.toLowerCase() === profile.hostel.toLowerCase()
        );
      return true;
    })
    .sort((a, b) => getScoreForTimeframe(b) - getScoreForTimeframe(a));

  const myRankIndex = rankedUsers.findIndex((u) => u.uid === profile.uid);

  const activeEntries = standingsComp ? competitionEntries[standingsComp.id] || [] : [];
  const sortedIndividualEntries = [...activeEntries].sort((a, b) => b.score - a.score);
  const teamStandings = Object.values(
    activeEntries.reduce<Record<string, { teamName: string; totalScore: number; members: number }>>(
      (acc, entry) => {
        const name = entry.teamName || 'Individual';
        if (!acc[name]) {
          acc[name] = { teamName: name, totalScore: 0, members: 0 };
        }
        acc[name].totalScore += entry.score;
        acc[name].members += 1;
        return acc;
      },
      {}
    )
  ).sort((a, b) => b.totalScore - a.totalScore);

  return (
    <div className="space-y-5">
      {/* Top Switcher & Active Campus */}
      <Surface className="p-4 flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<'colleges' | 'competitions' | 'leaderboards'>
          ariaLabel="Campus and League sections"
          layoutId="campusLeaguesTabIndicator"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'colleges', label: 'Colleges' },
            { id: 'competitions', label: 'Leagues' },
            { id: 'leaderboards', label: 'Leaderboards' },
          ]}
        />

        {currentCollege && (
          <div className="flex items-center gap-3">
            <p className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-blue-500" />
              Active campus:{' '}
              <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                {currentCollege.name}
              </strong>
            </p>
            {onReportTarget && (
              <button
                type="button"
                onClick={() => setReportCollegeOpen((v) => !v)}
                className={`${btnGhost} text-xs px-2`}
                title="Report community issue"
              >
                <Flag className="w-3.5 h-3.5" />
                Report
              </button>
            )}
          </div>
        )}
      </Surface>

      {reportCollegeOpen && currentCollege && onReportTarget && (
        <Surface className="p-4 flex flex-wrap gap-2 items-center border-rose-500/30">
          <input
            type="text"
            value={reportCollegeReason}
            onChange={(e) => setReportCollegeReason(e.target.value)}
            placeholder={`Report an issue in ${currentCollege.name}...`}
            className={`${inputClass} flex-1 min-w-[200px]`}
          />
          <button
            type="button"
            onClick={async () => {
              if (!reportCollegeReason.trim()) return;
              await onReportTarget('community', currentCollege.id, reportCollegeReason.trim());
              setReportCollegeReason('');
              setReportCollegeOpen(false);
            }}
            className={btnDanger}
          >
            Submit Community Report
          </button>
        </Surface>
      )}

      {/* Colleges & Communities */}
      {tab === 'colleges' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-5">
            <Surface className="p-5 space-y-4">
              <SectionHeader
                title="Verified College Communities"
                description="Join your campus to unlock leagues, events, and peer directory."
                right={<Building2 className="w-4 h-4 text-zinc-400" />}
              />

              {colleges.length === 0 ? (
                <EmptyState
                  icon={Building2}
                  title="No verified colleges yet"
                  description="Submit your college below to request campus verification."
                />
              ) : (
                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
                  {colleges.map((col) => {
                    const isMember = profile.collegeId === col.id;
                    return (
                      <div
                        key={col.id}
                        className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                            {col.name}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                            {col.city || 'Campus'} ·{' '}
                            <span
                              className={
                                col.verified
                                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                  : ''
                              }
                            >
                              {col.verified ? 'Verified' : 'Pending verification'}
                            </span>{' '}
                            · {col.memberCount} members
                          </p>
                        </div>
                        {isMember ? (
                          <StatusText tone="emerald" className="shrink-0">
                            Joined
                          </StatusText>
                        ) : (
                          <button
                            type="button"
                            disabled={!col.verified}
                            onClick={() => onJoinCollege(col)}
                            className={`${btnSecondary} min-h-[36px] text-xs px-3 shrink-0`}
                          >
                            Join
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Surface>

            {/* Campus Member Directory */}
            {currentCollege && (
              <Surface className="p-5 space-y-3">
                <SectionHeader
                  title="Campus Peer Directory"
                  description={`Public student members at ${currentCollege.name}`}
                  right={
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {campusDirectory.length} visible
                    </span>
                  }
                />
                {campusDirectory.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title="No public members yet"
                    description="Students who make their profile public will appear here."
                  />
                ) : (
                  <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] max-h-56 overflow-y-auto">
                    {campusDirectory.map((member) => (
                      <div
                        key={member.uid}
                        className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            displayName={member.displayName}
                            avatarId={member.avatarId}
                            photoDataUrl={member.photoDataUrl}
                            avatarFrame={member.avatarFrame}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-zinc-950 dark:text-white truncate">
                              {member.displayName}
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                              @{member.username}
                              {member.department ? ` · ${member.department}` : ''}
                              {member.hostel ? ` · ${member.hostel}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                          Lv {member.level}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Surface>
            )}

            {/* Submit New College */}
            <Surface className="p-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCollegeName.trim()) return;
                  await onRegisterCollege(
                    newCollegeName.trim(),
                    newCollegeCity.trim(),
                    newCollegeDomain.trim()
                  );
                  setNewCollegeName('');
                  setNewCollegeCity('');
                  setNewCollegeDomain('');
                }}
                className="space-y-3.5"
              >
                <SectionHeader
                  title="Submit College for Verification"
                  description="Campus domains are reviewed by admins before activation."
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={newCollegeName}
                    onChange={(e) => setNewCollegeName(e.target.value)}
                    placeholder="College name"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={newCollegeCity}
                    onChange={(e) => setNewCollegeCity(e.target.value)}
                    placeholder="City"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    value={newCollegeDomain}
                    onChange={(e) => setNewCollegeDomain(e.target.value)}
                    placeholder="Official domain (.edu)"
                    className={inputClass}
                  />
                </div>
                <button type="submit" className={btnSecondary}>
                  Request Verification
                </button>
              </form>
            </Surface>
          </div>

          {/* Right Column: Announcements, Events & Organiser Access */}
          <div className="lg:col-span-6 space-y-5">
            <Surface className="p-5 space-y-4">
              <SectionHeader
                title={currentCollege ? currentCollege.name : 'Campus Announcements & Events'}
                description={`${profile.department ? `Dept: ${profile.department}` : 'Department'} · ${
                  profile.hostel ? `Hostel: ${profile.hostel}` : 'Hostel'
                } · ${profile.batch ? `Batch: ${profile.batch}` : 'Batch'}`}
                right={<Megaphone className="w-4 h-4 text-zinc-400" />}
              />

              <SegmentedTabs<string>
                ariaLabel="Announcement feed filter"
                value={annSubFilter}
                onChange={setAnnSubFilter}
                items={[
                  { id: 'All', label: 'All' },
                  { id: 'All Campus', label: 'All Campus' },
                  { id: 'Department', label: 'Department' },
                  { id: 'Hostel', label: 'Hostel' },
                  { id: 'Class & Batch', label: 'Class & Batch' },
                  { id: 'Events', label: 'Events' },
                ]}
              />

              {isApprovedOrg && currentCollege && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!annTitle.trim() || !annBody.trim()) return;
                    await onPostAnnouncement(
                      currentCollege.id,
                      annTitle.trim(),
                      annBody.trim(),
                      annSub,
                      annIsEvent,
                      annIsEvent && annEventDate ? annEventDate : undefined
                    );
                    setAnnTitle('');
                    setAnnBody('');
                    setAnnIsEvent(false);
                    setAnnEventDate('');
                  }}
                  className={`p-4 space-y-3 ${subSurfaceClass}`}
                >
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Post Official Announcement or Campus Event
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="Announcement or event title"
                      className={inputClass}
                    />
                    <select
                      value={annSub}
                      onChange={(e) => setAnnSub(e.target.value)}
                      className={`${selectClass} w-full`}
                    >
                      <option value="All Campus">All Campus</option>
                      <option value="Department">Department</option>
                      <option value="Hostel">Hostel</option>
                      <option value="Class & Batch">Class &amp; Batch</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                      <input
                        type="checkbox"
                        checked={annIsEvent}
                        onChange={(e) => setAnnIsEvent(e.target.checked)}
                      />
                      Mark as Campus Event (RSVP enabled)
                    </label>
                    {annIsEvent && (
                      <input
                        type="date"
                        value={annEventDate}
                        onChange={(e) => setAnnEventDate(e.target.value)}
                        className={`${inputClass} w-auto h-9 text-xs`}
                      />
                    )}
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Official update for verified college members..."
                    className={textareaClass}
                  />
                  <button type="submit" className={btnPrimary}>
                    Publish Announcement
                  </button>
                </form>
              )}

              {filteredAnnouncements.length === 0 ? (
                <EmptyState
                  icon={Megaphone}
                  title="No announcements yet"
                  description={
                    currentCollege
                      ? 'No updates posted in this sub-community yet.'
                      : 'Join a verified college community to view announcements.'
                  }
                />
              ) : (
                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
                  {filteredAnnouncements.map((a) => {
                    const isGoing = (a.rsvpUserIds || []).includes(profile.uid);
                    const rsvpCount = (a.rsvpUserIds || []).length;
                    return (
                      <div key={a.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              <span className="font-medium text-blue-500">
                                {a.subCommunity || 'Campus'}
                              </span>{' '}
                              · Posted by {a.authorName}
                              {a.isEvent && a.eventDate ? ` · Event: ${a.eventDate}` : ''}
                            </p>
                            <p className="text-sm font-semibold text-zinc-950 dark:text-white mt-0.5">
                              {a.title}
                            </p>
                          </div>
                          {a.isEvent && currentCollege && onRsvpAnnouncement && (
                            <button
                              type="button"
                              onClick={() => onRsvpAnnouncement(currentCollege.id, a)}
                              className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 text-xs font-medium rounded-lg border shrink-0 transition-colors ${
                                isGoing
                                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                                  : 'border-zinc-200 dark:border-white/[0.11] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.06]'
                              }`}
                            >
                              <CalendarCheck className="w-3.5 h-3.5" />
                              {isGoing ? 'Going' : 'RSVP'} ({rsvpCount})
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          {a.body}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </Surface>

            {/* Organiser Application */}
            {currentCollege && (
              <Surface className="p-5 space-y-3.5">
                <SectionHeader
                  title="Campus Organiser Access"
                  description={`Run official hostel and department challenges for ${currentCollege.name}.`}
                  right={<ShieldCheck className="w-4 h-4 text-blue-500" />}
                />
                {organiserRequest ? (
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    Application status for {organiserRequest.collegeName || currentCollege.name}:{' '}
                    <strong className="capitalize text-zinc-950 dark:text-white">
                      {organiserRequest.status}
                    </strong>
                    . Organiser requests are reviewed by platform administrators.
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await onApplyOrganiser(currentCollege, orgDept, orgReason);
                      setOrgReason('');
                    }}
                    className="space-y-3"
                  >
                    <input
                      type="text"
                      required
                      value={orgDept}
                      onChange={(e) => setOrgDept(e.target.value)}
                      placeholder="Department or student council role"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      required
                      value={orgReason}
                      onChange={(e) => setOrgReason(e.target.value)}
                      placeholder="Why are you requesting organiser access?"
                      className={inputClass}
                    />
                    <button type="submit" className={btnPrimary}>
                      Submit Organiser Application
                    </button>
                  </form>
                )}
              </Surface>
            )}
          </div>
        </div>
      )}

      {/* Competitions */}
      {tab === 'competitions' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Surface className="lg:col-span-5 p-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!compTitle.trim()) return;
                  await onCreateCompetition({
                    title: compTitle.trim(),
                    scope: compScope,
                    rules: compRules.trim(),
                    collegeId: currentCollege?.id,
                    season: compSeason.trim() || undefined,
                  });
                  setCompTitle('');
                }}
                className="space-y-4"
              >
                <SectionHeader
                  title="Start Competition or League"
                  description="Official campus leagues unlock for verified college organisers."
                />
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Competition Title
                    </label>
                    <input
                      type="text"
                      required
                      value={compTitle}
                      onChange={(e) => setCompTitle(e.target.value)}
                      placeholder="e.g., Hostel Reading Cup"
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        League Scope
                      </label>
                      <select
                        value={compScope}
                        onChange={(e) => setCompScope(e.target.value as CompetitionScope)}
                        className={`${selectClass} w-full`}
                      >
                        <option value="individual">Individual</option>
                        <option value="friends">Friends</option>
                        <option value="group">Group</option>
                        {(isApprovedOrg || isAdmin) && (
                          <>
                            <option value="hostel">Hostel (Official)</option>
                            <option value="department">Department (Official)</option>
                            <option value="college">College (Official)</option>
                            <option value="inter_college">Inter-college</option>
                          </>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Season / Cup
                      </label>
                      <input
                        type="text"
                        value={compSeason}
                        onChange={(e) => setCompSeason(e.target.value)}
                        placeholder="Spring Cup 2026"
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Scoring Rules
                    </label>
                    <textarea
                      rows={2}
                      value={compRules}
                      onChange={(e) => setCompRules(e.target.value)}
                      className={textareaClass}
                    />
                  </div>
                </div>
                <button type="submit" className={`${btnPrimary} w-full`}>
                  Create Competition
                </button>
              </form>
            </Surface>

            <div className="lg:col-span-7 space-y-3.5">
              <SegmentedTabs<'active' | 'history'>
                ariaLabel="Competition status filter"
                value={compFilter}
                onChange={setCompFilter}
                items={[
                  { id: 'active', label: 'Open & Active' },
                  { id: 'history', label: 'Completed History' },
                ]}
              />

              {filteredCompetitions.length === 0 ? (
                <Surface>
                  <EmptyState
                    icon={Trophy}
                    title={
                      compFilter === 'history'
                        ? 'No completed competitions yet'
                        : 'No active competitions'
                    }
                    description="Create a competition on the left to start tracking campus standings."
                  />
                </Surface>
              ) : (
                filteredCompetitions.map((comp) => (
                  <Surface key={comp.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                          {comp.scope.replace('_', ' ')}
                          {comp.season ? ` · ${comp.season}` : ''} ·{' '}
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            {comp.status}
                          </span>
                          {comp.winnerName ? ` · Winner: ${comp.winnerName}` : ''}
                        </p>
                        <h4 className="text-[15px] font-semibold text-zinc-950 dark:text-white">
                          {comp.title}
                        </h4>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">{comp.rules}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          setStandingsComp(comp);
                          setWinnerInput(comp.winnerName || '');
                          if (onLoadCompetitionEntries) {
                            await onLoadCompetitionEntries(comp.id);
                          }
                        }}
                        className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                      >
                        Standings
                      </button>
                    </div>

                    {comp.status !== 'completed' && (
                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-zinc-200/80 dark:border-white/[0.07]">
                        <input
                          type="text"
                          value={
                            joinTeamNames[comp.id] ??
                            profile.hostel ??
                            profile.department ??
                            ''
                          }
                          onChange={(e) =>
                            setJoinTeamNames((p) => ({ ...p, [comp.id]: e.target.value }))
                          }
                          placeholder="Team / Hostel / Dept name"
                          className={`${inputClass} flex-1 min-w-[160px] h-9 text-xs`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onJoinCompetition(
                              comp,
                              (
                                joinTeamNames[comp.id] ??
                                profile.hostel ??
                                profile.department ??
                                'Individual'
                              ).trim()
                            )
                          }
                          className={`${btnPrimary} min-h-[36px] text-xs px-3.5`}
                        >
                          Enter / Sync Score
                        </button>
                      </div>
                    )}
                  </Surface>
                ))
              )}
            </div>
          </div>

          {/* Standings Modal */}
          {standingsComp && (
            <ModalShell
              title={`${standingsComp.title} Standings`}
              subtitle={`${standingsComp.scope.replace('_', ' ')} · Status: ${standingsComp.status}`}
              onClose={() => setStandingsComp(null)}
            >
              <div className="space-y-4">
                <SegmentedTabs<'individual' | 'team'>
                  ariaLabel="Standings mode"
                  value={standingsMode}
                  onChange={setStandingsMode}
                  items={[
                    { id: 'individual', label: 'Individual', count: sortedIndividualEntries.length },
                    { id: 'team', label: 'Team / Group', count: teamStandings.length },
                  ]}
                />

                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] max-h-64 overflow-y-auto text-xs">
                  {standingsMode === 'individual' ? (
                    sortedIndividualEntries.length === 0 ? (
                      <p className="py-6 text-center text-zinc-500">
                        No entries yet. Join to post your score.
                      </p>
                    ) : (
                      sortedIndividualEntries.map((e, idx) => (
                        <div key={e.id} className="py-2.5 flex items-center justify-between">
                          <span>
                            <strong className="font-mono text-zinc-400 mr-2 tabular-nums">
                              #{idx + 1}
                            </strong>
                            <strong className="text-zinc-950 dark:text-white">
                              {e.participantName}
                            </strong>
                            {e.teamName && (
                              <span className="text-zinc-500 ml-1.5">({e.teamName})</span>
                            )}
                          </span>
                          <span className="font-mono font-semibold text-zinc-950 dark:text-white tabular-nums">
                            {e.score.toLocaleString()} XP
                          </span>
                        </div>
                      ))
                    )
                  ) : teamStandings.length === 0 ? (
                    <p className="py-6 text-center text-zinc-500">No team standings yet.</p>
                  ) : (
                    teamStandings.map((t, idx) => (
                      <div key={t.teamName} className="py-2.5 flex items-center justify-between">
                        <span>
                          <strong className="font-mono text-zinc-400 mr-2 tabular-nums">
                            #{idx + 1}
                          </strong>
                          <strong className="text-zinc-950 dark:text-white">{t.teamName}</strong>
                          <span className="text-zinc-500 ml-1.5">
                            ({t.members} member{t.members === 1 ? '' : 's'})
                          </span>
                        </span>
                        <span className="font-mono font-semibold text-zinc-950 dark:text-white tabular-nums">
                          {t.totalScore.toLocaleString()} XP
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {(standingsComp.creatorId === profile.uid || isAdmin) &&
                  standingsComp.status !== 'completed' &&
                  onUpdateCompetition && (
                    <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.07] space-y-2.5">
                      <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        Organiser / Creator Controls
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {standingsComp.status === 'open' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateCompetition(standingsComp, { status: 'active' });
                              setStandingsComp({ ...standingsComp, status: 'active' });
                            }}
                            className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                          >
                            Start Live Phase
                          </button>
                        )}
                        <input
                          type="text"
                          value={winnerInput}
                          onChange={(e) => setWinnerInput(e.target.value)}
                          placeholder="Winner name or team..."
                          className={`${inputClass} flex-1 min-w-[140px] h-9 text-xs`}
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const finalWinner =
                              winnerInput.trim() ||
                              sortedIndividualEntries[0]?.participantName ||
                              'Completed';
                            await onUpdateCompetition(standingsComp, {
                              status: 'completed',
                              winnerName: finalWinner,
                            });
                            setStandingsComp(null);
                          }}
                          className="inline-flex items-center justify-center min-h-[36px] px-3 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                        >
                          Finalize &amp; Declare Winner
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            </ModalShell>
          )}
        </div>
      )}

      {/* Leaderboards */}
      {tab === 'leaderboards' && (
        <Surface className="p-5 space-y-5">
          <SectionHeader
            title="Standings"
            description="Ranked by verified XP earned (up to 300 XP/day) for opted-in students."
            right={
              <SegmentedTabs<LeaderboardTimeframe>
                ariaLabel="Leaderboard timeframe"
                value={lbTimeframe}
                onChange={setLbTimeframe}
                items={[
                  { id: 'all_time', label: 'All-time' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                ]}
              />
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs<LeaderboardScope>
              ariaLabel="Leaderboard scope"
              value={lbScope}
              onChange={setLbScope}
              items={[
                { id: 'global', label: 'Global' },
                { id: 'friends', label: 'Friends' },
                { id: 'group', label: 'Group' },
                { id: 'college', label: 'College' },
                { id: 'department', label: 'Department' },
                { id: 'hostel', label: 'Hostel' },
              ]}
            />

            {lbScope === 'group' && groups.length > 0 && (
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className={`${selectClass} h-9 text-xs`}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {profile.showOnLeaderboard && myRankIndex >= 0 && (
            <div className={`p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs ${subSurfaceClass}`}>
              <span className="text-zinc-600 dark:text-zinc-300">
                Your {lbScope} standing ({lbTimeframe.replace('_', ' ')}):{' '}
                <strong className="font-mono text-zinc-950 dark:text-white tabular-nums">
                  #{myRankIndex + 1} of {rankedUsers.length}
                </strong>
              </span>
              <span className="font-mono font-semibold text-blue-500 tabular-nums">
                {getScoreForTimeframe(profile).toLocaleString()} XP
              </span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-zinc-500 dark:text-zinc-400">
                  <th className="text-left py-2.5 pr-4 font-semibold w-16">Rank</th>
                  <th className="text-left py-2.5 px-2 font-semibold">Student</th>
                  <th className="text-left py-2.5 px-2 font-semibold">Campus / Dept</th>
                  <th className="text-right py-2.5 px-2 font-semibold">Level</th>
                  <th className="text-right py-2.5 px-2 font-semibold">Best Streak</th>
                  <th className="text-right py-2.5 pl-4 font-semibold">Verified XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                {rankedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-zinc-500 dark:text-zinc-400">
                      No opted-in students for this leaderboard scope yet.
                    </td>
                  </tr>
                ) : (
                  rankedUsers.map((u, idx) => {
                    const isSelf = u.uid === profile.uid;
                    return (
                      <tr
                        key={u.uid}
                        className={
                          isSelf
                            ? 'bg-blue-500/[0.08]'
                            : 'hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors'
                        }
                      >
                        <td className="py-3 pr-4 font-mono tabular-nums font-semibold">
                          <span
                            className={
                              idx === 0
                                ? 'text-amber-500'
                                : idx === 1
                                ? 'text-zinc-400 dark:text-zinc-300'
                                : idx === 2
                                ? 'text-orange-500'
                                : 'text-zinc-400 dark:text-zinc-500'
                            }
                          >
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="py-3 px-2 font-medium text-zinc-950 dark:text-white">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              displayName={u.displayName}
                              avatarId={u.avatarId}
                              photoDataUrl={u.photoDataUrl}
                              avatarFrame={u.avatarFrame}
                              size="xs"
                            />
                            <div className="min-w-0">
                              <span className="truncate font-semibold">{u.displayName}</span>{' '}
                              <span className="text-zinc-400 dark:text-zinc-500 font-normal">
                                @{u.username}
                              </span>
                              {isSelf && (
                                <span className="ml-1.5 text-[11px] font-semibold text-blue-500">
                                  (You)
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-zinc-500 dark:text-zinc-400">
                          {[u.collegeName, u.department, u.hostel].filter(Boolean).join(' · ') ||
                            '—'}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          Lv {u.level}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          {u.streakBest || 0}d
                        </td>
                        <td className="py-3 pl-4 text-right font-mono tabular-nums font-semibold text-zinc-950 dark:text-white">
                          {getScoreForTimeframe(u).toLocaleString()} XP
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Surface>
      )}
    </div>
  );
};
