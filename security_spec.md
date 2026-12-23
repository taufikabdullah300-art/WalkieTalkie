# Security Specification — Siaga Talkie Firestore Rules

## 1. Data Invariants
1. **Default Deny**: Every unmatched path denies both reads and writes.
2. **PII Isolation**: `email`, `whatsapp`, and `address` live solely in `/users/{userId}/private/info` and are readable/writable only by `request.auth.uid == userId`.
3. **Master Gate Membership**: Access to `/groups/{groupId}` and its subcollections (`members`, `voiceBroadcasts`, `alerts`, `phoneInvites`, `joinRequests`) is governed strictly by `/groups/{groupId}/members/{request.auth.uid}`.
4. **No Blanket Lists**: `groups` and `inviteCodes` cannot be listed globally. Home screens read `/users/{userId}/memberships`. Invite code lookups use exact `getDoc` on `/inviteCodes/{code}`.
5. **Invite Code Proof**: A user creating a `joinRequests/{userId}` document must supply the exact `inviteCode` matching `/groups/{groupId}.inviteCode` and start with `status == 'PENDING'`.
6. **Admin Authority**: Only `members/{uid}.role == 'admin'` can approve/reject join requests, promote/demote or remove other members, resolve alerts to `'DITANGANI'`, or manage `phoneInvites`.
7. **PTT Mutex & Terminal Alerts**: Alerts in terminal status `'DITANGANI'` cannot be reopened or mutated. Group creators must atomically write the group, inviteCode, creator admin member, and membership mirror in a single batch.
8. **Temporal & Schema Integrity**: Every create/update validates strict key allowlists, string lengths, ID regex, and server timestamps (`request.time`).

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated read of `/groups/grp1`**: Denied by default + `isSignedIn()`.
2. **Non-owner reading `/users/victim/private/info`**: Denied (`request.auth.uid != userId`).
3. **Blanket `list` on `/inviteCodes`**: Denied (`allow list: if false`).
4. **Blanket `list` on `/groups`**: Denied (`allow list: if false`).
5. **Self-promotion on `/groups/g1/members/attacker`** (`role: 'admin'` by normal user): Denied unless matching creator batch or existing admin.
6. **Join request with wrong `inviteCode`**: Denied by parent group `inviteCode` check.
7. **Shadow field injection** (`isVerified: true` on `users/u1`): Denied by `hasOnly(...)`.
8. **ID poisoning** (150-char or invalid symbol doc ID): Denied by `isValidId()`.
9. **Value poisoning** (`note` length 5000 chars on alert): Denied by `size() <= 400`.
10. **Non-member reading `/groups/g1/alerts`**: Denied by `isGroupMember(groupId)`.
11. **Non-member posting `/groups/g1/voiceBroadcasts`**: Denied by `isGroupMember(groupId)`.
12. **Client spoofing `createdAt` or `senderId`**: Denied by `createdAt == request.time` and `senderId == request.auth.uid`.
