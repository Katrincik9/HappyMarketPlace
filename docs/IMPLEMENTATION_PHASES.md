**Current step:** Steps 1-7 are implemented for the agreed scope. Step 7 includes
verified browser restart; keyboard/focus work is explicitly deferred.
Discuss Step 8 before further implementation; see the
[implemented steps](PHASE_5_1_FEATURE_PLAN.md) and
[Step 7 notes](PHASE_5_1_STEP_7_PLAN.md).

# Implementation phases and progress

Use with the [overview](PROJECT_OVERVIEW.md) and
[architecture](ARCHITECTURE.md). Before each implementation step, discuss the
proposed approach and wait for user approval. Work one agreed step at a time.

## Tracking rules

- `[x]` means implemented in current code, or a decision explicitly made.
- `[ ]` means not implemented, not decided, or not yet verified, as stated.
- Implementation and browser/test acceptance are separate tasks.
- A temporary user-requested omission is not a completed original requirement.
- Update this checklist with each relevant change. Do not mark an entire phase
  complete just because its happy-path component renders.

## Status and next action

| Phase | Current status | Prerequisite |
| --- | --- | --- |
| 1. Foundation/shell | Implemented; final browser acceptance pending | None |
| 2. Products UI | In progress | Foundation |
| 3. Remaining interfaces | Account/cart/Admin routes; role-aware menus, guards, identity, Logout, guest dialog | Shared shell and UI conventions |
| 4. Redux/local behavior | Cart store, actions, selectors, and hooks implemented early | Product/cart/settings UI contracts |
| 5. API/auth | Steps 1-7 and active-cart storage follow-up; keyboard/focus and final acceptance pending | Redux and agreed session/role policies |
| 6. Admin integration | Local limit persistence implemented; API/auth integration pending | Admin UI, products service/hook, settings/auth |
| 7. Verification/polish | Incremental checks only; final pass pending | Relevant features implemented |

**Current agreed step:** Step 6A menus, identity, Logout, route/action checks,
and guest dialog are implemented and browser-checked.
User-keyed local carts and mutation owner checks are implemented and
desktop/mobile checked. Saved-data filtering/validation and restored-user
verification are implemented, including browser restart checks. Keyboard/focus
work is deferred; broader storage review remains Step 8.
The revised scope uses no cart API requests or separate cart IDs.
Catalogue loading/error/empty states remain pending. Confirm subsequent steps
before implementation.

## Phase 1 - Visual foundation and app shell

### Implementation

- [x] Install MUI, Emotion, and MUI icons.
- [x] Enable MUI's CSS layer and establish `mui, app` ordering.
- [x] Configure primary/secondary palette, font defaults, and CssBaseline.
- [x] Define mobile spacing and shared main/footer/header containers.
- [x] Build Header, local SVG logo, navigation, and main content container.
- [x] Split mobile/desktop menus and their stylesheets.
- [x] Share navigation without prop drilling (now handled by React Router).
- [x] Keep static navigation items separate from shared types.
- [x] Add tablet sizing and desktop navigation.
- [x] Enlarge the logo on wider screens.
- [x] Run build and lint during implementation.

### Acceptance

- [ ] Finish browser checks at 300, 390, 599, 600, 899, 900, and wide desktop.
- [ ] Verify container alignment and no horizontal overflow.
- [x] Open the drawer, resize to desktop and back, and confirm closed state,
  removed backdrop, released scroll lock, and usable navigation.
- [ ] Confirm plain app-layer CSS overrides MUI without specificity workarounds.

**Done when:** responsive shell and CSS override behavior are visually verified.
Do not add product or authentication behavior to finish this phase.

## Phase 2 - Products UI

### 2.1 Card and preview data

- [x] Define Product and ProductCardProps in the shared types folder.
- [x] Build a reusable prop-driven ProductCard using MUI.
- [x] Create 20 distinct local mock products reusing four local SVG illustrations.
- [x] Render cards inside ProductsPage's products grid.
- [x] Show image, title, description, and formatted preview USD price.
- [x] Show rounded whole stars using `Math.round`.
- [x] Show review count in parentheses.
- [x] Show the original numeric rating alongside stars; count does not replace rate.
- [x] Keep Add to cart enabled and open a login-required dialog for guests.
- [x] Display category above the title as requested.
- [x] Remove the login caption as explicitly requested.
- [x] Use a dialog with Cancel and Log in instead of restoring the inline caption.
- [x] Close the dialog on cancellation/dismissal; Log in opens the existing Login page.

### 2.2 Layout and content extremes

- [x] Use a fluid grid that fits cards to available space.
- [ ] Browser-check 1-2 mobile, 2-3 tablet, and 3-5 desktop column capacity.
- [ ] Check long titles/descriptions, small/large prices, and tall/wide images.
- [ ] Check bottom alignment of prices/buttons without clipped text.
- [ ] Check numeric rate and stars fit narrow cards and round 3.4/3.5 correctly.
- [ ] Review image alternative text and decide visible handling for missing images.

### 2.3 Catalogue states, without network requests yet

- [x] Create a loading skeleton matching the card layout.
- [x] Create an error state with an explicit Retry callback.
- [x] Create an intentional empty-catalogue state distinct from request failure.
- [x] Agree to Skeletons only during initial/replacement requests, local
  Alert/Retry, and "No products are available right now." for successful `[]`.
- [x] Prepare page-local presentation without temporary development state or
  preview controls.
- [x] Check isolated loading/error/empty presentation at 300/390/768/1280px,
  including 10/20 Skeleton counts, no overflow, one loading status, and Retry callback.
- [ ] Connect to Redux and verify real request states in 5.1.2 Step 6.
- [ ] Add focused tests for any nontrivial behavior introduced; choose minimal
  test tooling when needed rather than adding a broad suite preemptively.

**Done when:** cards and catalogue presentation are prepared without simulated
application state. Request-driven browser acceptance follows in 5.1.2 Step 6;
keep that verification pending until connected.

## Phase 3 - Remaining page interfaces

### 3.1 Login

- [x] Create a separate LoginPage with heading.
- [x] Add labeled username/password fields and a submit control.
- [x] Label the guest login destination Login in desktop/mobile navigation (6A);
  keep the `/account` URL and existing form heading.
- [x] Show required-field validation without sending requests.
- [x] Manage local fields and validation through React Hook Form's `useForm`.
- [x] Mask passwords by default and provide an accessible visibility toggle.
- [x] Discard local form fields/validation on leaving; clear the previous Redux
  request error on entry. Verify return through Login and browser Back.
- [x] Replace the earlier preview redirect with real login in 5.1.1 Step 5.
- [x] Clear fields and show an error Alert for incorrect credentials.
- [x] Bind TextField values with `useWatch`; browser-check empty values and
  lowered labels after failure, then typing and successful retry.
- [x] Disable username/password/Submit while pending; keep the Submit text unchanged.
- [x] Reverify missing-field validation, whitespace-only username rejection,
  password toggle, Enter submission, and page reset after the `useForm` refactor.
- [x] Reject whitespace-only passwords before requesting login; browser-check
  empty/space-only rejection and preservation of spaces in nonblank passwords.
- [x] Verify form controls fit without page horizontal overflow at 300, 390,
  768, and 1280px; final visual/accessibility review remains in Phase 7.

### 3.2 Cart

- [x] Create a separate CartPage with heading.
- [x] Build compact rows with image/category/title, unit price, quantity, and subtotal.
- [x] Share ProductCard between catalogue and cart with typed variant-specific
  props; replace the separate CartItemCard implementation.
- [x] Show cart total and an empty-cart state.
- [x] Omit rating, description, and Add to cart from cart rows.
- [x] Add plus/minus controls and a delete icon; minus at one removes the item.
- [x] Keep one product per row in a vertical list.
- [x] Use container queries for stacked cart-card content below 500px and
  side-by-side content at 500px and above; keep catalogue cards vertical.
- [x] Keep Buy enabled with no action as requested; explain checkout is not implemented.
- [x] Verify responsive rows at 300/390/768/1280px and browser DOM-event flows
  for additions, quantities, totals, deletion, enabled inert Buy, and empty state.
  Normal pointer/resize checks remain pending: the embedded browser was hidden
  and required dispatched click events and reloads at each viewport.
- [x] Use the existing cart list as the query container, without card wrappers.
- [x] Verify the exact 499/500/501px cart-list container threshold and a
  narrow container in a wide viewport; repeat DOM-event cart interactions and
  overflow/control-fit checks at 300/390/768/1280px after the refactor.

### 3.3 Admin

- [x] Create AdminPage and add Admin to desktop/mobile navigation.
- [x] Add MUI Slider: minimum 10, maximum 20, step 1, visible selected value.
- [x] Explain that the value controls the product count, not pagination.
- [x] Keep draft values local and apply committed values to the mock catalogue.
- [x] Bring forward local persistence as requested; default to 20.
- [x] Replace the temporary public Admin preview with ID 1 menu/route/action
  checks in 6A.
- [x] Browser-verify exact 10/15/20 counts, refresh restoration, and cart retention
  when hiding product 20.
- [x] Keep settings as a numeric product limit, with no notice state or alerts.
- [x] Use minimal redux-persist configuration; omit custom transforms and error handlers.
- [x] Verify Admin menus and slider layout at 300/390/768/1280px.
- [x] Verify draft-versus-commit persistence and Home/End/arrow keyboard behavior
  with dispatched pointer/key events. Normal pointer testing remains pending
  because the shared embedded browser was hidden.

### 3.4 Navigation previews and routing

- [x] Approve URL routing in Phase 3, replacing page-selection context.
- [x] Use React Router BrowserRouter for `/products`, `/cart`, `/admin`, `/account`.
- [x] Redirect `/` to `/products` with history replacement.
- [x] Show Page not found for unmatched URLs, with a Products link.
- [x] Remove page-selection context/provider/hook; derive selection from the URL.
- [x] Use router links for menus and brand, closing the mobile drawer on selection.
- [x] Redirect Account to `/products` only when a session exists (Step 5).
- [x] Connect anonymous, authenticated-user, and admin navigation in 6A.
- [x] Share menu links, identity, and Logout through `useNavigation`; keep Header
  focused on layout and mobile drawer state local. Browser-check desktop/mobile
  role menus, Logout from Cart/Admin, and drawer cleanup after resizing.
- [x] Show informational identity and Logout as an action, not a page.
- [x] Derive menu/route access from the session; client checks are demo restrictions.
- [x] Verify refresh, direct links, Back/Forward, active styling, not-found recovery,
  cart preservation, and Account reset in the production preview via browser DOM events.
- [x] Verify mobile router links close the drawer and preserve the document.
- [x] Document the production-host SPA fallback requirement.
- [ ] Verify normal pointer interactions and the actual production host's fallback.

**Done when:** every required screen/state is reviewable without backend access.

## Phase 4 - Redux and local behavior

### 4.1 Foundation

- [x] Configure Redux Toolkit store, React Redux Provider, and typed hooks.
- [ ] Define products, cart, auth-preview/session, and settings contracts as needed.
- [ ] Add slices/selectors without API or local-storage side effects in reducers.
- [ ] Keep input state, drawer state, and slider draft state local.
- [x] Keep router/navigation state separate from business-state Redux.

### 4.2 Mock catalogue and cart behavior

- [ ] Supply catalogue data through Redux while retaining the same ProductCard API.
- [ ] Add a typed Add to cart intent; check authenticated/demo-preview eligibility.
- [x] Increment quantity on repeated additions using product identity.
- [x] Store cart display snapshots independent of currently visible products.
- [x] Reuse Product's `price` in cart snapshots instead of a separate
  `unitPriceCents` field. Share `calculateTotal` for subtotals and the cart total;
  sum cents internally, return dollars, and use `usdFormatter` directly for display.
- [x] Derive line totals and total; calculate money in integer cents.
- [x] Connect CartPage and empty state to selectors.
- [x] Add focused Node reducer tests for repeated adds, quantity controls,
  minus-at-one removal, deletion, and exact totals.
- [x] Confirm per-user persisted carts; logout hides/blocks Cart without deleting it.
- [x] Save user-keyed carts through existing redux-persist; select only the active
  user's items. Browser-check refresh and account switching.
- [x] Hide Cart from guest navigation; guard direct access and all cart mutations (6A).
- [x] Test guest rejection/dialog, cross-user mutation rejection, independent
  snapshots/quantities/totals, and logout/account switching.

### 4.3 Settings

- [x] Choose/document an initial limit: 20.
- [x] Store only committed limit values in Redux.
- [x] Reject invalid/out-of-range/noninteger updates using explicit error behavior.
- [x] Keep slider dragging local; no API integration until later phases.
- [x] Replace manual product-limit storage/listener with redux-persist and PersistGate.
- [x] Whitelist auth/cart/settings and save only the token, snapshots, numeric limit.
  Temporary auth/form fields stay runtime-only (7A).
- [x] Replace the shared preview cart with user-keyed snapshots. Persist only
  the current cart format directly; no old-format transform or migration.
- [x] Start the new persistence format at 20 without migrating the old key.
- [x] Validate restored limits; automatically reset invalid saved values to 20 without a UI warning.
- [ ] Define persistence failure handling without restoring the removed notice UI.
- [ ] Review redux-persist lifecycle serializability warnings; default middleware
  currently has no persistence-action exclusions.

**Done when:** UI interactions work through Redux with mock data and no accidental
coupling between catalogue visibility and cart contents.

## Phase 5 - API and authentication

### 5.1.1 Login, session, permissions, and user-specific carts

Steps 1-7 are delivered for the agreed scope. Read the [implemented steps](PHASE_5_1_FEATURE_PLAN.md),
[Step 7 notes](PHASE_5_1_STEP_7_PLAN.md), and
[future steps](PHASE_5_1_FUTURE_STEPS.md).

- [x] Step 1: Verify identity and define the models.
- [x] Step 2: Add login and single-user requests with mapping.
- [x] Step 3: Add auth state and thunks; five native Node tests, build, and lint pass.
- [x] Step 4: Use user ID 1 as the administrator; role/logout/switching tests pass.
- [x] Step 5: Connect Account submission/loading/errors/reset/redirect; browser checks pass.
- [x] Step 6: Connect navigation/guards and one local cart per user.
  - [x] 6A: Role-aware menus, identity, Logout, routes, role/sign-in action
    checks, guest dialog; seven tests and desktop/mobile browser checks pass.
  - [x] 6B: User-keyed local cart state/selectors and current-user rendering.
  - [x] 6C: Mutation owner checks connected with the controls in 6B;
    logout/account switching and rejection tests pass.
- [x] Step 7: Save/validate sessions and user-keyed local cart snapshots (agreed scope).
  - [x] 7A: Option A transforms, typed validators, whitelist and transient reset.
  - [x] Token-only auth follow-up: save only token/null, keep the resolved user
    in memory, and reuse the previous saved session's token without trusting its
    user metadata. Cart/settings persistence remains unchanged.
  - [x] Earlier delivery grouped cart validation metadata under `cart.recovery`;
    superseded by the discard-on-restore follow-up below.
  - [x] 7B/7C: startup identity check, candidate/request guards,
    waiting routes, Account-local Retry/Sign in, Cart-local error, automatic saved-limit reset.
  - [x] Remove global saved-data alerts; normal verification uses no technical message.
  - [x] Actual isolated browser process close/reopen and combined desktop/mobile checks.
  - [ ] Deferred by user: keyboard/focus behavior after recovery actions.
- [x] Request-state follow-up: Redux keeps only verified auth data; login and
  shared token-verification hooks own loading/errors/retry/cancel. Keep token-only
  saving and previous-session compatibility. Browser checks include logout after
  verification failure and new login beating late verification.
- [x] Earlier follow-up kept the startup verification hook private inside
  AuthProvider; the later provider consolidation below supersedes this layout.
- [x] Login simplification: keep only loading/error and cancellation in `useLogin`,
  without store subscriptions. Let `signIn` commit the verified user after an
  abort check. Align token persistence with `AuthenticatedUser | null`; leave
  the shared verification hook and saved format unchanged. Native/browser checks
  cover cancellation in both API steps, resubmission, field reset, and refresh.
- [x] Simplify the remaining hooks: verification checks current auth only when
  the request finishes, without subscriptions. Products keeps separate
  loading/error values and Retry, with effect-owned abort cleanup and no store
  instance/request object. Browser checks cover old verification success/failure,
  rapid limit changes, Retry/empty, StrictMode, and same-limit remounts.
- [x] Fix the earlier token-removal issue: reset while auth is already null now
  triggers a rewrite of the combined saved session to null.
- [x] Cart simplification: remove recovery metadata, unavailable-cart checks,
  and Cart alerts. Discard invalid user carts/user-ID entries during restoration;
  retain valid owners, and restore empty carts for invalid overall structures.
  Log discard warnings and save validated carts. All 23 native tests, lint/build,
  and browser checks for clean persistence, additions, controls, refresh, and
  mobile layout pass.
- [x] Active-user persistence: save one token/owner/items snapshot and the limit,
  not all Redux carts. Logout clears saved token/cart and Redux auth, preserving
  memory carts. Login rewrites the saved snapshot even without item changes.
  Restore only the saved owner after refresh; support the previous token/cart
  format without trusting saved identity details. All 25 tests, lint/build, and
  browser login/logout/relogin, refresh, verification Retry/reset, and mobile checks pass.
- [x] User-only Redux auth: keep verified ID/username, not tokens. Save/read/remove
  the token through its own localStorage helper; persisted carts contain only
  owner/items. Verify identity and cancellation before saving the token and
  dispatching user data. Move previous embedded tokens without trusting saved
  identity metadata. All 26 tests, lint/build, and browser lifecycle/Retry/admin/
  token-save-failure checks pass. Full storage failure handling remains Step 8.
- [x] Active-cart storage follow-up (migration was removed later): Redux contains only the verified user and
  their cart. Per-user localStorage keys retain carts across logout and refresh;
  verified login/restoration updates both Redux values in one action. Middleware
  checks ownership and rolls back failed cart writes. Startup migrates valid
  previous carts/tokens before settings persistence starts, without overwriting
  newer carts; errors are visible. Redux Persist saves only settings. Tests,
  lint/build, and browser checks cover isolation, refresh, failed cart writes,
  migration, and settings errors.
- [x] Authentication provider follow-up: combine login, saved-token verification,
  logout, shared status/errors, and cancellation in AuthProvider. Expose a typed
  `useAuth` context; cancel login on leaving Account, reject duplicates, and keep
  existing Redux/storage boundaries. Remove saved-token verification Retry.
- [x] Rename token identity decoding to `getUserFromToken`; move verified user
  lookup to `authApi.ts` as `getUserDetails`, preserving validation and cancellation.
- [x] Remove the token-specific error class and helper; handle token storage
  failures at each operation. Earlier tests and browser checks covered login,
  restoration, logout, and the then-existing migration failures.
- [x] Simplify settings persistence with Redux Persist's standard storage.
  A failed settings read pauses saving and is logged; settings error messages
  and Retry are removed. The later follow-up below removes cart migration.
- [x] Remove legacy cart/token migration and its startup gate. Restore only the
  saved product limit from old Redux Persist entries; keep current per-user carts.
- [x] Show logout failures in a dismissible header Snackbar without a retry
  button. Desktop and mobile checks cover dismissal, repeated failures, and
  successful logout while keeping the saved cart.
- [x] Add an initial-based profile avatar and desktop profile menu with optional
  API name, username, and Logout; show profile details in the mobile drawer.
- [x] Move the desktop Admin link into the profile menu while keeping it in
  the mobile drawer. Browser checks cover admin and non-admin visibility,
  navigation, menu closure, and profile-divider spacing.
- [x] Build the optional full name in the authentication service, capitalizing
  each name's first letter; both profile layouts display the same value.
- [ ] Step 8: Review any remaining storage-failure and accessibility cases.
- [ ] Step 9: Add focused tests and update the docs.

Root persistence saves only settings. The saved token remains inactive until
the user lookup succeeds. Invalid owner carts are discarded on restoration.
Invalid saved limits automatically reset to 20 without a UI warning; storage exceptions remain Step 8.
The revised plan uses one local cart per user ID, with no cart endpoint calls
or separate cart ID. Authentication, user lookup, and products use the API.
Broader Steps 8-9 remain pending. The full test suite currently has stale auth
imports; the focused persistence tests pass. Earlier desktop/mobile
startup/Retry/invalid-data/refresh/restart evidence remains recorded in Step 7.
Previous embedded cart and token formats are no longer migrated.

#### 5.1.2 Products, request states, and Admin-controlled API limits

Read the [detailed products/cart implementation plan](PHASE_5_1_2_PRODUCTS_CART_PLAN.md).
Steps 1-10 are implemented for the agreed scope, including first-request timing,
API-only catalogue, request UI, Admin-controlled limits, and cancellation/race
acceptance, API-only cart integration, and the combined catalogue/cart journey.
Step 10 adds approved image presentation/fallback and final products/cart
browser acceptance. Storage failures and deferred accessibility work remain separate.
It explains live products and their integration
with the local cart without duplicating 5.1.1 ownership or persistence.

- [x] Define a separate ApiProduct contract and mandatory validated Product mapping.
- [x] Implement the Axios products service with limits and optional AbortSignal.
- [x] Prepare page-local Skeletons, error/Retry, and successful-empty presentation,
  without simulated application state; isolated responsive checks pass.
- [x] Implement products data slice/selectors; `useProducts` calls the service and
  owns request state, current-result checks, Retry, and abort handling.
- [x] Replace mock catalogue rendering with mapped API products; remove unused mocks/illustrations.
- [x] Connect loading, visible error/Retry, successful empty, and normal states.
- [x] Use the restored committed limit in `/products?limit=<value>`.
- [x] Request the committed limit while Products is mounted, including after
  returning from Admin; never start a fetch for slider drafts or on Admin.
  Matching successful results/running requests are now reused.
- [x] Validate restored limits and automatically recover invalid saved settings to 20 (7A).
- [x] Verify Step 4 settings prerequisites without adding duplicate state:
  numeric default/restoration, valid/invalid updates, existing gate and whitelist.
- [x] Verify registered product state is excluded from saved data during
  loading, success, and failure.
- [x] Verify first-request timing, including public loading during saved-user lookup.
- [x] Earlier request cleanup aborted on unmount; superseded by shared requests
  below. Outdated results still cannot overwrite current data.
- [x] Same-limit reuse: one successful result and one shared pending request
  outside Redux request state. Cache empty success, not failures; Retry bypasses
  cache, changed limits abort outdated work, and refresh starts fresh. Navigation
  allows already-running work to finish. Browser request-count checks cover
  StrictMode, remounts, unmounted completion, empty/error/Retry, old success/failure,
  rapid limit reversal, forced Retry, and unchanged cart data. Native tests,
  lint/build, and mobile checks pass; no new test framework is added.
- [x] Finish Step 7's remaining cancellation/ordering acceptance.
- [x] Preserve guest/authenticated product actions from 5.1.1.
- [x] Verify API-only cart additions, unchanged snapshots on refetch, local
  quantity/removal controls, compact saving, and user separation (Step 8).
- [x] Preserve cart snapshots when products disappear from the catalogue.
- [x] Test mapping/request failures, cancellation, stale responses, actual limit
  parameters/counts, and real-content responsive layouts.
- [x] Constrain catalogue images, show a local unavailable-image placeholder in
  both card variants, and preserve saved URLs and cart behavior.
- [x] Verify rating rounding, real-content wrapping, menu breakpoint cleanup,
  and the final agreed products/cart matrix (Step 10).

Steps 1-2 have six passing service tests for mapping, invalid/empty data,
10/15/20 parameters, errors, and cancellation. Step 4 updates the older settings
expectations to the current numeric state and checks default/invalid updates.
The original Step 5/7 Redux lifecycle tests have been replaced after moving
request state into hooks. The pass-through products thunk was then removed by
user request. The current 22-test suite includes six products-service
tests, three catalogue/cart tests,
eight auth/access/cart tests, and five persistence tests. Browser checks now
prove hook-local loading/errors/Retry/cancel, old success/failure ordering,
20 -> 10 -> 20 replacement, same-limit restarts, and StrictMode replay.
All current tests and lint/build pass. An isolated
browser check confirms products are not persisted by the registered store.
Step 6 browser checks cover actual 10/15/20 parameters, delayed/replacement
Skeletons, failure/Retry/empty, saved/missing/invalid limits, Admin draft/commit
without background fetch, pending identity verification, and unchanged cart
snapshots/quantities/totals. An unmocked request returned ten real products.
API-backed cards fit at 300/390/768/1280px. Step 7 browser checks verify actual
signal cancellation, return/Retry cleanup, development StrictMode replacement,
network-error UI, unchanged cart data, and plain/unpersisted request state.
Step 8 browser checks cover clean API-only additions, exact totals, all cart
controls, unchanged original snapshots after a changed API response, compact
saved JSON, and A -> B -> A account switching. No cart/detail requests or new
cart infrastructure were added. Legacy demo-cart handling remains out of scope.
Step 9 verifies a real 20 -> 10 catalogue difference, unchanged hidden snapshots,
exact totals, a failed catalogue request, account switching, verified refresh,
and an actual isolated browser process restart. Invalid owners and raw invalid
collections stay retained with Cart-local errors; another valid owner still
works. No application-code fix was required for Steps 8-9.
Step 10 constrains catalogue images, handles failed images locally without
rewriting saved URLs, and fixes a demonstrated clipped real description.
Production-preview checks cover real 20-product layouts and HTTP/network/
mapping/actual timeout errors with Retry, empty results, and restored limits.
Browser checks also cover 3.4/3.5 star rounding, failed-image cart controls,
exact totals, delayed verification, invalid-cart retention, non-admin guards,
Admin draft/commit boundaries, replacement Skeletons, and cleanup.
Keyboard/focus, broader accessibility, production-host verification, and
5.1.1 Step 8 storage failures remain pending.

**Done when:** live products, request UI, and Admin-controlled API limits work
without breaking authentication, cart ownership, or totals.

## Phase 6 - Admin persistence and integration

- [x] Restore the persisted product limit before rendering through PersistGate.
- [x] Persist committed slider changes through redux-persist.
- [x] Validate restored limits and automatically reset invalid data to 20 without a UI warning (Step 7).
- [ ] Handle storage read/write/JSON failures (Step 8).
- [x] Request the committed integer using `/products?limit=<value>` on Products.
- [x] Avoid starting requests during Admin dragging or while Products is unmounted;
  already-running shared requests may finish after navigation.
- [x] Ignore stale responses or cancel superseded work without false error UI.
- [x] Make refresh restore the selected limit and use it in the first request.
- [x] Keep admin menu/routes and dispatched setting changes guarded (6A).
- [x] Add persistent automated tests for limits and invalid saved data.
- [ ] Add storage-failure tests after 5.1.1 Step 8 defines and implements handling.
- [x] Browser-check persistence and boundaries through DOM events.
- [x] Verify the actual network URL/params, not just displayed product count.
- [x] Add a product to cart, lower the catalogue limit to hide it, and verify
  the cart still shows correct data/quantity/total.

**Done when:** the setting survives refresh, drives the actual request, and cannot
corrupt catalogue state or remove existing cart items.

## Phase 7 - Verification and polish

Run focused checks throughout prior phases; this is the final cross-feature pass.

- [x] Establish `npm test` using Node's built-in runner for focused auth tests.
- [x] Browser-check 3.4 -> 3 and 3.5 -> 4 stars while preserving original numeric rates.
- [x] Cover quantities, monetary totals, empty cart, and the agreed cart lifetime
  through the native suite and 5.1.2 Steps 8-10 browser checks.
- [ ] Cover login failure/success, restored session, logout, and admin access.
- [ ] Verify admin choice remains stable after refresh/logout and per-user saved
  carts never appear for a different account or an anonymous user.
- [ ] Cover slider boundaries, persistence errors, and stale request ordering.
- [ ] Check mobile/tablet/desktop layouts, breakpoint edges, and long real API data.
- [ ] Verify keyboard use, focus visibility/restoration, image alternatives, icon
  button names, and menu/route semantics; review earlier accessibility deferrals.
- [ ] Confirm no placeholder success behavior, leaked passwords, or real secrets.
- [ ] Run `npm run lint` and `npm run build`; document reproducible commands.
- [ ] Update overview, architecture, roadmap, and README to match delivered behavior.
- [ ] Document demo limitations and any agreed deviations from original requirements.

**Done when:** required behaviors are tested, responsive interactions verified,
and documentation accurately describes the finished demo.

## First milestone

**Responsive shell plus products UI with mock data.** The shell and cards exist,
but request-state previews and browser acceptance remain.
Do not treat mock cards alone as completion of the full products phase.
