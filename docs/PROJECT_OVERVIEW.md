# Happy Marketplace: project overview

[5.1.1 Steps 1-5](PHASE_5_1_FEATURE_PLAN.md) provide types, identity helpers,
mapped Axios requests, Redux login/logout, the ID 1 admin selector, and the
connected Account form. [Step 6A](PHASE_5_1_FEATURE_PLAN.md#delivered-step-6a)
adds role-aware menus, identity, Logout, protected routes/actions, and the guest
dialog. Step 6B adds user-keyed local carts and connects the existing controls,
including the owner checks described in 6C. Step 7 filters/checks saved data and
verifies restored identity before access. Its agreed acceptance is complete;
keyboard/focus work is explicitly deferred.

## Working and learning approach

- Keep code small and simple. Add only what the current agreed step needs.
- Do not add extra files, helpers, settings, or future features without a clear need.
- Use simple words in docs and chat. Explain new terms and how the parts work together.

## Purpose and scope

Build a learning/demo marketplace with a mobile-first React interface, product
catalogue, fake login, local cart behavior, and an admin-controlled product limit.
Fake Store API is the backend; this project does not build its own backend.

The mobile reference is inspiration, not a design to copy:
[design reference](https://docs.google.com/drawings/d/1AScz1Mx2setqWXdq_Jr9wpyqDpEbpkhd0V_rYl_YWxc/edit).
Tablet and desktop layouts must be designed as well, including a larger logo.

Related documents:
[architecture](ARCHITECTURE.md) and [implementation phases](IMPLEMENTATION_PHASES.md).
The root [AGENTS.md](../AGENTS.md) is the coding-assistant entry point.

## Required technology

- React with TypeScript (existing Vite application).
- Repository ESLint configuration: [eslint.config.js](../eslint.config.js).
- Redux and Redux Thunk for asynchronous coordination.
- Axios for API requests.
- Extensive use of Material UI, customized primary and secondary theme colors.
- Plain CSS only; mobile-first rules and MUI CSS cascade layers.

Redux Toolkit and React Redux power auth state, the cart, and the product-limit setting.
Redux-persist whitelists cart/settings. The saved cart field holds one active
owner/items snapshot or null; Redux auth is not persisted. A separate token-storage
helper owns the `happy-marketplace-token` key.
Current-format transforms validate saved data. PersistGate waits for storage;
a separate thunk verifies a saved user before protected access.
Browser process restart checks pass; storage failures remain pending.
React Router handles URL navigation. Axios is installed and used by login/single-user
services and mapped product requests connected through Redux to the catalogue.
Products calls its service directly from its request hook; the user-approved
simplification removes a pass-through thunk, not Redux product storage.
No additional test framework is installed.
Redux Toolkit's default thunk middleware runs the sign-in flow;
RTK Query is not the selected asynchronous approach.

## Functional requirements

### Products

- Request products from `GET https://fakestoreapi.com/products`.
- Show title, price, description, category, image, original numeric rating, and stars.
- Round whole stars: 3.4 becomes 3; 3.5 becomes 4. Keep the numeric rate unrounded.
- Permit Add to cart only for authenticated users.
- Keep the button enabled for guests, but open a login-required dialog instead
  of mutating the cart. Offer Cancel and Log in; Log in opens the Login page.

### Cart

- Show added products in a compact form, without an Add to cart button.
- Reuse ProductCard for catalogue and cart content through typed variant props.
- Repeated additions increment quantity rather than duplicate product rows.
- Show quantity per item and a total based on unit price times quantity.
- Include plus/minus quantity controls and a delete icon. Minus at one removes
  the item. Show image, category, title, unit price, and subtotal in one row per
  product; omit rating and description.
- Use container queries to stack each cart card's image/details in narrow
  containers and place them side by side in wider containers. Keep catalogue
  cards vertical.
- Show an enabled Buy control without checkout functionality initially.
- Keep exactly one local cart per user, keyed by stable user ID.
  Authentication, user lookup, and products use the API; carts do not.
- Store compact product snapshots and quantities in Redux and persist them
  locally. No cart ID, cart API requests, or backend cart selection is needed.
  This replaces the earlier backend-cart proposal.
- Persist a separate cart per user across logout/login and refresh. Hide Cart
  from anonymous navigation and block direct access and additions when logged out.

### Login and logout

- Submit username and password to `POST https://fakestoreapi.com/auth/login`
  using Axios; persist the returned token in local storage.
- Show anonymous/authenticated navigation appropriately.
- Restore the authenticated session after refresh, including the user identity
  needed to load the correct cart and determine admin status. Keep login across
  browser restart until Logout, using localStorage.
- Logout removes the active session and returns the UI to anonymous state,
  without deleting the user's saved cart.
- Never persist passwords. This is demo authentication, not production security.

### Admin

- Use user ID 1 as the admin. This confirmed change replaces the original random
  selection requirement; no admin choice needs to be saved.
- Restrict admin navigation/page access to that demo role.
- Provide an integer slider from 10 to 20 for the products limit.
- Persist the limit in local storage and request `/products?limit=<value>`.
- Share the limit across accounts in this browser; only the admin may change it.
  A cross-device shared setting would require backend support.
- Commit slider changes before refetching rather than requesting on every drag.

## Current implementation checkpoint

| Area | Implemented | Not yet implemented or verified |
| --- | --- | --- |
| Foundation | MUI, Emotion, CSS layers, custom palette/type, CssBaseline | Final visual/browser acceptance |
| Shell | Header, asset logo, footer, main container, responsive spacing | Full responsive regression pass |
| Navigation | Router, role-aware desktop/mobile links, identity, Logout, protected Cart/Admin routes | Production-host verification, final acceptance |
| Products | API catalogue, mapped service/thunk, cards/ratings/grid, Skeletons, local error/Retry and empty UI; contained images, local failed-image placeholder, long-text wrapping; agreed final browser matrix verified | Deferred keyboard/focus and broader accessibility acceptance |
| Cart and login | Real login, guest dialog, owner-checked API-only carts; controls/totals; original snapshots preserved on refetch and limit changes; compact saving, account separation, catalogue failure, refresh/restart, invalid-data retention, and failed-image controls verified | Storage failures, broader accessibility acceptance |
| Admin | Integer 10-20 slider, saved shared limit, ID 1 guards; pointer draft/commit and no background fetch verified; Products uses committed limits without changing cart snapshots | Broader accessibility acceptance |
| State and requests | Redux holds verified session, user carts, products, committed limit; React hooks own request status/error/retry/cancel, with one shared verification owner; only token, carts, and limit are persisted | Storage failures, remaining edge-case acceptance |
| Validation | All 26 current tests and lint/build pass; token-free Redux state/actions, separate token saving, failed token writes, logout/relogin, refresh, verification Retry/reset, and previous-format compatibility browser checks; products/cart Steps 1-10 earlier browser checks | Deferred keyboard/focus and broader accessibility work, full storage exception tests, production-host verification |

### Deliberate UI changes and requirement gaps

- Category is displayed above the product title as requested.
- The anonymous login caption below Add to cart was removed by request.
  A login-required dialog now explains the restriction after clicking the button.
- Step 6A replaces the assumed logged-in preview with real session checks:
  guests see Products/Login and the login-required dialog on Add to cart.
  Cart is hidden/protected for guests; Admin is restricted to ID 1.
  Step 6B now selects and changes only the signed-in user's cart.
- Root persistence saves one active `{ userId, items }` snapshot under
  `cart`, plus the shared limit. Signed-out storage has `cart: null` and no
  separate auth value. Redux retains all user carts until refresh/closing the app.
  Login and logout rewrite the snapshot even without cart-item changes.
  Logging in again in the same running app restores that user's memory cart;
  refresh restores only the saved owner, and signed-out refresh loses all carts.
  User details and hook/form request fields are not saved. Redux auth contains
  only a verified `{ id, username }` value or null; tokens are excluded from Redux
  state and action payloads, including restored actions. Products contains only product data. Loading,
  success/failure, errors, retries, and cancellation belong to React hooks.
  One AuthProvider shares token-verification state without adding it to Redux.
  [tokenStorage](../src/services/tokenStorage.ts) reads/writes/removes the token
  directly in its separate localStorage key. Login verifies the returned identity,
  checks cancellation, saves the token, then dispatches only user data.
  A failed token save rejects login. Verification rereads the token from storage;
  React hooks track request state, not the token itself. Previous saved sessions
  supply only their token, moved to the separate key when no current token exists;
  the previous token/cart format restores only that
  token owner's cart. Saved identity metadata is ignored. The new snapshot's
  owner must match the token ID; it never establishes authenticated identity.
  Cart/Admin wait without redirecting during
  checking; public Products remains visible with cart actions disabled.
  Failed verification offers Retry or Sign in on Account. Protected Cart/Admin
  URLs redirect there after a failed check. Login stays reachable during checking,
  with a normal spinner on Account and no technical verification alert.
  Verification checks current auth when its request finishes, without a store
  subscription. If a user is already authenticated, it keeps that user and clears
  the old verification UI.
  Rejecting/resetting a saved token removes its key and writes a null cart even when Redux auth
  was already null, fixing the earlier saved-token removal issue.
  Invalid user carts and invalid user-ID entries are discarded on restoration;
  valid owners remain intact. Invalid overall structures restore empty carts.
  Discards log warnings without UI alerts. Redux keeps only `cart.byUserId`;
  Redux Persist saves only the active owner's validated cart, with no recovery metadata or retained
  rejected values. Users can add products to their empty cart normally.
  Current-format validators are not
  old-format migration. Browser storage/JSON failure handling remains Step 8.
- React Router replaces page-selection context. Routes are `/products`, `/cart`,
  `/admin`, and `/account`; `/` redirects to `/products`. Unknown URLs show a
  not-found screen with a Products link. Navigation and logo links do not reload
  the app, preserving the in-memory cart. Account inputs reset when leaving.
- Admin navigation/page/action access is restricted to ID 1. Its slider controls
  the number of products, not pages. Draft values stay local during dragging;
  releasing the slider commits the value to Redux, and redux-persist saves
  settings to local storage. Committed keyboard changes also update Redux. With no saved
  setting, show 20 products. The former manual-storage format is ignored; the
  switch to redux-persist intentionally starts at 20 without migrating that value.
  The settings reducer rejects invalid committed limits with a RangeError.
  Settings runtime state and storage both hold the numeric limit.
  Invalid saved limits automatically become and save back as 20, without
  a UI warning or reset button. Missing data also uses 20.
  Valid setting changes still require ID 1;
  automatic recovery also works for guests.
  Cart snapshots are unaffected by changes to the catalogue limit.
- Products uses the latest committed limit. Same-limit visits reuse the last
  successful result or share the running request; an empty result also counts as
  successful. Different limits cancel outdated requests; Retry always fetches.
  Failures are not cached. The cache keeps one result in memory, not storage.
  Refresh starts fresh. An already-running request may finish after navigation
  and update Redux; Admin itself never starts a product request.
  Initial/replacement loading uses Skeletons, failure uses a page-local
  Alert/Retry, and successful `[]` shows "No products are available right now."
  The products hook uses separate loading/error values and a Retry counter;
  its effect ignores local updates after cleanup. Shared request/cache logic
  lives beside the hook, outside Redux request state; it commits only current
  results. Existing Redux products remain while a replacement is loading, hidden
  by Skeletons. The unused clear-products action is removed.
  The mock catalogue and its illustrations are removed, with no sample fallback.
  The user confirmed no saved sample carts need preserving; cart behavior and
  saved formats remain unchanged, without cleanup, migration, or source IDs.
- Cards display rounded stars, the original numeric rate, and review count in
  parentheses. Star rounding does not change the displayed numeric rate.
- Catalogue images fit a bounded area without stretching or cropping. A failed
  image shows Image unavailable in catalogue/cart without disabling the product
  or changing its saved URL. Long real text can wrap instead of being clipped.
  Step 10 verifies 3.4/3.5 star rounding and the agreed products/cart browser
  matrix, including real production-preview content and image failures.
- USD is confirmed; keep the existing en-US preview formatting unless changed.
- The guest link is labeled Login in both menus, keeping `/account` as the URL.
  Signed-in menus show username/Logout instead. Desktop identity is an outlined
  person-icon Chip; mobile identity wraps as plain text. Logout returns to
  Products, clearing auth but preserving cart contents and settings.
  The form still uses `useForm`,
  clears on leaving the page, and masks passwords with an eye-button toggle.
  Incomplete submissions show required-field errors, including whitespace-only
  usernames and passwords. Submission dispatches the sign-in thunk. Username, password, and
  Submit are disabled while checking; Submit text does not change. Failed
  requests clear both fields, show a safe error, and allow retry. A matching
  session redirects to Products. Leaving Login cancels its request and drops
  the local error; returning starts fresh. Retry requires re-entered credentials,
  not retained passwords. The login hook keeps only loading/error and its abort
  controller, without subscribing to auth changes. The sign-in thunk checks
  cancellation and stores the verified user; the slice contains no request state.
  The page keeps the existing session/verification guards. Direct TextField registration and the existing
  password adornment are preserved. Passwords are never persisted.
- Hero/intro copy, decorative placeholders, and the skip link were removed.
  Accessibility review remains a future acceptance task.

## Confirmed decisions (implementation status noted above)

1. **Fixed admin:** user ID 1 is the demo admin. Other users log in as themselves.
   This replaces random selection and removes the need to fetch all users or
   persist an admin choice. Client-side roles are not backend authorization.
2. **Session restoration:** keep users logged in after refresh. Persist only the
   token for authentication, decode its identity, and fetch the matching API
   user before creating the in-memory session. Derive admin status from whether
   that resolved user ID is 1. Never persist user details or passwords.
3. **Cart lifetime:** keep one local cart per user ID, with no cart API requests
   or separate cart ID. Persist its product snapshots and quantities. Logout hides
   Cart, denies access/additions, and clears the active cart from view without
   deleting saved carts. Logging in restores only that user's cart.
4. **Currency:** use USD; the existing en-US formatting can remain.
5. **Routing (implemented):** React Router's BrowserRouter owns page selection,
   including direct URLs, refresh, and browser history. The former navigation
   context is removed; do not duplicate page state in Redux.

### Remaining implementation details and UI deferrals

- Configure and verify the production host's SPA fallback for direct URLs and
  refresh. Cart/Admin routes are protected in 6A; validated saved-session
  restoration is implemented, with isolated browser process restart verified.
- Restored-user lookup failures offer Retry or Sign in on Account. Token identity
  matching is implemented; expiration handling is intentionally omitted.
- Guest Add to cart dialog is restored in 6A. Keep the removed inline caption absent.
- Restored-limit validation/reset is implemented. Storage read/write/JSON
  failures remain pending; do not treat unavailable storage as covered.

## Out of scope initially

Real payments/orders, registration, product CRUD, a custom backend, search,
filters, backend cart requests, and cross-device cart saving.
User-keyed browser-local saving is planned. Removal and plus/minus quantity
editing are now explicitly requested cart features.

## Next milestone

Products/cart Steps 1-10 and their agreed acceptance are delivered in the
[products/cart plan](PHASE_5_1_2_PRODUCTS_CART_PLAN.md).
Discuss separate 5.1.1 Step 8 storage-failure handling before implementing it.
Production-host verification and deferred keyboard/focus and broader
accessibility work also remain open.
Implement only the next agreed step. The [roadmap](IMPLEMENTATION_PHASES.md)
keeps the later work.
