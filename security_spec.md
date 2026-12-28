# Mr. Baker — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Namespace Isolation**: Only `users`, `user_addresses`, and `mb_*` collections are allowed. All other paths default-deny.
2. **Identity Integrity**: Every user-owned document (`users`, `user_addresses`, `mb_carts`, `mb_orders`, `mb_order_items`, `mb_payment_transactions`, `mb_shipments`, `mb_notifications`) must match `request.auth.uid`.
3. **PII Isolation**: User profiles, addresses, orders, payment transactions, and support tickets are readable only by their owner or a verified admin (`email_verified == true`).
4. **Immutable Ownership & Timestamps**: `userId`, `orderId`, `createdAt` cannot change after creation; `createdAt`/`updatedAt` must equal `request.time`.
5. **Catalog Protection**: `mb_categories`, `mb_products`, and `mb_app_settings` are publicly readable for storefront browsing and writable only by verified admins.
6. **Cart Bounding**: `mb_carts/{userId}.items` is strictly capped at `<= 30` elements.
7. **Support Ticket Integrity**: `mb_support_tickets` accepts validated customer/guest inquiries only with `status == 'open'`, bounded strings, and server timestamp.
8. **Order Atomicity & Status Locking**: Users may only create orders with `orderStatus == 'placed'`; terminal orders (`delivered`, `cancelled`) cannot be updated by non-admins. Users can only request cancellation of their own `placed`/`confirmed` order via `affectedKeys().hasOnly(['orderStatus', 'updatedAt'])`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Order**: Create `mb_orders/o1` with `userId: "victim_uid"` as `"attacker_uid"`. → `PERMISSION_DENIED`
2. **Shadow Field Injection on User**: Create `users/attacker_uid` including `"isAdmin": true`. → `PERMISSION_DENIED`
3. **Email Spoofing Admin Write**: Attempt write to `mb_products/p1` with `token.email: "nabamitaparal1234@gmail.com"` and `email_verified: false`. → `PERMISSION_DENIED`
4. **PII Cross-Read on Address**: Read `user_addresses/addr_victim` as `"attacker_uid"`. → `PERMISSION_DENIED`
5. **Blanket List Scrape on Orders**: Query `mb_orders` without `where('userId', '==', uid)`. → `PERMISSION_DENIED`
6. **Cart Overflow Attack**: Write `mb_carts/uid` with `items` array of length 35. → `PERMISSION_DENIED`
7. **Resource Poisoning ID**: Create `user_addresses/` with 200-char ID containing spaces/slashes. → `PERMISSION_DENIED`
8. **Timestamp Forgery**: Create `mb_support_tickets/t1` with client-supplied past timestamp instead of `serverTimestamp()`. → `PERMISSION_DENIED`
9. **State Shortcutting on Order**: Create `mb_orders/o2` with `orderStatus: "delivered"` and `paymentStatus: "paid"`. → `PERMISSION_DENIED`
10. **Terminal State Mutation**: Update a `delivered` order back to `placed` as owner. → `PERMISSION_DENIED`
11. **Type Poisoning on Support Ticket**: Create `mb_support_tickets/t2` with `message: 12345` or length > 1000. → `PERMISSION_DENIED`
12. **Unauthorized Collection Access**: Read/write `/mc_orders/x1` or `/gk_items/x1`. → `PERMISSION_DENIED`
