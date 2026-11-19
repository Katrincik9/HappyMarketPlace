# Happy Marketplace: project overview

[5.1.1 Steps 1-5](PHASE_5_1_FEATURE_PLAN.md) provide types, identity helpers,
mapped Axios requests, Redux login/logout, the ID 1 admin selector, and the
connected Account form. [Step 6A](PHASE_5_1_STEP_6_PLAN.md#delivered-step-6a)
adds role-aware menus, identity, Logout, protected routes/actions, and the guest
dialog. Per-user local carts in 6B/6C remain plans for approval.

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
The current unfiltered redux-persist config saves all three slices; PersistGate
delays rendering until rehydration. Validated session restoration and cart
ownership are not implemented.
React Router handles URL navigation. Axios is installed and used by login/single-user
services. No additional test framework is installed.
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
| Products | 20 local samples reusing four SVG illustrations, cards, ratings, limited fluid grid | API, request states, final browser acceptance |
| Cart and login | Real login, guest dialog, guarded cart actions; rows, quantities, totals | Local cart ownership, safe per-user persistence |
| Admin | Integer 10-20 slider, saved shared limit, ID 1 menu/route/action checks | Restored-data validation, actual API limit |
| State and requests | URL-owned navigation, local UI state, Redux auth/cart/settings, typed hooks, mapped Axios services, connected sign-in thunk | Products service/thunk, user-keyed cart state, safe restoration |
| Validation | Eight auth/access tests, build/lint, Account/menu/guard/dialog browser checks | Persistence tests and final browser acceptance |

### Deliberate UI changes and requirement gaps

- Category is displayed above the product title as requested.
- The anonymous login caption below Add to cart was removed by request.
  A login-required dialog now explains the restriction after clicking the button.
- Step 6A replaces the assumed logged-in preview with real session checks:
  guests see Products/Login and the login-required dialog on Add to cart.
  Cart is hidden/protected for guests; Admin is restricted to ID 1.
  Signed-in users still share the preview array until 6B/6C adds cart ownership.
- Current root persistence saves one shared cart and auth, including temporary
  status/error/request IDs. This is unfinished persistence, not the intended
  user-owned cart model or validated session restoration. Do not assign the
  preview cart to the next signed-in user. Form fields are not persisted.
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
  The current minimal persistence config has no restoration transform, custom
  error handlers, or settings alerts. Restored values are not currently validated;
  the default of 20 applies when no setting was saved, not to all invalid data.
  Cart snapshots are unaffected by changes to the catalogue limit.
- Cards display rounded stars, the original numeric rate, and review count in
  parentheses. Star rounding does not change the displayed numeric rate.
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
  session redirects to Products. Opening Login clears the previous request
  error without cancelling an active attempt. Direct TextField registration and the existing
  password adornment are preserved. Passwords are never persisted.
- Hero/intro copy, decorative placeholders, and the skip link were removed.
  Accessibility review remains a future acceptance task.

## Confirmed decisions (implementation status noted above)

1. **Fixed admin:** user ID 1 is the demo admin. Other users log in as themselves.
   This replaces random selection and removes the need to fetch all users or
   persist an admin choice. Client-side roles are not backend authorization.
2. **Session restoration:** keep users logged in after refresh. Persist the token
   and minimum non-sensitive identity metadata needed for per-user carts; derive
   admin status from whether the resolved user ID is 1. Never persist passwords.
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
  restoration remains pending.
- Handle failed user lookups when restoring sessions. Token identity parsing
  and matching are implemented; expiration handling is intentionally omitted.
- Guest Add to cart dialog is restored in 6A. Keep the removed inline caption absent.
- Add restored-limit validation and review persistence failure handling before
  treating malformed or unavailable storage as covered.

## Out of scope initially

Real payments/orders, registration, product CRUD, a custom backend, search,
filters, backend cart requests, and cross-device cart saving.
User-keyed browser-local saving is planned. Removal and plus/minus quantity
editing are now explicitly requested cart features.

## Next milestone

Review the remaining [Step 6B/6C plan](PHASE_5_1_STEP_6_PLAN.md) for local cart ownership.
Implement only the next agreed step. The [roadmap](IMPLEMENTATION_PHASES.md)
keeps the later work.
