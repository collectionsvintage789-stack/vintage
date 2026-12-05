# Seasons Vintage Firestore Security Specification

## 1. Data Invariants
1. **Admin Authority**: Only `collectionsvintage789@gmail.com` (with `request.auth.token.email_verified == true`) holds `isAdmin()` privileges. No user can self-assign `role: "admin"` or `role: "attendant"` on creation or update.
2. **Role Immutability for Non-Admins**: A non-admin user creating `/users/{userId}` must have `uid == request.auth.uid`, `role == "client"`, `status == "active"`, and `attendantApproved == false`. When updating their own profile, they can only modify `displayName`, `phone`, `deliveryLocation`, `requestedRole`, and `updatedAt`.
3. **PII Isolation**: `/users/{userId}` documents contain `email`, `phone`, and `deliveryLocation`. `get` is restricted strictly to `isOwner(userId)` or `isAdmin()`, and `list` is restricted strictly to `isAdmin()`.
4. **Catalog Integrity**: Categories and products are publicly readable (`get`, `list`) for storefront shoppers, but `create` and `delete` are strictly `isAdmin()`. Shop attendants (`isAttendant()`) may only update `stock` and `updatedAt` on `/products/{productId}` and may never alter prices, names, or category assignments.
5. **Sales & Terminal State Locking**: Clients may create `/sales/{saleId}` only with `customerUid == request.auth.uid`, `status == "pending"`, `source == "whatsapp"`, and active account status. Clients may `get` or `list` only their own sales (`resource.data.customerUid == request.auth.uid`). Once a sale reaches a terminal status (`delivered` or `cancelled`), only `isAdmin()` can modify it.
6. **Temporal Integrity & Path Variable Hardening**: Every `create` validates `createdAt == request.time && updatedAt == request.time`; every `update` preserves `createdAt == existing().createdAt` and validates `updatedAt == request.time`. All document IDs match `^[a-zA-Z0-9_\-]+$` and are bounded `<= 128` chars.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Promote to Admin on Signup**: Client writes `/users/{uid}` with `role: "admin"`.
2. **Self-Promote to Attendant on Update**: Client updates `/users/{uid}` changing `role` to `"attendant"` or `attendantApproved: true`.
3. **Ghost Field Injection (Shadow Update)**: Client updates `/users/{uid}` adding `isVip: true`.
4. **Email Spoofing (Unverified Admin Email)**: Token with `email: "collectionsvintage789@gmail.com"` and `email_verified: false` tries to create a product.
5. **PII Scraping (`list /users`)**: Authenticated client or attendant calls `getDocs(collection(db, "users"))`.
6. **Cross-User PII `get`**: Client A reads `/users/{clientB_uid}`.
7. **Unauthorized Price Tampering**: Shop attendant updates `/products/{id}` changing `price` from `1850` to `1`.
8. **Cross-Customer Order Snooping**: Client A queries `/sales` without `where("customerUid", "==", clientA.uid)`.
9. **Client Forging Paid Order**: Client creates `/sales/{id}` with `status: "paid"` or `customerUid: "other_uid"`.
10. **Terminal State Tampering**: Shop attendant tries to update a sale after `status` is already `"delivered"`.
11. **Backdated Timestamp Spoofing**: User creates `/sales/{id}` with `createdAt: Timestamp(2020-01-01)`.
12. **ID Poisoning**: Attacker attempts `setDoc(doc(db, "categories", "a".repeat(200) + "!@#"), {...})`.
