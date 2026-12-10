import React, { useState } from 'react';
import {
  Building2,
  CalendarCheck,
  CheckCircle2,
  Flag,
  Megaphone,
  ShieldCheck,
  Trophy,
  Users,
  X,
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
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              { id: 'colleges', label: 'Colleges' },
              { id: 'competitions', label: 'Leagues' },
              { id: 'leaderboards', label: 'Leaderboards' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {currentCollege && (
          <div className="flex items-center gap-3">
            <p className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Active campus:{' '}
              <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                {currentCollege.name}
              </strong>
            </p>
            {onReportTarget && (
              <button
                type="button"
                onClick={() => setReportCollegeOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-600"
                title="Report community issue"
              >
                <Flag className="w-3.5 h-3.5" />
                Report
              </button>
            )}
          </div>
        )}
      </div>

      {reportCollegeOpen && currentCollege && onReportTarget && (
        <div className="bg-white dark:bg-zinc-900 border border-red-200 dark:border-red-900/60 rounded-xl p-4 flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={reportCollegeReason}
            onChange={(e) => setReportCollegeReason(e.target.value)}
            placeholder={`Report an issue in ${currentCollege.name}...`}
            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800"
          />
          <button
            type="button"
            onClick={async () => {
              if (!reportCollegeReason.trim()) return;
              await onReportTarget('community', currentCollege.id, reportCollegeReason.trim());
              setReportCollegeReason('');
              setReportCollegeOpen(false);
            }}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
          >
            Submit Community Report
          </button>
        </div>
      )}

      {/* Colleges & Communities */}
      {tab === 'colleges' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div>
                  <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                    Verified College Communities
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Join your campus to unlock leagues, events, and peer directory
                  </p>
                </div>
                <Building2 className="w-4 h-4 text-zinc-400 shrink-0" />
              </div>

              {colleges.length === 0 ? (
                <p className="text-xs text-zinc-500 py-3">
                  No verified colleges yet. Request your college below to get started.
                </p>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {colleges.map((col) => {
                    const isMember = profile.collegeId === col.id;
                    return (
                      <div key={col.id} className="py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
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
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Joined
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!col.verified}
                            onClick={() => onJoinCollege(col)}
                            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap shrink-0 transition-colors"
                          >
                            Join
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Campus Member Directory (COM-06) */}
            {currentCollege && (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Campus Peer Directory
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Public student members at {currentCollege.name}
                    </p>
                  </div>
                  <span className="text-xs text-zinc-400 tabular-nums">
                    {campusDirectory.length} visible
                  </span>
                </div>
                {campusDirectory.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-2">
                    No public members listed for this campus yet.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-56 overflow-y-auto">
                    {campusDirectory.map((member) => (
                      <div key={member.uid} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            displayName={member.displayName}
                            avatarId={member.avatarId}
                            photoDataUrl={member.photoDataUrl}
                            avatarFrame={member.avatarFrame}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                              {member.displayName}
                            </p>
                            <p className="text-[11px] text-zinc-500 truncate">
                              @{member.username}
                              {member.department ? ` · ${member.department}` : ''}
                              {member.hostel ? ` · ${member.hostel}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs text-zinc-600 dark:text-zinc-300 shrink-0">
                          Lv {member.level}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Submit New College for Verification */}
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
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3"
            >
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Submit College for Verification
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Campus domains are reviewed before activation.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={newCollegeName}
                  onChange={(e) => setNewCollegeName(e.target.value)}
                  placeholder="College name"
                  className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                />
                <input
                  type="text"
                  value={newCollegeCity}
                  onChange={(e) => setNewCollegeCity(e.target.value)}
                  placeholder="City"
                  className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                />
                <input
                  type="text"
                  value={newCollegeDomain}
                  onChange={(e) => setNewCollegeDomain(e.target.value)}
                  placeholder="Official domain (.edu)"
                  className="px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
              >
                Request Verification
              </button>
            </form>
          </div>

          {/* Right Column: Announcements, Events & Organiser Access */}
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                    {currentCollege ? currentCollege.name : 'Campus Announcements & Events'}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {profile.department ? `Dept: ${profile.department}` : 'Department'} ·{' '}
                    {profile.hostel ? `Hostel: ${profile.hostel}` : 'Hostel'} ·{' '}
                    {profile.batch ? `Batch: ${profile.batch}` : 'Batch'}
                  </p>
                </div>
                <Megaphone className="w-4 h-4 text-zinc-400 shrink-0" />
              </div>

              {/* Sub-community & Event filter tabs */}
              <div className="flex flex-wrap gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                {['All', 'All Campus', 'Department', 'Hostel', 'Class & Batch', 'Events'].map(
                  (sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setAnnSubFilter(sub)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                        annSubFilter === sub
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {sub}
                    </button>
                  )
                )}
              </div>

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
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 space-y-2.5"
                >
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Post Official Announcement or Campus Event
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="Announcement or event title"
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white"
                    />
                    <select
                      value={annSub}
                      onChange={(e) => setAnnSub(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white"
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
                        className="px-2 py-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                      />
                    )}
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Official update for verified college members..."
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                  >
                    Publish Announcement
                  </button>
                </form>
              )}

              {filteredAnnouncements.length === 0 ? (
                <p className="text-xs text-zinc-500 py-3">
                  {currentCollege
                    ? 'No updates in this campus sub-community yet.'
                    : 'Join a verified college community to view announcements.'}
                </p>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {filteredAnnouncements.map((a) => {
                    const isGoing = (a.rsvpUserIds || []).includes(profile.uid);
                    const rsvpCount = (a.rsvpUserIds || []).length;
                    return (
                      <div key={a.id} className="py-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              <span className="font-semibold text-blue-600 dark:text-blue-400">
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
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border shrink-0 ${
                                isGoing
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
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
            </div>

            {/* Organiser Application */}
            {currentCollege && (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                    Campus Organiser Access
                  </h3>
                  <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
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
                    className="space-y-2.5"
                  >
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      Apply to become a verified organiser for {currentCollege.name} to run official
                      hostel and department challenges.
                    </p>
                    <input
                      type="text"
                      required
                      value={orgDept}
                      onChange={(e) => setOrgDept(e.target.value)}
                      placeholder="Department or student council role"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                    />
                    <input
                      type="text"
                      required
                      value={orgReason}
                      onChange={(e) => setOrgReason(e.target.value)}
                      placeholder="Why are you requesting organiser access?"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                    >
                      Submit Organiser Application
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Competitions */}
      {tab === 'competitions' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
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
              className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
            >
              <div>
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                  Start Competition or League
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Official campus leagues unlock for verified college organisers.
                </p>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Competition Title
                  </label>
                  <input
                    type="text"
                    required
                    value={compTitle}
                    onChange={(e) => setCompTitle(e.target.value)}
                    placeholder="e.g., Hostel Reading Cup"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      League Scope
                    </label>
                    <select
                      value={compScope}
                      onChange={(e) => setCompScope(e.target.value as CompetitionScope)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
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
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      Season / Cup
                    </label>
                    <input
                      type="text"
                      value={compSeason}
                      onChange={(e) => setCompSeason(e.target.value)}
                      placeholder="Spring Cup 2026"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Scoring Rules
                  </label>
                  <textarea
                    rows={2}
                    value={compRules}
                    onChange={(e) => setCompRules(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Create Competition
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCompFilter('active')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${
                      compFilter === 'active'
                        ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    Open &amp; Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompFilter('history')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${
                      compFilter === 'history'
                        ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    Completed History
                  </button>
                </div>
              </div>

              {filteredCompetitions.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center space-y-2">
                  <Trophy className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
                  <p className="text-xs text-zinc-500">
                    {compFilter === 'history'
                      ? 'No completed competitions in archive yet.'
                      : 'No active competitions yet. Create one to start competing.'}
                  </p>
                </div>
              ) : (
                filteredCompetitions.map((comp) => (
                  <div
                    key={comp.id}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                          {comp.scope.replace('_', ' ')}
                          {comp.season ? ` · ${comp.season}` : ''} ·{' '}
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {comp.status}
                          </span>
                          {comp.winnerName ? ` · Winner: ${comp.winnerName}` : ''}
                        </p>
                        <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                          {comp.title}
                        </h4>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300">{comp.rules}</p>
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
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
                      >
                        Standings
                      </button>
                    </div>

                    {comp.status !== 'completed' && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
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
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onJoinCompetition(
                              comp,
                              (joinTeamNames[comp.id] ?? profile.hostel ?? profile.department ?? 'Individual').trim()
                            )
                          }
                          className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 whitespace-nowrap shrink-0 transition-colors"
                        >
                          Enter / Sync Score
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Standings Drawer / Modal */}
          {standingsComp && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4"
              role="dialog"
              aria-modal="true"
            >
              <div className="max-w-lg w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                      {standingsComp.title} Standings
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5 capitalize">
                      {standingsComp.scope.replace('_', ' ')} · Status: {standingsComp.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStandingsComp(null)}
                    className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setStandingsMode('individual')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${
                      standingsMode === 'individual'
                        ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    Individual ({sortedIndividualEntries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStandingsMode('team')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md ${
                      standingsMode === 'team'
                        ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    Team / Group ({teamStandings.length})
                  </button>
                </div>

                <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-64 overflow-y-auto text-xs">
                  {standingsMode === 'individual' ? (
                    sortedIndividualEntries.length === 0 ? (
                      <p className="py-6 text-center text-zinc-500">
                        No entries yet. Join to post your score.
                      </p>
                    ) : (
                      sortedIndividualEntries.map((e, idx) => (
                        <div key={e.id} className="py-2.5 flex items-center justify-between">
                          <span>
                            <strong className="font-mono text-zinc-400 mr-2">#{idx + 1}</strong>
                            <strong className="text-zinc-950 dark:text-white">{e.participantName}</strong>
                            {e.teamName && (
                              <span className="text-zinc-500 ml-1.5">({e.teamName})</span>
                            )}
                          </span>
                          <span className="font-mono font-semibold text-zinc-950 dark:text-white">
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
                          <strong className="font-mono text-zinc-400 mr-2">#{idx + 1}</strong>
                          <strong className="text-zinc-950 dark:text-white">{t.teamName}</strong>
                          <span className="text-zinc-500 ml-1.5">
                            ({t.members} member{t.members === 1 ? '' : 's'})
                          </span>
                        </span>
                        <span className="font-mono font-semibold text-zinc-950 dark:text-white">
                          {t.totalScore.toLocaleString()} XP
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {(standingsComp.creatorId === profile.uid || isAdmin) &&
                  standingsComp.status !== 'completed' &&
                  onUpdateCompetition && (
                    <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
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
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            Start Live Phase
                          </button>
                        )}
                        <input
                          type="text"
                          value={winnerInput}
                          onChange={(e) => setWinnerInput(e.target.value)}
                          placeholder="Winner name or team..."
                          className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800"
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
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          Finalize &amp; Declare Winner
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Leaderboards */}
      {tab === 'leaderboards' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-3.5">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                Standings
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Ranked by verified XP earned (up to 300 XP/day) for opted-in students.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                {(
                  [
                    { id: 'all_time', label: 'All-time' },
                    { id: 'weekly', label: 'Weekly' },
                    { id: 'monthly', label: 'Monthly' },
                  ] as const
                ).map((tf) => (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => setLbTimeframe(tf.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md ${
                      lbTimeframe === tf.id
                        ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
              {(['global', 'friends', 'group', 'college', 'department', 'hostel'] as const).map(
                (s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setLbScope(s)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${
                      lbScope === s
                        ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                    }`}
                  >
                    {s}
                  </button>
                )
              )}
            </div>

            {lbScope === 'group' && groups.length > 0 && (
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800"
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
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-zinc-600 dark:text-zinc-300">
                Your {lbScope} standing ({lbTimeframe.replace('_', ' ')}):{' '}
                <strong className="font-mono text-zinc-950 dark:text-white">
                  #{myRankIndex + 1} of {rankedUsers.length}
                </strong>
              </span>
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                {getScoreForTimeframe(profile).toLocaleString()} XP
              </span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                  <th className="text-left py-2.5 pr-4 font-semibold w-16">Rank</th>
                  <th className="text-left py-2.5 px-2 font-semibold">Student</th>
                  <th className="text-left py-2.5 px-2 font-semibold">Campus / Dept</th>
                  <th className="text-right py-2.5 px-2 font-semibold">Level</th>
                  <th className="text-right py-2.5 px-2 font-semibold">Best Streak</th>
                  <th className="text-right py-2.5 pl-4 font-semibold">Verified XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {rankedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-zinc-500">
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
                            ? 'bg-blue-50/70 dark:bg-blue-950/25'
                            : 'hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors'
                        }
                      >
                        <td className="py-3 pr-4 font-mono tabular-nums font-semibold">
                          <span
                            className={
                              idx === 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : idx === 1
                                ? 'text-zinc-500 dark:text-zinc-300'
                                : idx === 2
                                ? 'text-orange-600 dark:text-orange-400'
                                : 'text-zinc-400'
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
                              <span className="text-zinc-400 font-normal">@{u.username}</span>
                              {isSelf && (
                                <span className="ml-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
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
        </div>
      )}
    </div>
  );
};
