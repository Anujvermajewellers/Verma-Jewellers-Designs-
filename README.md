# Verma Jewellers Designs

A mobile-friendly public jewellery catalogue with Firebase Authentication for owner sign-in and Firestore for product details.

## Included
- Public catalogue, search, category filters and local favourites
- Owner sign-in with Firebase Email/Password
- Owner add/edit/delete for product details
- No prices, gross weight, HUID or SKU fields
- Responsive black-and-gold theme

## Firebase setup
1. Enable Email/Password in Firebase Authentication.
2. Create a Firestore database.
3. Create your owner account in Firebase Authentication (Add user).
4. Copy that user's UID.
5. In Firestore Rules, replace REPLACE_WITH_OWNER_UID in firestore.rules with the UID, then publish the rules.
6. Create the products collection by adding the first product from the website after deploying.

## Images
This first free-plan version accepts image URLs; it does not upload image files. Firebase Storage may require a paid billing plan for new projects. Do not add a private GitHub token to the website.

## GitHub Pages
Repository Settings -> Pages -> Deploy from a branch -> main -> /(root) -> Save.
