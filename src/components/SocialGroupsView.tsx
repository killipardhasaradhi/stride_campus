import React, { useState } from 'react';
import { Heart, MessageSquare, Plus, Search, UserCheck, UserPlus, Users, XCircle } from 'lucide-react';
import {
  FriendshipItem,
  GroupItem,
  GroupPostItem,
  UserProfile,
} from '../types/platform';
import { AVATAR_CATALOG } from '../lib/catalog';

interface SocialGroupsViewProps {
  profile: UserProfile;
  publicStudents: UserProfile[];
  friendships: FriendshipItem[];
  groups: GroupItem[];
  groupFeeds: Record<string, GroupPostItem[]>;
  onSendFriendRequest: (target: UserProfile) => Promise<void>;
  onRespondFriendRequest: (f: FriendshipItem, status: 'accepted' | 'blocked') => Promise<void>;
  onRemoveFriend: (friendshipId: string) => Promise<void>;
  onCreateGroup: (payload: {
    name: string;
    description: string;
    sharedGoalTitle: string;
    sharedGoalTarget: number;
  }) => Promise<void>;
  onPostGroupMessage: (groupId: string, message: string, postType: GroupPostItem['postType']) => Promise<void>;
  onCheerGroupPost: (groupId: string, post: GroupPostItem) => Promise<void>;
  onContributeGroupGoal: (group: GroupItem, amount: number) => Promise<void>;
  onLoadGroupFeed: (groupId: string) => Promise<void>;
}

const getAvatarImage = (avatarId?: string) =>
  AVATAR_CATALOG.find((a) => a.id === avatarId)?.imagePath || AVATAR_CATALOG[0].imagePath;

export const SocialGroupsView: React.FC<SocialGroupsViewProps> = ({
  profile,
  publicStudents,
  friendships,
  groups,
  groupFeeds,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onCreateGroup,
  onPostGroupMessage,
  onCheerGroupPost,
  onContributeGroupGoal,
  onLoadGroupFeed,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.id || '');
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [sharedGoalTitle, setSharedGoalTitle] = useState('Combined Study Sessions');
  const [sharedGoalTarget, setSharedGoalTarget] = useState(30);
  const [postMessage, setPostMessage] = useState('');
  const [postType, setPostType] = useState<GroupPostItem['postType']>('update');

  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');
  const incomingPending = friendships.filter(
    (f) => f.status === 'pending' && f.recipientId === profile.uid
  );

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
                      <img
                        src={getAvatarImage(student.avatarId)}
                        alt={student.displayName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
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

        {/* Friends List & Requests */}
        <section className="lg:col-span-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                Friends &amp; Requests
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Stay accountable with friends while keeping private habits hidden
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
                  <div key={req.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs">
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
                return (
                  <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={getAvatarImage(otherProfile?.avatarId)}
                        alt={otherName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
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
              Share group goals, celebrate milestones, and cheer each other on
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
                    <button
                      type="button"
                      onClick={() => onContributeGroupGoal(activeGroup, 1)}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      +1 Contribute
                    </button>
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
                </div>

                {/* Group Activity Feed */}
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
