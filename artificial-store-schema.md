# Artificial Jewellery Store — Firestore data plan

Status: DEVELOPMENT DRAFT ONLY. This file does not create collections or change Firebase.

## Separation from the existing catalogue
Keep the current `products` and `settings/site` collections unchanged.
The artificial shop uses its own collections:
- `artificialProducts/{productId}`
- `artificialCustomers/{uid}`
- `artificialOrders/{orderId}`
- `artificialSettings/store`

Do not change the existing catalogue's first-4-items loading or background loading logic.

## 1. artificialProducts/{productId}
Suggested fields:
- `name`: string
- `description`: string
- `category`: string
- `material`: string
- `images`: array of small image data URLs or HTTPS image URLs
- `hasVariants`: boolean
- `pricePaise`: integer (price in paise; never floating point)
- `variants`: array of objects, each with `id`, `label`, `pricePaise`, `stock`
- `stock`: integer (used when there are no variants)
- `active`: boolean
- `createdAt`, `updatedAt`: Firestore timestamps

Use either `pricePaise` + `stock` for a simple product, or `variants` for a variant product. Do not expose unpublished products to customers. Validate prices and stock in trusted application logic as well as rules.

## 2. artificialCustomers/{uid}
Document ID must equal the Firebase Authentication UID:
- `displayName`: string
- `phone`: string
- `createdAt`, `updatedAt`: timestamps

Never store passwords here. Firebase Authentication handles credentials. Customers may read and update only their own profile. Keep payment secrets and sensitive identity documents out of this collection.

## 3. artificialOrders/{orderId}
Suggested fields:
- `customerUid`: authenticated customer's UID
- `customerName`, `phone`: strings
- `shippingAddress`: map containing recipient, address lines, city, state, postal code
- `items`: array of product/variant IDs, names, quantity and price snapshot in paise
- `subtotalPaise`, `shippingPaise`, `totalPaise`: integers
- `paymentMethod`: initially `COD` only for the free-first release
- `paymentStatus`: initially `unpaid`; never let the customer mark an order paid
- `orderStatus`: initially `New Order`
- `createdAt`: timestamp
- Owner-managed optional fields: `courierName`, `trackingId`, `trackingUrl`, `statusUpdatedAt`

Customer may create an order only for their own UID, read only their own orders, and cannot update or delete an order after creation. Only the owner may update order status, tracking or payment status.

Important: Firestore rules cannot safely verify live product prices, reserve stock atomically, or verify payment gateway transactions. Before accepting prepaid orders, use a trusted backend/payment webhook. Do not treat a browser-side success flag or screenshot as proof of payment.

## 4. artificialSettings/store
Owner-managed independent switches:
- `storeEnabled`
- `codEnabled`
- `onlinePaymentsEnabled` (keep false until a secure verified integration exists)
- `whatsappEnabled`
- `customerRegistrationEnabled`
- `checkoutEnabled`
- `allIndiaDeliveryEnabled`
- `shippingPaise`
- `updatedAt`

Public clients may read these switches; only the owner may change them. Enforce every switch in both the interface and the Firestore rules/trusted backend. Pausing new checkout must not hide existing customer orders or tracking.

## Free-plan and image-size note
Firestore document size is limited to 1 MiB. Embedded images count toward that limit, so only use very small optimized images and keep each product document comfortably below the limit. Firestore is not a proper image-hosting service. Do not assume Firebase Storage is available on Spark. Avoid storing full-resolution photos or customer-uploaded files in Firestore.

## Initial release recommendation
Start with product browsing, customer sign-in, owner-managed orders, COD (only if the owner enables it), and manual courier/tracking updates. Keep online payments disabled until a secure, supported, no-fixed-cost verification approach is confirmed. Gateway transaction fees may still apply.

## Deployment warning
This is a planning document, not a deployment instruction. The companion `artificial-store-firestore.rules` is a separate draft. Do not publish it as a replacement for the current rules: it must be reviewed and carefully merged with the existing `products` and `settings` rules first.
