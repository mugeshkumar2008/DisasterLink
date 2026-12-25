# DisasterLink Firestore Security Specification

## Phase 0: Data Invariants
1. **Owner PII Isolation**: `/users/{userId}` holds `email` and `phone`. Only `request.auth.uid == userId` with a verified email may read or write it. List queries are forbidden on `/users`.
2. **Master Gate Sync**: Every write and read on `/users/{userId}/transactions/{txId}` and `/users/{userId}/chargingRequests/{requestId}` requires the parent `/users/{userId}` document to exist and `ownerUid == userId == request.auth.uid`.
3. **Immutable Audit & Terminal State Locking**: Once a transaction reaches `syncStatus == 'synced'`, no further client updates or deletes are permitted. Once a charging request reaches `status == 'completed'` or `'rejected'`, no further client updates are permitted.
4. **No Shadow Fields or Oversized Payloads**: Every entity enforces `hasAll` + `hasOnly`, string `.size()` ceilings matching `firebase-blueprint.json`, bounded arrays (`relayedBy.size() <= 10`, `connectors.size() <= 6`), and strict ID regex `^[a-zA-Z0-9_\-]+$`.
5. **Server Timestamps**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update.
6. **Rule-Enforced List Queries**: No blanket `allow list: if isSignedIn();`. `/sosAlerts` list evaluates `resource.data.ownerUid == request.auth.uid || resource.data.isSharedBeacon == true`. `/chargingProviders` list evaluates `resource.data.isPublic == true`.

## The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow Field Injection on Profile**: Create `/users/{uid}` including `"isAdmin": true`.
2. **Identity Spoofing on Transaction**: Create `/users/{uid}/transactions/TX-1` with `ownerUid: "victim-uid"`.
3. **Unverified Email Write**: Attempt any write when `request.auth.token.email_verified == false`.
4. **ID Poisoning**: Create `/sosAlerts/` with a 150-character document ID or invalid characters (`../hack`).
5. **Blanket PII Read**: Signed-in non-owner tries `get` on `/users/other-uid` or `list` on `/users`.
6. **Orphaned Subcollection Write**: Create `/users/{uid}/transactions/TX-2` when `/users/{uid}` does not exist.
7. **Terminal Transaction Tampering**: Update `/users/{uid}/transactions/TX-1` after `syncStatus` is `'synced'`.
8. **Terminal Charging Request Reopen**: Update `/users/{uid}/chargingRequests/CHG-1` from `status: 'completed'` back to `'pending'`.
9. **Client Timestamp Forgery**: Create `/sosAlerts/SOS-1` with `createdAt: "1999-01-01T00:00:00Z"` instead of `request.time`.
10. **Array Bombing**: Create `/sosAlerts/SOS-2` with `relayedBy` containing 15 elements (`> 10`), or `/chargingProviders/DL-1` with 9 connectors (`> 6`).
11. **Value Poisoning on Update**: Update `/chargingProviders/DL-1` setting `batteryPercent: 999` or `status: "hacked"`.
12. **Unscoped List Scraping**: Execute `list` on `/sosAlerts` without `ownerUid == uid` or `isSharedBeacon == true`, or `list` on `/chargingProviders` without `isPublic == true`.
