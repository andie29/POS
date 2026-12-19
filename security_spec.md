# Counterline POS Security Specification

## 1. Data Invariants
1. **Store Ownership Isolation**: Every store document `/stores/{storeId}` has `storeId == request.auth.uid` and `ownerId == request.auth.uid`. Every subcollection record (`products`, `orders`, `customers`, `heldOrders`) requires the parent `/stores/{storeId}` to exist and belong to `request.auth.uid`.
2. **Verified Users Only**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never change on update. `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Keys & Types**: Every create enforces `keys().hasAll(...)` and `keys().hasOnly(...)` with no shadow fields. Every string enforces `.size()` bounds. Every array enforces `.size() >= 1 && .size() <= 30`.
5. **Terminal Order Locking**: Orders can only transition from `completed` to `refunded` or `voided`. Once `refunded` or `voided`, no further client updates are permitted. Orders cannot be deleted by clients.
6. **PII Isolation**: Customer records (`email`, `phone`, `notes`) reside strictly under `/stores/{storeId}/customers/{customerId}` and are unreadable by any user other than `storeId`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-Store Read/List**: User B attempts to list `/stores/{userA}/orders`.
2. **Cross-Store Customer PII Read**: User B attempts `get` on `/stores/{userA}/customers/cust_1`.
3. **Unverified Email Write**: User with `email_verified: false` creates `/stores/{uid}/products/p1`.
4. **Identity Spoofing on Product**: User A creates `/stores/{userA}/products/p2` with `ownerId: "userB"`.
5. **Shadow Field Injection**: User A creates a product containing extra field `isAdmin: true`.
6. **Path Variable Poisoning**: User A writes `/stores/{userA}/products/bad$id!@#`.
7. **Order Total Poisoning / Type Swap**: User A updates order `status` with `total: "999"` (string instead of number).
8. **Terminal State Reversal**: User A updates an already `refunded` order back to `completed`.
9. **Timestamp Forgery**: User A creates an order with client-forged `createdAt: 2020-01-01`.
10. **Unbounded Line Items Array**: User A creates an order with 35 items (> 30 max).
11. **Immutable Owner Rewrite**: User A updates a customer changing `ownerId` to another UID.
12. **Client Order Deletion**: User A attempts `delete` on `/stores/{userA}/orders/ord_1`.

## 3. Verification Checklist
- Default-deny catch-all at the top of `match /databases/{database}/documents`.
- Standalone `isValid*` helper called on both `create` and `update`.
- `isValidId()` applied on single-doc `get`, `create`, `update`, `delete` operations.
- `allow list` scoped via bound `storeId` ownership and `resource.data.ownerId == request.auth.uid`.
