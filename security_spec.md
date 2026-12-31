# Firestore Security Spec & Payload-First TDD

## Data Invariants
1. **PII Isolation**: `/users/{userId}` stores `email` and private account info and is readable/writable strictly by `userId == request.auth.uid` or verified `isAdmin()`.
2. **No Self-Assigned Admin**: Users creating `/users/{userId}` can only set `role == 'player'` and can never mutate `role` during update (unless `isAdmin()`).
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `authorId`, `sellerId`, and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Public Profile & Presence Integrity**: Users may only write their own `/publicProfiles/{userId}`, `/onlinePresence/{userId}`, `/farms/{userId}`, and `/publicFarms/{userId}` documents.
5. **Global Chat Immutability**: Chat messages cannot be edited after creation; only the author or an admin may delete them; non-admins cannot set `isAdmin: true`.
6. **Global Market Terminal State Lock**: Once `status` becomes `'sold'` or `'cancelled'`, non-admins cannot modify the listing again. Sellers cannot buy their own listing; buyers may only transition `'active' -> 'sold'` with `buyerId == request.auth.uid`.
7. **Admin-Only Governance**: `/announcements/*`, `/admins/*`, and `/adminAuditLogs/*` require verified `isAdmin()` (`email_verified == true` for bootstrapped email or existence in `/admins/{uid}`).
8. **Size & Shape Enforcement**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string enforces min/max `.size()`, and every array enforces `.size() <= MAX`.

## Dirty Dozen Adversarial Payloads
1. **Self-Admin Escalation**: Create `/users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Create `/users/{uid}` with extra ghost field `isVerified: true`. Expected: `PERMISSION_DENIED`.
3. **Cross-User PII Read**: Read `/users/{otherUid}` as a non-admin signed-in user. Expected: `PERMISSION_DENIED`.
4. **Spoofed Chat Author**: Create `/globalChat/{id}` with `authorId: otherUid`. Expected: `PERMISSION_DENIED`.
5. **Fake Admin Chat Badge**: Non-admin creates `/globalChat/{id}` with `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **Chat Message Tampering**: Update `/globalChat/{id}` text after posting. Expected: `PERMISSION_DENIED`.
7. **Forged Timestamp**: Create `/globalChat/{id}` with client-supplied past `createdAt`. Expected: `PERMISSION_DENIED`.
8. **Self-Purchase Market Listing**: Seller updates own `/globalMarket/{id}` to `status: "sold", buyerId: sellerId`. Expected: `PERMISSION_DENIED`.
9. **Terminal State Reopen**: Update `/globalMarket/{id}` from `status: "sold"` back to `status: "active"`. Expected: `PERMISSION_DENIED`.
10. **Value Poisoning Price**: Create `/globalMarket/{id}` with `price: -999` or `price: "free"`. Expected: `PERMISSION_DENIED`.
11. **ID Poisoning**: Create `/onlinePresence/{1500_char_id}` or ID with spaces/slashes. Expected: `PERMISSION_DENIED`.
12. **Unverified Admin Email Spoof**: Write `/announcements/current` using admin email with `email_verified: false`. Expected: `PERMISSION_DENIED`.
