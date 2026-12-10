import React, { useState } from 'react';
import { Building2, CheckCircle2, Megaphone, ShieldCheck, Trophy } from 'lucide-react';
import {
  CollegeAnnouncement,
  CollegeItem,
  CompetitionItem,
  CompetitionScope,
  FriendshipItem,
  OrganiserRequestItem,
  UserProfile,
} from '../types/platform';
import { AVATAR_CATALOG } from '../lib/catalog';

interface CampusLeaguesViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  colleges: CollegeItem[];
  announcements: CollegeAnnouncement[];
  organiserRequest: OrganiserRequestItem | null;
  competitions: CompetitionItem[];
  publicStudents: UserProfile[];
  friendships: FriendshipItem[];
  onJoinCollege: (college: CollegeItem) => Promise<void>;
  onRegisterCollege: (name: string, city: string, domain: string) => Promise<void>;
  onApplyOrganiser: (college: CollegeItem, department: string, reason: string) => Promise<void>;
  onPostAnnouncement: (collegeId: string, title: string, body: string, subCommunity: string) => Promise<void>;
  onCreateCompetition: (payload: {
    title: string;
    scope: CompetitionScope;
    rules: string;
    collegeId?: string;
  }) => Promise<void>;
  onJoinCompetition: (comp: CompetitionItem) => Promise<void>;
}

const getAvatarImage = (avatarId?: string) =>
  AVATAR_CATALOG.find((a) => a.id === avatarId)?.imagePath || AVATAR_CATALOG[0].imagePath;

export const CampusLeaguesView: React.FC<CampusLeaguesViewProps> = ({
  profile,
  isAdmin,
  colleges,
  announcements,
  organiserRequest,
  competitions,
  publicStudents,
  friendships,
  onJoinCollege,
  onRegisterCollege,
  onApplyOrganiser,
  onPostAnnouncement,
  onCreateCompetition,
  onJoinCompetition,
}) => {
  const [tab, setTab] = useState<'colleges' | 'competitions' | 'leaderboards'>('colleges');
  const [lbScope, setLbScope] = useState<'global' | 'friends' | 'college'>('global');

  const [newCollegeName, setNewCollegeName] = useState('');
  const [newCollegeCity, setNewCollegeCity] = useState('');
  const [newCollegeDomain, setNewCollegeDomain] = useState('');

  const [orgDept, setOrgDept] = useState(profile.department || 'CSE');
  const [orgReason, setOrgReason] = useState('');

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annSub, setAnnSub] = useState('All Campus');

  const [compTitle, setCompTitle] = useState('');
  const [compScope, setCompScope] = useState<CompetitionScope>('individual');
  const [compRules, setCompRules] = useState('Ranked by total verified XP earned during competition window.');

  const currentCollege = colleges.find((c) => c.id === profile.collegeId);
  const isApprovedOrg =
    (organiserRequest?.status === 'approved' && organiserRequest.collegeId === profile.collegeId) ||
    isAdmin;

  const friendUids = new Set(
    friendships.filter((f) => f.status === 'accepted').flatMap((f) => f.participants)
  );
  const eligibleUsers = [
    ...(profile.showOnLeaderboard ? [profile] : []),
    ...publicStudents.filter((s) => s.uid !== profile.uid && s.showOnLeaderboard),
  ].sort((a, b) => b.xp - a.xp);

  const rankedUsers = eligibleUsers.filter((u) => {
    if (lbScope === 'friends') return u.uid === profile.uid || friendUids.has(u.uid);
    if (lbScope === 'college') return Boolean(profile.collegeId && u.collegeId === profile.collegeId);
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg w-fit">
          {(
            [
              { id: 'colleges', label: 'College Communities' },
              { id: 'competitions', label: 'Competitions & Leagues' },
              { id: 'leaderboards', label: 'Leaderboards' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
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
          <p className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Active campus: <strong className="font-semibold text-zinc-900 dark:text-zinc-100">{currentCollege.name}</strong>
          </p>
        )}
      </div>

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
                    Join your campus to unlock leagues and announcements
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
                            <span className={col.verified ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>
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

            {/* Submit New College for Verification */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCollegeName.trim()) return;
                await onRegisterCollege(newCollegeName.trim(), newCollegeCity.trim(), newCollegeDomain.trim());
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

          {/* Right Column: Announcements & Organiser Access */}
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                    {currentCollege ? currentCollege.name : 'Campus Announcements'}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {profile.department ? `Dept: ${profile.department}` : 'Department'} ·{' '}
                    {profile.hostel ? `Hostel: ${profile.hostel}` : 'Hostel'} ·{' '}
                    {profile.batch ? `Batch: ${profile.batch}` : 'Batch'}
                  </p>
                </div>
                <Megaphone className="w-4 h-4 text-zinc-400 shrink-0" />
              </div>

              {isApprovedOrg && currentCollege && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!annTitle.trim() || !annBody.trim()) return;
                    await onPostAnnouncement(currentCollege.id, annTitle.trim(), annBody.trim(), annSub);
                    setAnnTitle('');
                    setAnnBody('');
                  }}
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 space-y-2.5"
                >
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Post Official Announcement
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="Announcement title"
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white"
                    />
                    <select
                      value={annSub}
                      onChange={(e) => setAnnSub(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white"
                    >
                      <option value="All Campus">All Campus</option>
                      <option value="Department">Department Community</option>
                      <option value="Hostel">Hostel Community</option>
                      <option value="Class & Batch">Class &amp; Batch</option>
                    </select>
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

              {announcements.length === 0 ? (
                <p className="text-xs text-zinc-500 py-3">
                  {currentCollege
                    ? 'No official announcements posted for this college yet.'
                    : 'Join a verified college community to view announcements.'}
                </p>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {announcements.map((a) => (
                    <div key={a.id} className="py-3.5 space-y-1">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {a.subCommunity || 'Campus'}
                        </span>{' '}
                        · Posted by {a.authorName}
                      </p>
                      <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                        {a.title}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        {a.body}
                      </p>
                    </div>
                  ))}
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
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  League Scope
                </label>
                <select
                  value={compScope}
                  onChange={(e) => setCompScope(e.target.value as CompetitionScope)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                >
                  <option value="individual">Individual competition</option>
                  <option value="friends">Friends competition</option>
                  <option value="group">Group competition</option>
                  {(isApprovedOrg || isAdmin) && (
                    <>
                      <option value="hostel">Hostel competition (Official)</option>
                      <option value="department">Department competition (Official)</option>
                      <option value="college">College competition (Official)</option>
                      <option value="inter_college">Inter-college championship</option>
                    </>
                  )}
                </select>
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
            {competitions.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center space-y-2">
                <Trophy className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
                <p className="text-xs text-zinc-500">
                  No active competitions yet. Create one to start competing.
                </p>
              </div>
            ) : (
              competitions.map((comp) => (
                <div
                  key={comp.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex items-center justify-between gap-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                      {comp.scope.replace('_', ' ')} ·{' '}
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        {comp.status}
                      </span>
                    </p>
                    <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                      {comp.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300">{comp.rules}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJoinCompetition(comp)}
                    className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 whitespace-nowrap shrink-0 transition-colors"
                  >
                    Enter
                  </button>
                </div>
              ))
            )}
          </div>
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
                Ranked by verified XP earned (up to 300 XP/day) for students who opt in.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
              {(['global', 'friends', 'college'] as const).map((s) => (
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
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                  <th className="text-left py-2.5 pr-4 font-semibold w-16">Rank</th>
                  <th className="text-left py-2.5 px-2 font-semibold">Student</th>
                  <th className="text-left py-2.5 px-2 font-semibold">College</th>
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
                            <img
                              src={getAvatarImage(u.avatarId)}
                              alt={u.displayName}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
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
                          {u.collegeName || '—'}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          Lv {u.level}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          {u.streakBest || 0}d
                        </td>
                        <td className="py-3 pl-4 text-right font-mono tabular-nums font-semibold text-zinc-950 dark:text-white">
                          {u.xp.toLocaleString()} XP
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
