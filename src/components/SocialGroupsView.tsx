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
import {
  ConfirmModal,
  EmptyState,
  SectionHeader,
  StatusText,
  Surface,
  btnPrimary,
  btnSecondary,
  inputClass,
  selectClass,
  subSurfaceClass,
} from './ui/Primitives';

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
  const [confirmRemoveFriend, setConfirmRemoveFriend] = useState<{
    id: string;
    name: string;
  } | null>(null);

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
        {/* Find Students */}
        <Surface className="lg:col-span-6 p-5 space-y-4">
          <SectionHeader
            title="Find Students"
            description="Only students with public profiles appear in directory search."
            right={
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {searchableStudents.length} public
              </span>
            }
          />

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by @username, name, or college..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] max-h-80 overflow-y-auto">
            {searchableStudents.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No matching public students"
                description="Try another name, @username, or campus keyword."
              />
            ) : (
              searchableStudents.map((student) => {
                const existing = friendships.find((f) => f.participants.includes(student.uid));
                return (
                  <div
                    key={student.uid}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        displayName={student.displayName}
                        avatarId={student.avatarId}
                        photoDataUrl={student.photoDataUrl}
                        avatarFrame={student.avatarFrame}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                          {student.displayName}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                          @{student.username} · Lv {student.level} · {student.xp} XP
                          {student.collegeName ? ` · ${student.collegeName}` : ''}
                        </p>
                      </div>
                    </div>
                    {existing ? (
                      <StatusText
                        tone={existing.status === 'accepted' ? 'emerald' : 'neutral'}
                        className="capitalize shrink-0"
                      >
                        {existing.status === 'accepted' ? 'Connected' : existing.status}
                      </StatusText>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSendFriendRequest(student)}
                        className={`${btnSecondary} min-h-[36px] text-xs px-3`}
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
        </Surface>

        {/* Friends List & Shared Habits */}
        <Surface className="lg:col-span-6 p-5 space-y-4">
          <SectionHeader
            title="Friends & Requests"
            description="View friends' shared public habits while private habits remain hidden."
            right={
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {acceptedFriends.length} connected
              </span>
            }
          />

          {incomingPending.length > 0 && (
            <div className="rounded-lg border border-blue-500/25 bg-blue-500/[0.08] p-3.5 space-y-2.5">
              <StatusText tone="blue">
                Incoming Friend Requests ({incomingPending.length})
              </StatusText>
              <div className="divide-y divide-blue-500/15">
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
                        className={`${btnPrimary} min-h-[34px] text-xs px-3`}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondFriendRequest(req, 'blocked')}
                        className={`${btnSecondary} min-h-[34px] text-xs px-3`}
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
            <EmptyState
              icon={UserCheck}
              title="No friends connected yet"
              description="Search for classmates on the left to send a friend request."
            />
          ) : (
            <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07] max-h-80 overflow-y-auto">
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
                  <div key={f.id} className="py-3 first:pt-1 last:pb-1 space-y-2">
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
                          <p className="text-sm font-medium text-zinc-950 dark:text-white inline-flex items-center gap-1.5 truncate">
                            {otherName}
                            <UserCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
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
                          className={`${btnSecondary} min-h-[34px] text-xs px-2.5`}
                        >
                          {isExpanded ? 'Hide Progress' : 'Progress'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmRemoveFriend({ id: f.id, name: otherName })
                          }
                          title="Remove friend"
                          aria-label={`Remove ${otherName}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className={`p-3 space-y-1.5 ${subSurfaceClass}`}>
                        <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                          Shared Public Habits ({friendHabits.length})
                        </p>
                        {friendHabits.length === 0 ? (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            No public habits shared by {otherName} yet (private habits stay private).
                          </p>
                        ) : (
                          friendHabits.map((fh) => (
                            <div
                              key={fh.id}
                              className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-200"
                            >
                              <span className="truncate font-medium">{fh.title}</span>
                              <span className="font-mono text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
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
        </Surface>
      </div>

      {/* Private Accountability Groups */}
      <Surface className="p-5 space-y-4">
        <SectionHeader
          title="Study & Accountability Groups"
          description="Track shared group goals, assign moderators, and celebrate progress together."
          right={
            <button
              type="button"
              onClick={() => setShowCreateGroup((v) => !v)}
              className={btnPrimary}
            >
              <Plus className="w-4 h-4" />
              {showCreateGroup ? 'Close' : 'Create Private Group'}
            </button>
          }
        />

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
            className={`grid grid-cols-1 md:grid-cols-2 gap-4 p-4 ${subSurfaceClass}`}
          >
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Group Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Hostel B Exam Prep"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Shared Goal Title
              </label>
              <input
                type="text"
                placeholder="Shared goal title"
                value={sharedGoalTitle}
                onChange={(e) => setSharedGoalTitle(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Description
              </label>
              <input
                type="text"
                placeholder="Optional study focus or meeting schedule"
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="w-28">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Target Goal
                </label>
                <input
                  type="number"
                  min={1}
                  value={sharedGoalTarget}
                  onChange={(e) => setSharedGoalTarget(Number(e.target.value))}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <button type="submit" className={`${btnPrimary} ml-auto`}>
                Create Group
              </button>
            </div>
          </form>
        )}

        {groups.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No accountability groups yet"
            description="Create a private study group to track combined study sessions and celebrate milestones."
          />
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
                    className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-blue-500/40 bg-blue-500/[0.08]'
                        : 'border-zinc-200/80 dark:border-white/[0.07] hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <p className="text-sm font-medium text-zinc-950 dark:text-white">{g.name}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 capitalize">
                      {g.memberIds.length} member{g.memberIds.length === 1 ? '' : 's'} ·{' '}
                      {g.privacy.replace('_', ' ')}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeGroup && (
              <div className="lg:col-span-8 space-y-4">
                <div className={`p-4 space-y-3.5 ${subSurfaceClass}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-white inline-flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-blue-500" />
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
                          className={`${btnSecondary} min-h-[36px] text-xs px-3`}
                        >
                          Launch Group Challenge
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onContributeGroupGoal(activeGroup, 1)}
                        className={`${btnPrimary} min-h-[36px] text-xs px-3`}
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
                    <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full transition-all duration-300"
                        style={{ width: `${activeGoalPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Group Leader Management & Member Standings */}
                  <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.07] grid grid-cols-1 md:grid-cols-2 gap-4">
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
                                <span className="font-mono text-zinc-400 w-4 tabular-nums">
                                  #{idx + 1}
                                </span>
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
                                  <span className="text-[10px] font-semibold text-blue-500">
                                    Leader
                                  </span>
                                )}
                                {!isGrpLeader && isMod && (
                                  <span className="text-[10px] font-semibold text-emerald-500">
                                    Mod
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                                  {member.xp} XP
                                </span>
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
                                    className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-white/[0.08] text-zinc-500 dark:text-zinc-400"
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
                          <Lock className="w-3.5 h-3.5 text-zinc-400" />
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
                              className={`${selectClass} h-8 text-xs`}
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
                              className={`${selectClass} flex-1 h-9 text-xs`}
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
                              className={`${btnPrimary} min-h-[36px] text-xs px-3`}
                            >
                              Add
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Group Feed & Quick Achievement Share */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Group Feed
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void onPostGroupMessage(activeGroup.id, quickAchievementText, 'achievement')
                      }
                      className={`${btnSecondary} min-h-[34px] text-xs px-3`}
                    >
                      <Award className="w-3.5 h-3.5 text-emerald-500" />
                      Share Latest Achievement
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
                      className={`${selectClass} text-xs`}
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
                      className={`${inputClass} flex-1 min-w-[200px] text-xs`}
                    />
                    <button type="submit" className={btnPrimary}>
                      Post
                    </button>
                  </form>
                </div>

                <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.07]">
                  {activeFeed.length === 0 ? (
                    <EmptyState
                      icon={MessageSquare}
                      title="No group updates yet"
                      description="Post an achievement, study note, or goal check-in to kick off your group thread."
                    />
                  ) : (
                    activeFeed.map((post) => (
                      <div
                        key={post.id}
                        className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="font-medium text-zinc-950 dark:text-white">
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
                          className={`${btnSecondary} min-h-[34px] text-xs px-2.5 tabular-nums shrink-0`}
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
      </Surface>

      {confirmRemoveFriend && (
        <ConfirmModal
          title="Remove friend?"
          message={`Disconnect from ${confirmRemoveFriend.name}? You will no longer see each other's shared habits or quick invites.`}
          confirmLabel="Remove Friend"
          onCancel={() => setConfirmRemoveFriend(null)}
          onConfirm={async () => {
            const targetId = confirmRemoveFriend.id;
            setConfirmRemoveFriend(null);
            await onRemoveFriend(targetId);
          }}
        />
      )}
    </div>
  );
};
