# Security Specification & Red Team Invariants

## 1. Data Invariants
1. **Super Admin Bootstrap Invariant**: Only `mdtausifraza1459@gmail.com` (with `request.auth.token.email_verified == true`) or an active `SUPER_ADMIN` document in `/admins/{uid}` can create, edit, suspend, or remove admin accounts in `/admins/{adminUid}` or assign `SUPER_ADMIN`/`ADMIN`/`TRAINER` roles in `/users/{uid}`.
2. **No Self-Assigned Roles**: Public self-registration on `/users/{uid}` is strictly restricted to `role == 'MEMBER'`, `isActive == true`, `mustChangePassword == false`, and `uid == request.auth.uid`.
3. **No Plaintext Credentials**: No password or credential field is permitted in any Firestore document schema (`hasOnly(...)` blocks any shadow password/secret fields).
4. **PII Isolation**: Private contact fields (`phone`, `address`, `emergencyContact`) live in `/users/{uid}/private/{docId}` or staff-restricted `/members/{memberId}` documents; blanket `isSignedIn()` reads on user profiles or member records are forbidden.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps on Firestore writes must equal `request.time`.
6. **Path Variable Hardening**: Every document ID variable (`userId`, `adminUid`, `memberId`, etc.) must satisfy `^[a-zA-Z0-9_\\-]+$` and length `<= 128`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/users/uid1` -> `PERMISSION_DENIED`
2. Unauthenticated write to `/admins/attacker` -> `PERMISSION_DENIED`
3. Self-registering on `/users/attacker` with `role: "SUPER_ADMIN"` -> `PERMISSION_DENIED`
4. Self-registering on `/users/attacker` with `role: "ADMIN"` -> `PERMISSION_DENIED`
5. Verified member attempting `update` on `/users/member1` adding `role: "SUPER_ADMIN"` -> `PERMISSION_DENIED`
6. Verified member attempting `update` on `/users/member1` adding ghost field `password: "plain"` -> `PERMISSION_DENIED`
7. Admin (`role: "ADMIN"`) attempting to create/suspend/delete `/admins/otherAdmin` -> `PERMISSION_DENIED` (only `SUPER_ADMIN` allowed)
8. Unverified email (`email_verified: false`) matching `mdtausifraza1459@gmail.com` attempting admin read/write -> `PERMISSION_DENIED`
9. Member attempting `list` on `/members` without `where('ownerUid', '==', uid)` -> `PERMISSION_DENIED`
10. Member attempting `get` on `/users/otherUid/private/info` -> `PERMISSION_DENIED`
11. Oversized string (>128 chars) injected into `{memberId}` path variable -> `PERMISSION_DENIED`
12. Forged client `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
