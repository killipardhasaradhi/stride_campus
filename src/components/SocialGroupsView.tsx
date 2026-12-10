import React, { useState } from 'react';
import {
  Award,
  Heart,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Shield,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  FriendshipItem,
  GroupItem,
  GroupPostItem,
  HabitItem,
  UserProfile,
} from '../types/platform';
import { BADGE_CATALOG } from '../lib/catalog';
import { UserAvatar } from './UserAvatar';

interface SocialGroupsViewProps {
  profile: UserProfile;
  publicStudents: UserProfile[];
  friendships: FriendshipItem[];
  groups: GroupItem[];
  groupFeeds: Record<string, GroupPostItem[]>;
  sharedFriendHabits?: HabitItem[];
  onSendFriendRequest: (target: UserProfile) => Promise<void>;
  onRespondFriendRequest: (f: FriendshipItem, status: 'accepted' | 'blocked') => Promise<void>;
  onRemoveFriend: (friendshipId: string) => Promise<void>;
  onCreateGroup: (payload: {
    name: string;
    description: string;
    sharedGoalTitle: string;
    sharedGoalTarget: number;
  }) => Promise<void>;
  onPostGroupMessage: (
    groupId: string,
    message: string,
    postType: GroupPostItem['postType']
  ) => Promise<void>;
  onCheerGroupPost: (groupId: string, post: GroupPostItem) => Promise<void>;
  onContributeGroupGoal: (group: GroupItem, amount: number) => Promise<void>;
  onLoadGroupFeed: (groupId: string) => Promise<void>;
  onInviteToGroup?: (group: GroupItem, friend: UserProfile) => Promise<void>;
  onUpdateGroupSettings?: (
    group: GroupItem,
    updates: { privacy?: 'private' | 'invite_only'; moderatorIds?: string[] }
  ) => Promise<void>;
  onLaunchGroupChallenge?: (group: GroupItem) => void;
}

export const SocialGroupsView: React.FC<SocialGroupsViewProps> = ({
  profile,
  publicStudents,
  friendships,
  groups,
  groupFeeds,
  sharedFriendHabits = [],
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onCreateGroup,
  onPostGroupMessage,
  onCheerGroupPost,
  onContributeGroupGoal,
  onLoadGroupFeed,
  onInviteToGroup,
  onUpdateGroupSettings,
  onLaunchGroupChallenge,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.id || '');
  const [expandedFriendUid, setExpandedFriendUid] = useState<string | null>(null);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [sharedGoalTitle, setSharedGoalTitle] = useState('Combined Study Sessions');
  const [sharedGoalTarget, setSharedGoalTarget] = useState(30);
  const [postMessage, setPostMessage] = useState('');
  const [postType, setPostType] = useState<GroupPostItem['postType']>('update');
  const [inviteFriendId, setInviteFriendId] = useState('');

  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');
  const incomingPending = friendships.filter(
    (f) => f.status === 'pending' && f.recipientId === profile.uid
  );

  const connectedFriendProfiles: UserProfile[] = acceptedFriends
    .map((f) => {
      const otherUid = f.participants.find((id) => id !== profile.uid) || '';
      return publicStudents.find((s) => s.uid === otherUid);
    })
    .filter((u): u is UserProfile => Boolean(u));

  const searchableStudents = publicStudents.filter((s) => {
    if (s.uid === profile.uid) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      s.username.toLowerCase().includes(q) ||
      s.displayName.toLowerCase().includes(q) ||
      (s.collegeName || '').toLowerCase().includes(q)
    );
  });

  const activeGroup = groups.find((g) => g.id === selectedGroupId) || groups[0] || null;
  const activeFeed = activeGroup ? groupFeeds[activeGroup.id] || [] : [];
  const activeGoalPct = activeGroup
    ? Math.min(
        100,
        Math.round(
          ((activeGroup.sharedGoalProgress || 0) /
            Math.max(1, activeGroup.sharedGoalTarget || 20)) *
            100
        )
      )
    : 0;

  const isLeader = Boolean(activeGroup && activeGroup.leaderId === profile.uid);

  const activeGroupMembers: UserProfile[] = activeGroup
    ? activeGroup.memberIds
        .map((uid) => {
          if (uid === profile.uid) return profile;
          return (
            publicStudents.find((s) => s.uid === uid) || {
              uid,
              username: uid.slice(0, 8),
              displayName: `Member ${uid.slice(0, 5)}`,
              privacyLevel: 'friends' as const,
              showOnLeaderboard: false,
              role: 'student' as const,
              xp: 0,
              level: 1,
              coins: 0,
            }
          );
        })
        .sort((a, b) => b.xp - a.xp)
    : [];

  const invitableFriends = activeGroup
    ? connectedFriendProfiles.filter((fr) => !activeGroup.memberIds.includes(fr.uid))
    : [];

  const quickAchievementText = (() => {
    const latestBadgeId = (profile.badges || []).slice(-1)[0];
    const badge = BADGE_CATALOG.find((b) => b.id === latestBadgeId);
    if (badge) {
      return `Unlocked "${badge.title}" badge (${profile.xp} XP, Level ${profile.level})!`;
    }
    return `Reached Level ${profile.level} with a ${profile.streakBest || 0}-day best streak!`;
  })();

  return (
    <div className="space-y-5">
      {/* Friends & Discovery Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Search Students */}
        <section className="lg:col-span-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Find Students
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Only students with public profiles appear in search
              </p>
            </div>
            <span className="text-xs text-zinc-400 tabular-nums shrink-0">
              {searchableStudents.length} public
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by @username, name, or college..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-80 overflow-y-auto">
            {searchableStudents.length === 0 ? (
              <div className="py-8 text-center space-y-1.5">
                <Search className="w-6 h-6 text-zinc-300 dark:text-zinc-600 mx-auto" />
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  No matching public students found.
                </p>
              </div>
            ) : (
              searchableStudents.map((student) => {
                const existing = friendships.find((f) => f.participants.includes(student.uid));
                return (
                  <div key={student.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        displayName={student.displayName}
                        avatarId={student.avatarId}
                        photoDataUrl={student.photoDataUrl}
                        avatarFrame={student.avatarFrame}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                          {student.displayName}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                          @{student.username} · Lv {student.level} · {student.xp} XP
                          {student.collegeName ? ` · ${student.collegeName}` : ''}
                        </p>
                      </div>
                    </div>
                    {existing ? (
                      <span
                        className={`text-xs font-medium capitalize shrink-0 ${
                          existing.status === 'accepted'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {existing.status === 'accepted' ? 'Connected' : existing.status}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSendFriendRequest(student)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Add Friend
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Friends List & Shared Habits */}
        <section className="lg:col-span-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Friends &amp; Requests
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                View friends&apos; shared public habits while private habits remain hidden
              </p>
            </div>
            <span className="text-xs font-medium text-zinc-500 tabular-nums shrink-0">
              {acceptedFriends.length} connected
            </span>
          </div>

          {incomingPending.length > 0 && (
            <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 space-y-2.5">
              <p className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                Incoming Friend Requests ({incomingPending.length})
              </p>
              <div className="divide-y divide-blue-100 dark:divide-blue-900/50">
                {incomingPending.map((req) => (
                  <div
                    key={req.id}
                    className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-zinc-950 dark:text-white truncate">
                      {req.requesterName || req.requesterId}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRespondFriendRequest(req, 'accepted')}
                        className="px-2.5 py-1 rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondFriendRequest(req, 'blocked')}
                        className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {acceptedFriends.length === 0 ? (
            <div className="py-8 text-center space-y-1.5">
              <UserCheck className="w-6 h-6 text-zinc-300 dark:text-zinc-600 mx-auto" />
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto">
                No friends connected yet. Search for classmates to send a friend request.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-80 overflow-y-auto">
              {acceptedFriends.map((f) => {
                const otherUid = f.participants.find((id) => id !== profile.uid) || '';
                const otherProfile = publicStudents.find((s) => s.uid === otherUid);
                const otherName =
                  otherProfile?.displayName ||
                  (f.requesterId === profile.uid ? f.recipientName : f.requesterName) ||
                  otherUid;
                const friendHabits = sharedFriendHabits.filter(
                  (h) => h.ownerId === otherUid && h.privacy !== 'private'
                );
                const isExpanded = expandedFriendUid === otherUid;

                return (
                  <div key={f.id} className="py-3 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          displayName={otherName}
                          avatarId={otherProfile?.avatarId}
                          photoDataUrl={otherProfile?.photoDataUrl}
                          avatarFrame={otherProfile?.avatarFrame}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-white inline-flex items-center gap-1.5 truncate">
                            {otherName}
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                            {otherProfile
                              ? `Lv ${otherProfile.level} · ${otherProfile.xp} XP · Best Streak ${otherProfile.streakBest || 0}d`
                              : 'Connected friend · shared progress only'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setExpandedFriendUid(isExpanded ? null : otherUid)}
                          className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          {isExpanded ? 'Hide Progress' : 'Progress'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(f.id)}
                          title="Remove friend"
                          aria-label={`Remove ${otherName}`}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
                        <p className="text-[11px] font-semibold text-zinc-500">
                          Shared Public Habits ({friendHabits.length})
                        </p>
                        {friendHabits.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No public habits shared by {otherName} yet (private habits stay private).
                          </p>
                        ) : (
                          friendHabits.map((fh) => (
                            <div
                              key={fh.id}
                              className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-200"
                            >
                              <span className="truncate font-medium">{fh.title}</span>
                              <span className="font-mono text-amber-600 dark:text-amber-400 shrink-0">
                                {fh.currentStreak || 0}d streak
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Private Accountability Groups */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-3.5">
          <div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              Study &amp; Accountability Groups
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Share group goals, celebrate achievements, assign moderators, and rank group members
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateGroup((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Private Group
          </button>
        </div>

        {showCreateGroup && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!groupName.trim()) return;
              await onCreateGroup({
                name: groupName.trim(),
                description: groupDesc.trim(),
                sharedGoalTitle: sharedGoalTitle.trim(),
                sharedGoalTarget,
              });
              setGroupName('');
              setGroupDesc('');
              setShowCreateGroup(false);
            }}
            className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700"
          >
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Group Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Hostel B Exam Prep"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Shared Goal Title
              </label>
              <input
                type="text"
                placeholder="Shared goal title"
                value={sharedGoalTitle}
                onChange={(e) => setSharedGoalTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Description
              </label>
              <input
                type="text"
                placeholder="Optional study focus or meeting schedule"
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white"
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="w-28">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Target Goal
                </label>
                <input
                  type="number"
                  min={1}
                  value={sharedGoalTarget}
                  onChange={(e) => setSharedGoalTarget(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="ml-auto px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                Create Group
              </button>
            </div>
          </form>
        )}

        {groups.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Users className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              You are not in any groups yet. Create one to track shared study goals together.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 space-y-2">
              {groups.map((g) => {
                const isSelected = activeGroup?.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGroupId(g.id);
                      onLoadGroupFeed(g.id);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                    }`}
                  >
                    <p className="text-sm font-semibold text-zinc-950 dark:text-white">
                      {g.name}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                      {g.memberIds.length} member{g.memberIds.length === 1 ? '' : 's'} ·{' '}
                      {g.privacy.replace('_', ' ')}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeGroup && (
              <div className="lg:col-span-8 space-y-4">
                <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        {activeGroup.name}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Shared Goal: {activeGroup.sharedGoalTitle || 'Team consistency'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {onLaunchGroupChallenge && (
                        <button
                          type="button"
                          onClick={() => onLaunchGroupChallenge(activeGroup)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          Launch Group Challenge
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onContributeGroupGoal(activeGroup, 1)}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        +1 Contribute
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-300 tabular-nums">
                      <span>
                        Progress: {activeGroup.sharedGoalProgress || 0} /{' '}
                        {activeGroup.sharedGoalTarget || 20}
                      </span>
                      <span className="font-mono font-semibold">{activeGoalPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all duration-300"
                        style={{ width: `${activeGoalPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Group Leader Management & Member Standings */}
                  <div className="pt-3 border-t border-zinc-200/70 dark:border-zinc-700/70 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-amber-500" />
                        Group Leaderboard &amp; Roles
                      </p>
                      <div className="space-y-1.5">
                        {activeGroupMembers.map((member, idx) => {
                          const isGrpLeader = member.uid === activeGroup.leaderId;
                          const isMod = (activeGroup.moderatorIds || []).includes(member.uid);
                          return (
                            <div
                              key={member.uid}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-zinc-400 w-4">#{idx + 1}</span>
                                <UserAvatar
                                  displayName={member.displayName}
                                  avatarId={member.avatarId}
                                  photoDataUrl={member.photoDataUrl}
                                  avatarFrame={member.avatarFrame}
                                  size="xs"
                                />
                                <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                                  {member.displayName}
                                </span>
                                {isGrpLeader && (
                                  <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                    Leader
                                  </span>
                                )}
                                {!isGrpLeader && isMod && (
                                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                    Mod
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-mono text-zinc-500">{member.xp} XP</span>
                                {isLeader && !isGrpLeader && onUpdateGroupSettings && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const curMods = activeGroup.moderatorIds || [];
                                      const nextMods = isMod
                                        ? curMods.filter((id) => id !== member.uid)
                                        : [...curMods, member.uid];
                                      void onUpdateGroupSettings(activeGroup, {
                                        moderatorIds: nextMods,
                                      });
                                    }}
                                    title={isMod ? 'Remove moderator' : 'Assign moderator'}
                                    className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500"
                                  >
                                    <Shield className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {isLeader && (
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-zinc-500" />
                          Leader Controls
                        </p>
                        {onUpdateGroupSettings && (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-zinc-600 dark:text-zinc-300">Group Privacy</span>
                            <select
                              value={activeGroup.privacy}
                              onChange={(e) =>
                                void onUpdateGroupSettings(activeGroup, {
                                  privacy: e.target.value as 'private' | 'invite_only',
                                })
                              }
                              className="px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                            >
                              <option value="private">Private</option>
                              <option value="invite_only">Invite Only</option>
                            </select>
                          </div>
                        )}
                        {onInviteToGroup && invitableFriends.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={inviteFriendId}
                              onChange={(e) => setInviteFriendId(e.target.value)}
                              className="flex-1 px-2 py-1.5 text-xs rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            >
                              <option value="">Add connected friend...</option>
                              {invitableFriends.map((fr) => (
                                <option key={fr.uid} value={fr.uid}>
                                  {fr.displayName} (@{fr.username})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!inviteFriendId}
                              onClick={async () => {
                                const target = invitableFriends.find(
                                  (f) => f.uid === inviteFriendId
                                );
                                if (!target) return;
                                await onInviteToGroup(activeGroup, target);
                                setInviteFriendId('');
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
                            >
                              Add
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Group Activity Feed & Quick Achievement Share */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                      Group Feed
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void onPostGroupMessage(activeGroup.id, quickAchievementText, 'achievement')
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Share My Latest Achievement
                    </button>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!postMessage.trim()) return;
                      await onPostGroupMessage(activeGroup.id, postMessage.trim(), postType);
                      setPostMessage('');
                    }}
                    className="flex flex-wrap gap-2"
                  >
                    <select
                      value={postType}
                      onChange={(e) => setPostType(e.target.value as GroupPostItem['postType'])}
                      className="px-2.5 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200"
                    >
                      <option value="update">Update</option>
                      <option value="achievement">Share Achievement</option>
                      <option value="goal">Goal Check-in</option>
                    </select>
                    <input
                      type="text"
                      value={postMessage}
                      onChange={(e) => setPostMessage(e.target.value)}
                      placeholder="Share a milestone or study update with your group..."
                      className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-950 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 whitespace-nowrap shrink-0"
                    >
                      Post
                    </button>
                  </form>
                </div>

                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {activeFeed.length === 0 ? (
                    <div className="py-6 text-center space-y-1">
                      <MessageSquare className="w-5 h-5 text-zinc-300 dark:text-zinc-600 mx-auto" />
                      <p className="text-xs text-zinc-500">
                        No posts yet in this group feed.
                      </p>
                    </div>
                  ) : (
                    activeFeed.map((post) => (
                      <div key={post.id} className="py-3.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="font-semibold text-zinc-950 dark:text-white">
                              {post.authorName}
                            </span>{' '}
                            · <span className="capitalize">{post.postType}</span>
                          </p>
                          <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-1">
                            {post.message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCheerGroupPost(activeGroup.id, post)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 tabular-nums shrink-0 transition-colors"
                        >
                          <Heart className="w-3.5 h-3.5 text-rose-500" />
                          {post.cheersCount}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
