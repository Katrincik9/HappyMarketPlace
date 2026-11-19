# Architecture and decisions

## Current Steps 1-5 and 6A

[5.1.1 Steps 1-5](PHASE_5_1_FEATURE_PLAN.md) are active:

- [apiTypes.ts](../src/types/apiTypes.ts): the API fields we expect.
- [authTypes.ts](../src/types/authTypes.ts): credentials, a user, and a session.
- [session.ts](../src/services/session.ts): read/check token identity and match a user.
- [validation.ts](../src/services/validation.ts): small checks used by the identity helpers.
- [apiClient.ts](../src/services/api/apiClient.ts): shared Axios address and timeout.
- [authApi.ts](../src/services/api/authApi.ts): login/single-user requests and mandatory mapping.
- [authSlice.ts](../src/store/authSlice.ts): auth state, login/logout actions,
  sign-in thunk, safe errors, request-ID checks, and `selectIsAdmin`.

The Account form dispatches the sign-in thunk and reads loading/errors/session.
The existing store uses redux-persist's built-in browser adapter. Its current
unfiltered configuration saves auth, the shared cart, and settings. This is not
validated session restoration or per-user cart persistence. No store factory
was added; Step 5 does not change persistence configuration.

`selectIsAdmin` derives the role from `session.user.id === 1`; it does not store
a separate flag. [Step 6A](PHASE_5_1_STEP_6_PLAN.md#delivered-step-6a) connects
role-aware menus, identity, Logout, routes/actions, and the guest dialog.
User-keyed local carts in 6B/6C are not implemented. The backend-cart proposal
has been replaced: only authentication, user lookup, and products use the API.

Read the [overview](PROJECT_OVERVIEW.md) for scope and the
[roadmap](IMPLEMENTATION_PHASES.md) for implementation status.
This describes both existing code and intended boundaries; planned modules below
must not be treated as already implemented.

## 1. Interpretation of the supplied diagram

The supplied diagram places **App (React + Redux)** and **Services / API Services**
inside the frontend, with a separate backend. It lists Products, Auth, Admin, and
Cart as service areas and shows `AppUser` and `ApiUser` at the mapping boundary.

```text
Frontend
  React pages/components + Redux
        |
        | dispatch thunk
        v
  Thunk coordinates API/supporting services
        |
        v
  API service -> Axios client -> Backend (Fake Store API)
        |
        | response -> mandatory API-to-app mapping -> fulfilled action
        | request/mapping failure -> rejected action
        v
  Reducer -> Redux state -> selector -> React UI

  Supporting storage service <-> local storage
  (called outside reducers, through agreed coordination/persistence code)
```

Services are browser-side modules, not a second backend. The diagram does not
require an HTTP endpoint for every feature. Admin limit changes will call the
products API; do not invent `/admin` requests. The cart currently uses local
Redux behavior. The agreed cart remains local: one cart per user ID, with
localStorage saving through redux-persist. Do not add a cart API service or
separate cart IDs. The [API reference](fake-store-api.md) describes available
endpoints, not a requirement to use every resource.

## 2. Current structure

```text
src/
  App.tsx                         shared layout and Routes
  main.tsx                        styling/theme/Redux providers, PersistGate, BrowserRouter
  theme.ts                        MUI design defaults
  assets/                         logo and sample product SVGs
  components/                     reusable UI components only
    header/                       Header, DesktopNavigation, MobileNavigation
    productCard/                  shared catalogue/cart ProductCard and container-query CSS
  pages/                          ProductsPage, CartPage, LoginPage, AdminPage, and page styles
  constants/                      mockProducts and navigationItems
  hooks/                          typed Redux hooks and shared menu behavior
  types/                          navigation types; Product and CartItem in productTypes
  store/                          Redux store, auth/cart/settings slices, redux-persist config
  services/                       currency, token identity, and validation helpers
    api/                          shared Axios client; login/single-user requests and mapping
```

### Current UI communication

- `main.tsx` wraps BrowserRouter/App in Redux Provider and PersistGate, waiting
  for saved settings before rendering.
- `App` defines Routes inside the shared header/main/footer layout. A local
  ProtectedRoute redirects guests from Cart/Admin to `/account` and shows an
  access-denied Alert to signed-in non-admin visitors to Admin.
- Header uses Link; both menus render MUI ListItemButton as NavLink. Menu items
  contain URL paths. Selection is derived with useLocation/matchPath, while
  NavLink supplies `aria-current` for the active page.
- `Header` uses MUI `useMediaQuery` to mount one menu at the desktop breakpoint.
- Both menus call `useNavigation` to read the user/admin status, filter the shared
  links, and get the username and Logout callback. Header handles only layout
  and responsive menu selection; drawer state stays local to MobileNavigation.
  Guests see Products/Login; users see Products/Cart/identity/Logout; ID 1 also
  sees Admin. Desktop identity is an informational outlined person-icon Chip;
  mobile shows wrapping username text. Logout navigates to Products with history
  replacement and dispatches `signOut`, preserving cart/settings.
- Mobile navigation owns `menuOpen`. Desktop switching unmounts the drawer,
  resetting its state. 6A browser checks verified drawer closure, released
  scroll lock/backdrop, and closed state when returning to mobile.
- ProductsPage maps the first `settings` samples (the numeric product limit) to `ProductCard`
  props. There are 20 distinct mock entries reusing four local illustrations.
- AdminPage owns the slider draft. Slider `onChange` updates only the local
  preview; `onChangeCommitted` dispatches integer changes on release or committed
  keyboard input, rather than persisting every drag update.
  redux-persist wraps the combined root reducer without a whitelist;
  reducers never access storage. PersistGate waits for restoration before the
  first app render. Settings state is a number, not an object; its reducer
  validates committed limits and returns the new number.
  The current persistence config contains only the key and storage adapter.
  It saves auth/cart/settings, including temporary auth fields; safe restoration
  and ownership remain pending. There is no restoration transform, custom error middleware,
  or `writeFailHandler`. Restored settings are not validated by the slice reducer.
  Redux Toolkit's default middleware remains enabled without persistence-action
  exclusions; lifecycle serializability warnings still need review.
  No settings notice state or alerts are present.
- LoginPage is labeled Login in guest navigation, still at `/account`.
  React Hook Form's `useForm`
  manages local fields and required-field errors. TextFields keep direct
  `{...register(...)}` props, without `inputRef` or registration in `slotProps`.
  `useWatch` supplies their values from form state so `reset()` also updates
  MUI's empty/filled label state.
  Password visibility remains component state. Submission awaits `signIn`,
  disables both fields/Submit without changing its text, and resets both fields
  afterward. A safe MUI Alert reports request failures. Session-based `Navigate`
  opens `/products` only when signed in, including an already-signed-in visit.
  The page makes no requests itself. Leaving unmounts and resets the form.
  On entry it dispatches `clearLoginError`, removing the previous Redux request
  error and returning failed status to idle without changing a session or
  interrupting an active login.
- Both pages render ProductCard with a typed `variant` prop. The `catalogue`
  variant receives a Product, shows rating/description, and dispatches `addItem`.
  The `cart` variant receives a CartItem snapshot and dispatches quantity/removal
  actions. Image, category, title, and unit-price markup are shared; cart items
  do not need catalogue-only fields. CartPage selects items and the derived total.
- ProductCard renders a single article root without a wrapper. The cart list
  establishes the named inline-size container for its cards. Cart cards stack
  image and details in narrow containers and place them side by side in wider
  containers, independent of viewport width. The cart remains one item per list
  row, and catalogue cards remain vertical.
- Guest Add to cart opens the Cancel/Log in dialog without mutating state.
  Signed-in cart behavior remains the shared preview; ownership is pending 6B/6C.
- `accessMiddleware` rejects all four cart mutations for guests and rejects
  `setProductLimit` unless `selectIsAdmin` is true, before reducers run.
  Redux Toolkit's `isAnyOf` groups the four cart action checks.
  Unauthorized direct dispatches throw explicit errors; UI paths instead use
  guards/dialogs. Middleware does not perform storage or HTTP work.
- `main.tsx` provides the Redux store. Cart stores only display snapshots,
  including Product's `price` in dollars, and quantities. It survives page
  changes and is currently saved as one shared cart. The shared `calculateTotal` helper sums integer
  cents internally and returns dollars for both line subtotals and the cart
  total. Individual prices are formatted directly with `usdFormatter`.

Login/single-user services, Redux auth, and the Account form are connected.
Route/action access checks are implemented. Signed-in users still share one
cart; this is not user-keyed local cart behavior or validated restoration.
Sign-in is a plain thunk so credentials never enter generated action metadata.
Request IDs prevent old results from undoing logout or newer attempts; duplicate
pending submissions are blocked. Only mapped sessions and safe errors enter state.

### URL routes and deployment

| URL | Result |
| --- | --- |
| `/` | Redirect to `/products` with history replacement |
| `/products` | ProductsPage |
| `/cart` | CartPage for signed-in users; guests redirect to `/account` |
| `/admin` | AdminPage for ID 1; guests redirect, other users see access denied |
| `/account` | LoginPage, labeled Login for guests; signed-in users redirect to Products |
| Any unmatched URL | NotFoundPage with a Products link; retain the requested URL |

Use the `react-router` package in declarative BrowserRouter mode. The former
NavigationContext, NavigationProvider, and page-selection hook are removed.
The current `useNavigation` shares menu behavior only; it does not store the
current page or replace React Router.
BrowserRouter uses `useTransitions={false}` to keep navigation synchronous with
Redux logout. Otherwise a protected route could redirect to Account during the
deferred Products navigation. Browser checks cover Logout from Cart/Admin on
desktop/mobile; no timeout or temporary auth flag is used.
Links, logo navigation, and the Account form redirect stay within the same
document, preserving Redux state. Leaving Account unmounts and resets the form.
Clicking a mobile link also closes the drawer.

BrowserRouter requires the production host to return `index.html` for app paths,
including unknown paths, while serving actual assets normally. Vite development
and preview servers provide this SPA fallback; verify the real hosting setup.
Restart a running Vite server after installing the router if it cached the
dependency as missing.

## 3. State ownership decisions

| State | Owner | Reason |
| --- | --- | --- |
| URL/current page | React Router | Supports refresh, links, history, and protected routes |
| Drawer visibility | MobileNavigation local state | Temporary state used by one component |
| Form fields, password visibility | Local component state | UI-only input state; never persist passwords |
| Products/request status | Redux, planned | Shared data and asynchronous lifecycle |
| Auth/token | Redux, currently saved unfiltered | Session and sign-in loading/error/request ID; safe restoration pending |
| Demo role | Derived auth selector | ID 1 menu, route, and setting-action checks |
| Cart | Redux, currently one saved shared array | User/cart ownership pending; total derived in cents |
| Committed product limit | Redux settings slice | Shared persisted setting; limits mocks now, API later |
| Slider draft during dragging | AdminPage local state | Apply/persist only on committed changes |

Do not maintain a second page-selection state alongside the URL, whether in
context or Redux. Router state and business state have separate responsibilities.

## 4. Planned Redux and service responsibilities

Use `configureStore`, typed Redux hooks, and `createSlice`.
Auth uses a plain thunk to keep credentials out of generated action metadata.
The default Redux Toolkit middleware includes thunk. Keep async API calls in
thunks/services rather than components. Do not use RTK Query instead of the
required thunk-based flow.

- **Components:** render data, collect input, dispatch intents, select state.
- **Thunks:** coordinate requests and state, propagate meaningful errors, manage
  stale/cancelled requests where needed.
- **API services:** own endpoint paths, parameters, Axios request/response types.
  Map successful responses to application models before returning them. Propagate
  errors; do not dispatch, navigate, or render notifications.
- **Axios client:** one shared base configuration. Add token/interceptor behavior
  only if an actual endpoint requires it.
- **Reducers:** deterministic state transitions; no HTTP, storage, or randomness.
- **Selectors:** derive authentication checks, cart quantities, and totals.
- **Storage service:** read/write/remove approved persisted fields, validate input,
  and surface persistence failures. Storage is not a second live state store.

Suggested future modules (create only when needed):

```text
src/store/                 store, typed hooks, slices, thunks, selectors
src/services/api/          client, productsApi, authApi
src/services/storage/      session and settings storage helpers
```

These are recommended boundaries, not a requirement to create empty scaffolding.
API/storage implementation and test naming can follow the repository's patterns
as they emerge.

### Planned state shape

- `products`: items, request status/error, request identity if used for stale guards.
- `auth`: session token/user, status/error/request ID; derive rather than store role.
- `cart`: one array of CartItem snapshots/quantities per user ID, replacing the
  shared array. No separate cart ID or network request state is needed.
- `settings`: committed integer product limit.

Store enough cart display data to survive catalogue limit changes. Do not remove
cart entries merely because the latest products response no longer includes them.
Derive totals from item quantities, using integer minor currency units for money
calculations; do not maintain a separately mutable total.
Persist carts by stable user ID. On logout, clear the active in-memory view and
block access/additions, but preserve saved carts; account switching restores only
the new user's cart. Wait for session restoration before selecting a saved cart.
This is future behavior. Current unfiltered root saving is not sufficient:
it saves an ownerless shared cart and transient auth state, and opts future root
slices into persistence. Step 7 must deliberately save only approved fields.

The cart plan keys items directly by the current session's user ID. Selectors
expose only that user's items; guarded mutations update only that entry.
No cart endpoints, backend cart selection, ApiCart mapping, or cart-specific
product lookups are needed. A saved CartItem already contains its display data.
See the [Step 6 plan](PHASE_5_1_STEP_6_PLAN.md) for ownership checks and the
separate persistence step.

Products will use API-to-app mapping in 5.1.2. Add to cart then copies a compact
snapshot from the mapped Product. Agree on handling old sample snapshots before
switching catalogue sources; overlapping sample/API IDs do not prove identity.
Shared settings apply across accounts in this browser, not globally across devices.

## 5. API models versus application models

`ApiUser` describes the backend payload; `AppUser` describes frontend needs.
API-to-app mapping is mandatory at the service boundary, even when field names,
nesting, and semantics currently match. Keep API response contracts separate
from application models and use explicit mapping functions. Only mapped
application data may reach Redux and the UI; do not expose password fields in
application session state.

Fake Store API login returns a token, not a full user record or admin role.
Use a login-response type; do not assume the diagram's `ApiUser` comes from login.
After login, `resolveSession(token)` reads the token's ID and requests
`GET /users/{id}`. The API service maps that user, then the session helper checks
both ID and username against the token before returning a session. No local or
downloaded users list is needed. The public user endpoint does not validate the
token's signature.

The confirmed admin policy is fixed user ID 1, replacing random selection. The
role is derived from the resolved user ID; no selected admin ID is persisted.
The demo role is frontend-assigned and cannot provide real authorization.

The existing Product type is the application model. When product API integration
is implemented, define an API response contract and explicitly map it to Product,
including `rating.rate` and `rating.count`, even if the shapes match. Validate
important response assumptions and keep mapping errors explicit. Product contracts
and mapping remain planned; auth contracts and mapping are implemented.

## 6. Styling and responsive decisions

- MUI components provide common interaction/styling primitives; native HTML is
  appropriate for simple semantic structures. Avoid unnecessary wrappers.
- The theme defines shared palette, typography, and shape defaults.
  Component CSS handles layout and specific overrides. Read `src/theme.ts` for
  current values rather than treating copied design tokens as requirements.
- `StyledEngineProvider enableCssLayer` plus layer order `mui, app` makes normal
  app-layer declarations outrank normal MUI-layer declarations. Unlayered normal
  styles outrank both; avoid accidental unlayered overrides and routine `!important`.
- `CssBaseline` supplies theme-aware global defaults; avoid duplicating its reset.
- Reserve `src/components` for reusable UI components; route-level pages and
  their styles live in `src/pages`.
- Keep Header, MobileNavigation, DesktopNavigation, and ProductCard CSS next to
  their components. Shared page heading styles are in `pages/Pages.css`.
- Header/main/footer use aligned `maxWidth="lg"` containers
  with explicit CSS padding rather than MUI gutters.

### Responsive guidance for future changes

Responsive design is already implemented in general terms; future work should
extend it, not rebuild the shell by default.

- Use the mobile layout as the base, with a compact brand and drawer navigation.
- The current tablet breakpoint is 600px: increase logo size and breathing room.
- The current desktop breakpoint is 900px: replace the drawer trigger with inline
  navigation. Keep the media query selecting the menu consistent with the layout.
- These breakpoints are implementation choices, not immutable design requirements.
  Discuss changes first and test just below, at, and above any revised threshold.
- Keep header, content, and footer horizontally aligned on all screen sizes.
- Let the product grid fit columns to available space. The intended progression
  is roughly 1-2 cards on mobile, 2-3 on tablet, and 3-5 on larger screens.
  Preserve readable cards rather than forcing counts on insufficient space.
- The grid currently uses `auto-fill`, preserving empty slots when products are few.
- Verify menu resize cleanup, long content, and horizontal overflow after changes.
  Dimensions, gaps, and exact sizing belong in source CSS, not a fixed-value
  documentation snapshot.

## 7. Persistence, authorization, and errors

- Required persistence: login token with minimum user identity metadata, separate
  local carts keyed by user ID and the shared product limit. Login should survive browser
  restart until Logout. Current redux-persist under `persist:happy-marketplace`
  saves whole auth/cart/settings slices without filtering or ownership.
  This does not complete safe restoration or per-user saving.
  The old `happy-marketplace.product-limit` key is
  ignored, not migrated; the new format starts at 20 as agreed.
  Validated session/user-cart restoration remains future work.
- Restore login on refresh and resolve the user's cart/role before exposing
  protected UI. Validate stored session data and fetch the matching user before
  exposing it. Expiration handling is intentionally omitted for this demo.
- User ID 1 is the admin. No random selection, users-list request, or saved
  admin choice is needed.
- Logout removes the active session, hides Cart, blocks cart routes/actions,
  and clears the active cart view. Preserve stored per-user carts.
- The reducer accepts only integer committed limits from 10 to 20 and rejects
  invalid updates with a RangeError. Missing saved settings use the initial 20.
  Validation on restoration and explicit persistence-failure handling remain
  pending; do not assume reducer validation also checks rehydrated state.
- Admin is visible/accessible only to ID 1; settings actions also check that role.
- Route guards and guarded actions must accompany hidden/disabled UI controls.
  Client-side roles are demo restrictions, not a secure backend boundary.
- A failed request must produce a visible error/retry path, not an empty
  success-shaped result. Treat intentionally aborted/stale work distinctly.
- Never store passwords or use arbitrary user tokens as evidence of real security.

## 8. Verification boundaries

`npm test` runs eight native Node auth/access tests; no extra framework is installed.
They cover success, safe failures, retry, mapped identity, credential exclusion,
duplicate requests, logout/newer-request ordering, and unauthorized direct
cart/settings actions. 6A browser checks also cover menus, route guards, guest
dialog/focus, Logout, and drawer breakpoint cleanup. Verify limits, restoration,
malformed storage, invalid updates, and storage failures when changing settings.
Normal persistence has been browser-checked; the removed restoration/error
safeguards must not be counted as current functionality.

Test reducers/selectors and async outcomes, not MUI or React internals.
Cover rounding thresholds, quantities/money, auth transitions, slider limits,
and stale results. Browser checks must cover breakpoint boundaries, long product
content, menu selection, resize while open, and scroll-lock cleanup.
No broader automated behavior test framework exists yet; see Phase 7 and incremental checks
in the [roadmap](IMPLEMENTATION_PHASES.md).
