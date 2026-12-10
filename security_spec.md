# Security Specification — Student Habit & Challenge Platform

## Data Invariants
1. **No Self-Assigned Roles**: A newly created `/users/{userId}` document MUST set `role == 'student'`, `xp == 0`, `level == 1`, `coins == 0` (unless created by a verified platform admin). A regular user can never update `role` to `organiser` or `admin`.
2. **PII Isolation**: Email, phone, notification preferences, and account status live in `/users/{userId}/private/info` and are strictly readable/writable ONLY by `request.auth.uid == userId` or `isAdmin()`.
3. **One Activity, One Record, One XP Award**: Check-ins in `/checkins/{checkinId}` and XP awards in `/xpLedger/{ledgerId}` are owned by `ownerId == request.auth.uid`, immutable once awarded for XP, and enforce bounded non-negative deltas.
4. **Separate Task & Habit Logic**: `/tasks/{taskId}` and `/habits/{habitId}` belong strictly to `ownerId == request.auth.uid`. Private habits (`privacy == 'private'`) cannot be listed or read by non-owners.
5. **College Organiser Authorisation Gate**: Only verified admins can approve `/colleges/{collegeId}/organisers/{userId}` or mark `/colleges/{collegeId}.verified = true`. Only approved organisers for that college (or admins) can create official college challenges (`creatorRole == 'organiser'`) or college announcements.
6. **Immutable Audit Logs**: `/auditLogs/{logId}` cannot be updated or deleted by anyone.
7. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps on protected writes use `request.time` and `createdAt` is immutable on update.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Role Escalation**: User creates `/users/{uid}` with `role: 'admin'` or `role: 'organiser'`.
2. **XP/Coin Tampering**: User creates `/users/{uid}` with `xp: 999999, coins: 50000`.
3. **PII Cross-Read**: User B calls `get(/users/userA/private/info)`.
4. **Shadow Ghost Field**: User sends `{ ...validTask, isVerified: true }` on `/tasks/{taskId}` create.
5. **Owner Spoofing**: User A creates `/habits/{habitId}` with `ownerId: 'userB'`.
6. **Blanket List Scraping**: User B lists `/tasks` without `where('ownerId', '==', uid)` — rejected by `resource.data.ownerId == request.auth.uid`.
7. **Unauthorized Official Challenge**: Regular student creates `/challenges/{id}` with `creatorRole: 'organiser'` or `'platform'`.
8. **Self-Approving Organiser**: Regular student updates `/colleges/{cid}/organisers/{uid}` from `pending` to `approved`.
9. **Reward Catalogue Injection**: Regular student creates `/rewards/{id}` with `costCoins: 0, fulfilmentConfirmed: true`.
10. **Audit Log Tampering**: Any user (even admin) tries to delete or update `/auditLogs/{id}`.
11. **Unverified Email Spoof**: Request where `request.auth.token.email == 'pardhukilli273@gmail.com'` but `request.auth.token.email_verified == false`.
12. **Terminal State Mutation**: User tries to mutate a `resolved` report or `fulfilled` redemption back to `open` / `claimed`.
