# Security Specification — Knightly Leaderboard

## 1. Data Invariants
1. Every document in `/leaderboard/{userId}` MUST have document ID equal to `request.auth.uid` and `data.userId == request.auth.uid`.
2. Zero PII: `/leaderboard/{userId}` MUST NOT accept or store `email`, `realName`, `displayName`, `photoURL`, phone, or any extra/shadow field (`keys().hasOnly(...)`).
3. `nickname` is strictly user-chosen, 2–24 characters (trimmed >= 2), matching `^[a-zA-Z0-9а-яА-ЯёЁ_\- ]+$` (blocks `@`, HTML, scripts, and email strings).
4. Only verified signed-in users (`request.auth != null && request.auth.token.email_verified == true`) may create, update, or delete their own entry.
5. `userId` and `createdAt` are immutable after creation; `createdAt` on create and `updatedAt` on create/update MUST equal `request.time`.
6. Numeric bounds enforced on both create and update:
   - `rating`: integer in `[0, 4000]`
   - `peakRating`: integer in `[0, 4000]` and `peakRating >= rating`
   - `wins`, `draws`, `losses`: integers in `[0, 100000]`
   - `puzzlesSolved`: integer in `[0, 1000000]`
7. `allow list` strictly requires `request.query.limit != null && request.query.limit <= 50` so scraping unbounded collections is denied at the rule layer.
8. Default-deny catch-all `match /{document=**} { allow read, write: if false; }` blocks all other paths.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Create**: guest writes `/leaderboard/alice` -> DENIED.
2. **Cross-User Spoof**: user `alice` creates or updates `/leaderboard/bob` -> DENIED.
3. **UID Field Poisoning**: user `alice` writes `/leaderboard/alice` with `userId: "bob"` -> DENIED.
4. **Shadow PII Field**: user `alice` writes valid fields plus `email: "a@b.com"` -> DENIED (`hasOnly`).
5. **Admin/Role Escalation**: user `alice` adds `isAdmin: true` or `role: "admin"` -> DENIED (`hasOnly`).
6. **Unverified Email Write**: user `alice` with `email_verified: false` writes `/leaderboard/alice` -> DENIED.
7. **Email Inside Nickname**: `nickname: "user@gmail.com"` -> DENIED (regex blocks `@`).
8. **Whitespace-Only / Oversized Nickname**: `nickname: "   "` or 200-char string -> DENIED (`trim().size() >= 2`, `size() <= 24`).
9. **Rating Out of Bounds / Wrong Type**: `rating: 999999` or `rating: "3000"` -> DENIED (`is int`, `0..4000`).
10. **Inconsistent Peak Rating**: `rating: 1500, peakRating: 1200` -> DENIED (`peakRating >= rating`).
11. **Client Timestamp Forgery / Immutable Field Rewrite**: `updatedAt: 2020-01-01` or changing `createdAt` / `userId` on update -> DENIED.
12. **Unbounded List Scraping / Poisoned Doc ID**: `getDocs(collection(db, 'leaderboard'))` without `limit <= 50` or doc ID with 200+ invalid chars -> DENIED.

## 3. Audit Note on `list` and Public Read
The leaderboard contains strictly non-PII public game aliases and scores so visitors can inspect the Top-50 without signing in. Writes are strictly locked to verified owners matching the document path. Note: because Knightly is a client-only static app (no server-side match verification), a determined user with DevTools could theoretically submit a fabricated rating within `[0, 4000]` for their OWN entry; preventing that would require server-side authoritative game validation.
