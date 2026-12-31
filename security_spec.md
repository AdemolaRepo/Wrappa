# WRAPPA Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth**: Firebase Authentication (`request.auth.uid`) with verified email (`request.auth.token.email_verified == true`).
- **`/users/{userId}`**:
  - Contains PII (`email`, `displayName`, `photoURL`). Strictly owner-only (`request.auth.uid == userId`).
  - No `list` access allowed on `/users` (prevents user enumeration/scraping).
  - `uid` and `createdAt` are immutable; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
- **`/wraps/{wrapId}`**:
  - Owned strictly by `ownerId == request.auth.uid`.
  - `get` and `list` strictly enforce `resource.data.ownerId == request.auth.uid`.
  - `id` matches path `{wrapId}` and `^[a-zA-Z0-9_\-]+$` (max 128 chars).
  - `slides` is a strictly bounded list (`size() >= 1 && size() <= 6`) with first-element type/key validation.
  - `ownerId`, `id`, and `createdAt` are immutable after creation; `updatedAt == request.time` on every write.
  - Updates use explicit Action-Based `affectedKeys().hasOnly(...)` allowlists (`edit_wrap`).
- **`/feedback/{feedbackId}`**:
  - Owned strictly by `ownerId == request.auth.uid`.
  - `rating` must be an integer between `1` and `5`; `comment` max 1000 chars.
  - Strictly append-only (`update` and `delete` denied).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `/wraps/wrap-1` with `request.auth == null`.
2. **Unverified Email Write**: Create `/wraps/wrap-1` with `request.auth.token.email_verified == false`.
3. **Cross-User Identity Spoofing**: User `alice` creates `/wraps/wrap-2` with `ownerId: "bob"`.
4. **Cross-User PII Read**: User `alice` attempts `get` on `/users/bob`.
5. **User Collection Enumeration**: User `alice` attempts `list` on `/users`.
6. **Shadow Field Injection ("Ghost Field")**: User `alice` creates `/users/alice` or `/wraps/wrap-1` with extra key `isAdmin: true` or `role: "admin"`.
7. **ID Poisoning**: User `alice` creates `/wraps/bad..id/../../root` or a 200-char doc ID failing `^[a-zA-Z0-9_\-]+$`.
8. **Immutable Field Tampering**: User `alice` updates `/wraps/wrap-1` attempting to mutate `ownerId` or `createdAt`.
9. **Client Timestamp Forgery**: User `alice` creates `/wraps/wrap-1` with a backdated client timestamp (`createdAt != request.time`).
10. **Array Overflow / Denial of Wallet**: User `alice` creates `/wraps/wrap-1` with 25 slides (`slides.size() > 6`) or a 10,000-char `standout_post` (`size() > 4000`).
11. **Value Poisoning on Allowed Key**: User `alice` updates `/wraps/wrap-1` setting `outputFormat: "invalid_format"` or `title: 12345`.
12. **Immutable Feedback Tampering**: User `alice` attempts to `update` or `delete` `/feedback/fb-1`, or create with `rating: 99`.
