# RescueBridge Firestore Security Specification

## 1. Data Invariants
1. Every document in `/users/{userId}` must belong strictly to the authenticated user (`userId == request.auth.uid`), with verified email (`request.auth.token.email_verified == true`), and server-enforced `createdAt` / `updatedAt` timestamps.
2. Every document in `/incidents/{incidentId}` must have `ownerId == request.auth.uid`, valid ID format (`^[a-zA-Z0-9_\-]+$`), bounded string and list lengths, valid enums (`category`, `priority`, `status`), `isDemo == false`, and server-enforced timestamps.
3. No unauthenticated read or list operation is permitted on any collection. List queries on `/incidents` must evaluate `resource.data.ownerId == request.auth.uid` (or `isAdmin()`).
4. Once an incident's `status` reaches `'Resolved'`, non-admin users cannot mutate its triage fields (`priority`, `summary`, `status`), enforcing terminal state locking while admins retain override capability.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/incidents/INC-001`.
2. Unauthenticated list on `/incidents` without owner filter.
3. Cross-user `get` on `/users/other_uid` or `/incidents/other_user_inc`.
4. Unverified email user (`email_verified: false`) attempting `create` on `/incidents/INC-100`.
5. Identity spoofing: user A creating `/incidents/INC-101` with `ownerId: "user_B"`.
6. Shadow field injection: creating `/incidents/INC-102` with extra key `isAdminApproved: true`.
7. Resource poisoning: document ID longer than 128 chars or containing invalid characters (`../bad`).
8. Unbounded string poisoning: `description` exceeding 5000 chars or `title` empty.
9. Unbounded array poisoning: `potentialHazards` with 25 items (limit 12).
10. Timestamp spoofing: `createdAt` set to a client timestamp instead of `request.time`.
11. Immutable field tampering: updating `ownerId` or `createdAt` on an existing incident.
12. Terminal state tampering: updating a `'Resolved'` incident as a non-admin user.
