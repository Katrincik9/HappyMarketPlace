# Architecture and decisions

## Current Steps 1-6

[5.1.1 Steps 1-5](PHASE_5_1_FEATURE_PLAN.md) are active:

- [apiTypes.ts](../src/types/apiTypes.ts): the API fields we expect.
- [authTypes.ts](../src/types/authTypes.ts): credentials, a user, and a session.
- [session.ts](../src/services/session.ts): read/check token identity and match a user.
- [validation.ts](../src/services/validation.ts): small checks used by the identity helpers.
- [apiClient.ts](../src/services/api/apiClient.ts): shared Axios address and timeout.
- [authApi.ts](../src/services/api/authApi.ts): login/single-user requests and mandatory mapping.
- [productsApi.ts](../src/services/api/productsApi.ts): implemented 5.1.2 Steps 1-2;
  checked product-list requests and mandatory mapping, now called by the
  Step 5 thunk, dispatched by ProductsPage since Step 6.
- [productsSlice.ts](../src/store/productsSlice.ts): implemented 5.1.2 Step 5;
  registered products state, abortable thunk, safe errors, request-ID guards, and
  selectors. ProductsPage owns request dispatch and cleanup.
- [authSlice.ts](../src/store/authSlice.ts): auth state, login/logout actions,
  sign-in thunk, safe errors, request-ID checks, and `selectIsAdmin`.

The Account form dispatches the sign-in thunk and reads loading/errors/session.
The existing store uses redux-persist's built-in browser adapter. Its current
configuration whitelists auth/cart/settings. Current-format transforms save only
session, user cart snapshots, and numeric limit. Saved auth is an unverified
candidate until `restoreSession` resolves the mapped user. Temporary auth fields
are not saved. Only the current user-keyed cart format is supported; no legacy migration.
No store factory was added.

`selectIsAdmin` derives the role from `session.user.id === 1`; it does not store
a separate flag. [Step 6A](PHASE_5_1_FEATURE_PLAN.md#delivered-step-6a) connects
role-aware menus, identity, Logout, routes/actions, and the guest dialog.
Step 6B implements user-keyed carts and the owner checks described in 6C.
The backend-cart proposal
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
  assets/                         logo
  components/                     reusable UI components only
    header/                       Header, DesktopNavigation, MobileNavigation
    productCard/                  shared catalogue/cart ProductCard and container-query CSS
  pages/                          ProductsPage, CartPage, LoginPage, AdminPage, and page styles
  constants/                      navigationItems and product-limit constants
  hooks/                          typed Redux hooks and shared menu behavior
  types/                          navigation types; Product and CartItem in productTypes
  store/                          Redux store, products/auth/cart/settings slices, redux-persist config
  services/                       currency, token identity, and validation helpers
    api/                          shared Axios client; products/login/single-user requests and mapping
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
- ProductsPage selects products request state and the numeric `state.settings`.
  One effect dispatches `loadProducts(limit)` on mount, limit change, or Retry;
  cleanup aborts that request. Only the current limit's result renders.
  Loading shows Skeletons, failure shows local Alert/Retry, successful `[]`
  shows the empty message, and success maps API Products to ProductCard.
  Idle or mismatched-limit state shows the page shell, not stale cards.
  The mock catalogue and unused sample illustrations are removed.
  Step 7 verifies cleanup/Retry and development StrictMode replay: aborting an
  old attempt does not block or overwrite its replacement. No loading-only
  duplicate-request guard, controller state, or extra request layer was added.
- Admin commits settings only; no products request runs while Products is
  unmounted. Returning to Products requests the latest committed limit.
- AdminPage owns the slider draft. Slider `onChange` updates only the local
  preview; `onChangeCommitted` dispatches integer changes on release or committed
  keyboard input, rather than persisting every drag update.
  redux-persist wraps the combined root reducer with an auth/cart/settings whitelist;
  reducers never access storage. PersistGate waits for saved data before the
  first app render, not for the user lookup. Settings runtime state is a number;
  storage keeps a number. The transform replaces invalid saved limits with 20
  before pages render. Redux Persist saves the corrected number without a UI
  warning or reset button. Invalid-data diagnostics stay in the console.
  The root whitelist prevents future slices from being saved automatically.
  `onBeforeLift` dispatches `restoreSession` without awaiting its network request;
  public Products renders without verification alerts, while Cart/Admin wait on
  the requested URL during checking. Failed checks redirect protected URLs to Account.
  Auth's separate `restoration` state keeps candidate/status/error/request ID
  out of the active session and out of storage. Retry retains the candidate;
  Account's Sign in abandons it. Late outcomes cannot undo Logout/new login.
  Cart transforms quarantine invalid owner arrays without deleting them.
  Cart data stays in `cart.byUserId`; runtime validation metadata is grouped
  under `cart.recovery`. Cart actions update the data, while persistence manages
  recovery metadata. The saved format is unchanged and excludes that wrapper.
  There is no custom storage-error middleware or `writeFailHandler`.
  Redux Toolkit's default middleware remains enabled without persistence-action
  exclusions; lifecycle serializability warnings still need review.
  There is no global saved-data notice. Account owns restoration failure/recovery
  and normal loading UI; Cart owns the current user's unavailable-cart error.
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
  interrupting an active login. Login remains reachable while restoration is
  unresolved. Pending/checking shows a normal CircularProgress, not an Alert.
  Failed restoration shows its error, Retry when a candidate remains, and
  Sign in to abandon restoration and reveal the normal form.
- Both pages render ProductCard with a typed `variant` prop. The `catalogue`
  variant receives a Product, shows rating/description, and dispatches `addItem`.
  The `cart` variant receives a CartItem snapshot and dispatches quantity/removal
  actions. Image, category, title, and unit-price markup are shared; cart items
  do   not need catalogue-only fields. CartPage selects items and the derived total.
  Step 8 verifies this path using clean API-only carts. Adding a product again
  after a changed API response increases quantity without rewriting the original
  snapshot. API IDs and per-user keys are unchanged; there is no migration,
  cleanup, product-source identifier, or new cart service/thunk.
  Step 9 verifies that lower catalogue limits and failed product requests leave
  cart snapshots/quantities/totals unchanged across logout, account switching,
  refresh, and an isolated browser process restart. Invalid saved owners or
  collections stay retained with errors only on Cart; valid owners still work.
  This adds verification, not new state or persistence boundaries. Storage
  exceptions remain the separate pending 5.1.1 Step 8.
  An unavailable current cart shows an error there, without rendering empty-cart
  text, totals, or Buy. No saved cart data is deleted or changed.
- ProductCard renders a single article root without a wrapper. The cart list
  establishes the named inline-size container for its cards. Cart cards stack
  image and details in narrow containers and place them side by side in wider
  containers, independent of viewport width. The cart remains one item per list
  row, and catalogue cards remain vertical.
  Catalogue images have a bounded area with `object-fit: contain`. ProductCard
  tracks a failed image URL only in local component state and shows an Image
  unavailable placeholder in the same area for either variant. It does not
  rewrite the Product/CartItem URL or disable cart actions. Image alternative
  text uses the product title. Details can shrink and wrap long real content.
  Step 10 browser checks cover both image HTTP/decode failures, rating rounding,
  responsive layouts, and mobile-drawer cleanup; no new state/service boundary
  was introduced.
- Guest Add to cart opens the Cancel/Log in dialog without mutating state.
  Signed-in actions include the current session's user ID in their payload.
  `addItem` takes `{ userId, product }`; quantity/removal actions take
  `{ userId, productId }`.
- `accessMiddleware` rejects all four cart mutations for guests and rejects
  `setProductLimit` unless `selectIsAdmin` is true, before reducers run.
  Cart mutations must target the signed-in user's ID, including for admins.
  Redux Toolkit's `isAnyOf` groups the four cart action checks.
  Unauthorized direct dispatches throw explicit errors; UI paths instead use
  guards/dialogs. Middleware does not perform storage or HTTP work.
- `main.tsx` provides the Redux store. Cart stores only display snapshots,
  including Product's `price` in dollars, and quantities. It survives page
  changes and is saved under `cart.byUserId`. `selectCartItems` reads only the
  current session's entry, returning an empty array for guests/new users.
  `selectCartTotal` derives that user's total. No active-cart copy is stored.
  The shared `calculateTotal` helper sums integer
  cents internally and returns dollars for both line subtotals and the cart
  total. Individual prices are formatted directly with `usdFormatter`.

Login/single-user services, Redux auth, and the Account form are connected.
Route/action access checks and user-keyed local carts are implemented.
Logout hides the active cart without deleting any user's items.
Saved shapes and identity are checked before protected access. Invalid owner
carts remain saved but unavailable, with an error only on Cart; invalid saved
limits automatically reset to 20 without a UI warning.
Browser restart checks pass. Read/write/JSON failures remain Step 8;
keyboard/focus work was deferred by the user.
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
| Products/request status | Redux; page effect owns requests | Mapped items, safe errors, limit/request identity, guarded asynchronous lifecycle; not persisted |
| Auth/token | Redux; only session saved | Runtime restoration candidate and request guards; API check before access |
| Demo role | Derived auth selector | ID 1 menu, route, and setting-action checks |
| Cart | Redux `byUserId`, saved locally | Current session selects the owner; total derived in cents |
| Committed product limit | Redux settings slice | Only numeric limit saved; automatic invalid-data reset to 20, no UI warning state |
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

- `products` (implemented): items, status/error, request ID, and requested limit.
  `loadProducts` uses createAsyncThunk and the service's AbortSignal. Pending
  clears old data; only the latest request can finish the state transition.
  Abort returns to idle without a failure message. This slice is not persisted.
- `auth`: session token/user, status/error/request ID; derive rather than store role.
- `cart` (implemented): `byUserId` maps user IDs to CartItem arrays. Entries are
  created on first addition. No cart ID or network request state is needed.
- `settings`: committed integer product limit.

Store enough cart display data to survive catalogue limit changes. Do not remove
cart entries merely because the latest products response no longer includes them.
Derive totals from item quantities, using integer minor currency units for money
calculations; do not maintain a separately mutable total.
Persist carts by stable user ID. On logout, clear the active in-memory view and
block access/additions, but preserve saved carts; account switching restores only
the new user's cart. Wait for session restoration before selecting a saved cart.
User-keyed selection/mutations and Step 7A field selection/validation are implemented.
7B/7C verifies identity and shows checking/failure states.
The candidate is preserved while pending, but never exposed as an active user.
Only the current user-keyed cart format is supported. There is no old-format
migration. Current-format validation lives in `store/persistence.ts`.

The cart plan keys items directly by the current session's user ID. Selectors
expose only that user's items; guarded mutations update only that entry.
No cart endpoints, backend cart selection, ApiCart mapping, or cart-specific
product lookups are needed. A saved CartItem already contains its display data.
See the [implemented Step 6](PHASE_5_1_FEATURE_PLAN.md#step-6---navigation-guards-and-one-local-cart-per-user)
for ownership checks and the [Step 7 notes](PHASE_5_1_STEP_7_PLAN.md)
for implemented safe persistence.

Products use API-to-app mapping. Add to cart copies a compact snapshot from the
mapped Product. Before the live switch, the user confirmed that no saved sample
carts need preserving; no cleanup, migration, or source-distinct IDs were added.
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

Product is the application model; the separate ApiProduct describes the backend.
The implemented products service checks unknown data and explicitly copies only
Product fields, including a fresh rating object. It rejects invalid records,
duplicate IDs, and lists longer than the requested 10-20 limit with ResponseError.
Empty and shorter valid lists succeed. Prices and ratings remain unformatted.
`getProducts(limit, signal?)` uses the shared Axios client and forwards an optional
built-in AbortSignal; errors and cancellation propagate to its caller. No
controller is created by the service. Step 5's Redux products thunk supplies
its signal and maps failures to safe state messages. Step 6 connects the page
effect, prepared request UI, and Retry without changing auth contracts/mapping.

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
  saves filtered session, user-keyed snapshots, and numeric setting.
  Transforms validate current data; the startup thunk verifies the user.
  The old `happy-marketplace.product-limit` key is
  ignored, not migrated; the new format starts at 20 as agreed.
  Isolated browser restart checks pass; storage-failure handling remains pending.
- Restore login on refresh and resolve the user's cart/role before exposing
  protected UI. Validate stored session data and fetch the matching user before
  exposing it. Expiration handling is intentionally omitted for this demo.
- User ID 1 is the admin. No random selection, users-list request, or saved
  admin choice is needed.
- Logout removes the active session, hides Cart, blocks cart routes/actions,
  and clears the active cart view. Preserve stored per-user carts.
- The reducer accepts only integer committed limits from 10 to 20 and rejects
  invalid updates with a RangeError. Missing saved settings use the initial 20.
  The settings transform validates rehydration separately. Invalid saved values
  automatically become 20, including for guests. There is no warning flag or
  reset action; recovery does not show a UI message.
  Storage exceptions remain pending Step 8.
- Admin is visible/accessible only to ID 1; settings actions also check that role.
- Route guards and guarded actions must accompany hidden/disabled UI controls.
  Client-side roles are demo restrictions, not a secure backend boundary.
- A failed request must produce a visible error/retry path, not an empty
  success-shaped result. Treat intentionally aborted/stale work distinctly.
- Never store passwords or use arbitrary user tokens as evidence of real security.

## 8. Verification boundaries

`npm test` runs sixteen native Node auth/access/cart/persistence tests; no extra framework is installed.
They cover success, safe failures, retry, mapped identity, credential exclusion,
duplicate requests, logout/newer-request ordering, and unauthorized direct
cart/settings actions. 6A browser checks also cover menus, route guards, guest
dialog/focus, Logout, and drawer breakpoint cleanup. Verify limits, restoration,
malformed storage, invalid updates, and storage failures when changing settings.
Step 7A browser checks cover delayed startup, Retry, hidden unchecked identity,
retained invalid carts, automatic setting reset, Logout, and fresh login.
Combined desktop/mobile and isolated browser process restart checks also pass.
Keyboard/focus work is deferred; browser storage/JSON failures remain Step 8.

Test reducers/selectors and async outcomes, not MUI or React internals.
Cover rounding thresholds, quantities/money, auth transitions, slider limits,
and stale results. Browser checks must cover breakpoint boundaries, long product
content, menu selection, resize while open, and scroll-lock cleanup.
No broader automated behavior test framework exists yet; see Phase 7 and incremental checks
in the [roadmap](IMPLEMENTATION_PHASES.md).
