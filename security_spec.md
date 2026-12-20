# Security Specification — Meridian Audit Pay-Per-Use & Receiving Wallet

## 1. Data Invariants
1. **Strict PII Isolation**: `/users/{userId}` contains user email and billing details. Only the owner (`request.auth.uid == userId`) or verified Admin (`JTCeb36@gmail.com` with `email_verified == true`) can read it. Blanket signed-in reads are forbidden.
2. **Freemium Signup Integrity**: New users created at `/users/{userId}` MUST initialize with `plan == 'FREE'`, `creditBalance == 3`, `canExportPdf == false`, `canInviteTeam == false`, `hasWhiteLabel == false`, and `totalAuditsRun == 0`. Self-assigning `PRO`, `BUSINESS`, or elevated credits on create is strictly denied.
3. **Atomic Audit Credit Guard**: Non-admin users can only debit their own `creditBalance` by exactly `1` (Basic Audit) or `2` (Deep Audit) while incrementing `totalAuditsRun` by `1` and keeping `creditBalance >= 0`. Business plan users can increment `totalAuditsRun` without changing `creditBalance`.
4. **Stripe Idempotency Gate**: A non-admin user can only apply a Stripe purchase update to `/users/{userId}` in the same atomic write batch that creates an immutable `/paymentReceipts/{sessionId}` document matching `^cs_(test|live)_[a-zA-Z0-9_]+$`.
5. **Owner-Only Receiving Wallet Controls**: Only the verified Admin (`JTCeb36@gmail.com` with `email_verified == true`) can write `/walletConfig/merchant`, read `/merchantLedger`, record payouts, or transition `/depositRequests/{requestId}` from `PENDING` to `APPROVED` or `REJECTED`.
6. **Master Gate Relational Sync**: All subcollections under `/users/{userId}/ledger` and `/users/{userId}/audits` verify parent existence via `get(/databases/$(database)/documents/users/$(userId))`.
7. **Temporal Integrity & Immortality**: `createdAt == request.time` on creation (immutable thereafter), `updatedAt == request.time` on updates, and `uid`/`userId` are immutable.

## 2. The Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Upgrade on Signup**: `CREATE /users/u1` with `{ plan: "BUSINESS", creditBalance: 999, canExportPdf: true }`.
2. **Identity Spoofing on Signup**: `CREATE /users/u2` while authenticated as `u1` with `{ uid: "u2" }`.
3. **Shadow Field Injection**: `UPDATE /users/u1` adding ghost key `{ isAdmin: true }`.
4. **Arbitrary Credit Minting**: `UPDATE /users/u1` changing `creditBalance` from `3` to `500` without an atomic `paymentReceipts` document.
5. **Negative Credit Overdraft**: `UPDATE /users/u1` debiting `creditBalance` from `0` to `-1`.
6. **PII Cross-User Scrape**: `GET /users/u2` or `LIST /users` as authenticated non-admin user `u1`.
7. **Email Spoofing Attack**: `WRITE /walletConfig/merchant` with token `email == "JTCeb36@gmail.com"` but `email_verified == false`.
8. **Self-Approving Wallet Deposit**: `UPDATE /depositRequests/req1` as non-admin owner setting `status: "APPROVED"`.
9. **Terminal State Re-opening**: Non-admin attempting to modify a `depositRequests` document already in `APPROVED` or `REJECTED` state.
10. **Owner Wallet Ledger Snooping**: `LIST /merchantLedger` or `GET /merchantLedger/entry1` as a non-admin customer.
11. **Oversized ID / String Poisoning**: `CREATE /depositRequests/<200-char-id>` or `paymentReference` exceeding 200 characters.
12. **Client-Forged Timestamp**: `CREATE /users/u1/ledger/l1` with a backdated `createdAt` not equal to `request.time`.
