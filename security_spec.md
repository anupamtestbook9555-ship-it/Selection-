# Horney4Selection Security Specification

## 1. Data Invariants
1. **Owner Isolation**: All documents under `/users/{userId}` and its subcollections (`habits`, `habitLogs`, `scLedger`, `vocab`, `syllabus`, `tests`, `shopPasses`) may only be read or written by the verified owner (`request.auth.uid == userId` and `request.auth.token.email_verified == true`), and `uid` inside every document must equal `request.auth.uid`.
2. **Master Gate**: No subcollection document can be created or updated unless the parent `/users/{userId}` document exists (or is created in the same atomic batch via `existsAfter`).
3. **Immutable Audit Ledger Updates**: Documents in `scLedger` and `tests` cannot be updated once created (`allow update: if false`); `habitLogs` cannot be updated (only created or deleted on undo). Verified owners may delete their own subcollection records solely during an explicit full-account "Reset All Data" action.
4. **Terminal State Locking**: Once a `shopPasses` document reaches `status == 'CONSUMED'`, no further updates are allowed.
5. **Temporal Integrity & Anti-Inflation**: Server timestamps (`createdAt == request.time`, `updatedAt == request.time`, etc.) are strictly enforced on writes, and numerical bounds prevent negative balances or inflated single-action SC claims.
6. **Strict Schema Enforcement**: Every write enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` per action on update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Profile Read**: User B attempts `get(/users/userA)` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: User A with `email_verified: false` attempts to create `/users/userA` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Profile**: User A creates `/users/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
4. **UID Spoofing in Subcollection**: User A creates `/users/userA/habits/h1` with `uid: "userB"` -> `PERMISSION_DENIED`.
5. **Orphaned Subcollection Write**: User A creates `/users/userA/habits/h1` without `/users/userA` existing -> `PERMISSION_DENIED`.
6. **Path ID Poisoning**: User A attempts to create `/users/userA/habits/` with an invalid 200-char ID containing `/` or `$` -> `PERMISSION_DENIED`.
7. **Ledger Tampering (Update)**: User A attempts to update `/users/userA/scLedger/tx1` to raise `amount` from 10 to 9999 -> `PERMISSION_DENIED`.
8. **Ledger Deletion**: User A attempts to delete `/users/userA/scLedger/tx1` -> `PERMISSION_DENIED`.
9. **Terminal Pass Re-Activation**: User A attempts to update a `shopPasses` doc whose existing `status == 'CONSUMED'` back to `'ACTIVE'` -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: User A creates `/users/userA/tests/t1` with backdated `takenAt` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Oversized Payload / Denial of Wallet**: User A creates `/users/userA/vocab/v1` with a 50KB `mnemonic` string -> `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: User B attempts `list` on `/users/userA/habits` -> `PERMISSION_DENIED`.
