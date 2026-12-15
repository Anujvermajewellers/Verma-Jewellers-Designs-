# Artificial Jewellery Firestore security test plan

Status: UPDATED TEST PLAN ONLY. Customer email is tied to the signed-in Firebase Authentication email. Delivery requests require the All-India delivery switch to be enabled and a six-digit Indian PIN code. Request-item shape validation and owner-side duplicate-line aggregation are present on the development branch. No Firebase Emulator tests have been run and no rules have been deployed.

## Key security decision
Customers submit documents to `artificialOrderRequests`, not directly to `artificialOrders`. A request is an unconfirmed enquiry. Product prices, variant prices, stock and totals supplied by a browser are untrusted. The owner must check the current catalogue and stock, then create a confirmed order. Do not show a request as paid or confirmed.

This avoids pretending Firestore rules can reliably validate arbitrary cart totals or reserve stock. Automated checkout and payment verification need trusted server-side logic; do not enable prepaid payments in a client-only app.

## Emulator test cases

### Products
1. Signed-out visitor can read active artificial products while the store is enabled.
2. Signed-out visitor cannot read inactive products.
3. Visitor cannot create, edit or delete products.
4. Authenticated non-owner cannot create, edit or delete products.
5. Owner can create, edit and delete artificial products.
6. Turning the artificial store off blocks public product reads but does not change the existing `products` collection.

### Customer profiles
7. Signed-in customer can create a profile only at their own UID.
8. Customer cannot create a profile for another UID.
9. Customer can read and edit only their own allowed profile fields.
10. Customer cannot edit privileged fields or delete their profile.
11. Owner can read profiles for customer support.

### Order requests
12. Signed-in customer can submit a valid COD request when store, checkout and COD are enabled.
13. Signed-out visitor cannot submit a request.
14. Customer cannot submit a request using another customer's UID.
15. Request creation is denied if store, checkout, COD or All-India delivery is disabled.\n16. Request is denied when the postal code is not exactly six digits.
16a. Customer email is included from the authenticated account and is visible to the owner only.
16. Request is denied if required fields are missing, extra fields are supplied, address fields are malformed, or the item list is empty or exceeds 10 entries.\n17. Request is denied if any item is not a map, has an invalid productId, contains unsupported keys, or has a non-integer/out-of-range quantity.\n18. Owner confirmation aggregates repeated product IDs before checking stock; repeated lines cannot bypass stock validation or cause incorrect stock reservation.
17. Customer can read only their own request.
18. Customer cannot edit or delete a submitted request.
19. Owner can read and update requests after review.
20. Owner manually verifies product IDs, current prices, variant availability, stock, delivery charge and customer details before creating a confirmed order.

### Confirmed orders and settings
21. Customer cannot create a confirmed order, even with a forged total or payment status.
22. Customer cannot change payment status, order status, tracking ID or courier details.
23. Customer can read only confirmed orders whose `customerUid` matches their UID.
24. Owner alone can create, update and delete confirmed orders.
25. Public clients can read the store settings document but cannot change any setting.
26. Only owner can change store switches, COD, checkout and shipping settings.

## Manual review before any deployment
- Verify the owner UID against the intended Firebase Authentication account.
- Run all cases with Firebase Emulator Suite and the Rules Unit Testing library.
- Check Firestore rule compilation and test query behaviour.
- Review whether the owner should be able to read all customer profile/order data.
- Carefully merge the artificial collection rules into the existing rules; never replace the live rules with this draft wholesale.
- Confirm the exact Firebase project and backup before any deployment.
