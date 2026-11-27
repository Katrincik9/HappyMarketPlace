# 5.1.1 Step 7 - Save and restore sessions and user carts safely

**Current follow-up:** Redux now keeps only the active cart, while separate
localStorage keys retain all user carts. Old embedded carts and tokens are no
longer migrated; the saved product limit remains supported.
Cart/session failures are visible; failed settings reads are logged and pause
saving without a settings error screen. Earlier descriptions of Redux `byUserId`,
active-only persistence, and logout losing carts below are historical. See the
[current architecture](ARCHITECTURE.md).
AuthProvider now owns both login and verification; the verification Retry
described in earlier sections was removed at the user's request.

## Status

| Part | Current state |
| --- | --- |
| 7A - Saved fields and guards | Implemented and checked |
| 7B - Restore coordination | Implemented and checked |
| 7C - Startup UI and access | Implemented and checked; keyboard/focus work deferred |
| 7D - Agreed acceptance | Completed, including isolated browser process restart |
| Step 8 - Storage failures | Cart/session failures are visible; settings read failures pause saving and are logged, without settings error UI |

Redux auth contains only ID/username, and Redux cart contains the current owner's
items or null. [tokenStorage](../src/services/tokenStorage.ts) owns the separate
token key; [cartStorage](../src/services/cartStorage.ts) saves per-user carts.
Redux Persist saves the limit only. Logout clears Redux auth/cart and token, but
keeps every saved cart. Previous embedded carts and tokens are ignored before
rehydration. Tokens never enter Redux state/actions.

**Current request-state follow-up:** authentication status, errors, and
cancellation belong to AuthProvider, not Redux. Verification has no Retry.
The focused persistence tests cover current cart and settings storage boundaries.
The full suite currently has stale auth imports. Earlier browser checks covered
request ordering, Retry, cancellation, and logout/new login.
Historical test counts below describe their original delivery.

Step 7 is complete for the agreed scope. Keyboard/focus behavior was explicitly
deferred by the user; it is not implemented or verified by this completion.
Broader Step 8 review remains future work; invalid-cart recovery was replaced with discard-on-restore.

Read with the [implemented Steps 1-6](PHASE_5_1_FEATURE_PLAN.md),
[architecture](ARCHITECTURE.md), and [roadmap](IMPLEMENTATION_PHASES.md).

## 1. Implemented: 7A - Saved fields and guards

This section describes the original Step 7A implementation; the current
storage setup is summarized above.

### 1.1 Why this was needed

Before 7A, Redux Persist saved the entire auth/cart/settings state. It could
restore an old loading status, login error, or request ID even though the
original request was no longer running.

TypeScript types also did not check data read from localStorage. A saved cart
could contain an invalid quantity, or the product limit could be out of range.

7A now chooses what is saved and checks the current saved format before use.
It does not claim that browser storage itself can never fail.

### 1.2 Option A: one root persistence configuration

[store.ts](../src/store/store.ts) keeps one root `persistReducer`, the existing
`happy-marketplace` key, and Redux Persist's built-in localStorage adapter.
The explicit root whitelist permits only `cart` and `settings`.
Adding a future root slice will not automatically start saving it.

[persistence.ts](../src/store/persistence.ts) contains three transforms.
A transform has a saving function and a restoring function:

```text
Redux state -> saving function -> localStorage
localStorage -> restoring function -> checked runtime state
```

The cart transform stores only the active owner/items. A read-only legacy
auth transform resets the old saved auth field to null in Redux; it is not written
back. Cart/settings validation remains in place. Invalid carts are discarded; invalid limits
automatically reset to 20 without a UI warning. There is no
nested persistence, new storage key, old-cart migration, or storage purge.

### 1.3 Exactly what is saved

| Slice | Saved value | Runtime-only fields |
| --- | --- | --- |
| Auth | Not saved separately | Verified user in Redux; request status/errors in React |
| Token | Raw string in its own localStorage key, outside Redux Persist | Never in Redux or React state |
| Cart | `{ userId, items }` or `null` | `byUserId` retains all users' carts in memory |
| Settings | Numeric product limit | No warning flag |

Passwords, raw API users, an admin flag, cart totals, and an active-cart copy
are not added to storage.

Rejected cart values are discarded with console warnings, not retained or saved.
Invalid limits use the separately approved automatic reset below.

### 1.4 Auth validation and temporary-state reset

The current restoration flow keeps token handling in storage/session code:

1. `null` produces the normal signed-out initial state.
2. For compatibility, previous `{ session: { token, user } }` values contribute
   only `session.token`. Saved user details are ignored, even if stale or absent.
   Previous `{ session: null }` values also remain signed out.
3. Redux auth starts as null. The cart transform reads the separate stored token
   and restores only that token owner's validated cart. Previous embedded tokens
   move to the new key only when no current token is stored.
4. The snapshot's owner ID must match the ID read from the token. It never grants
   access or replaces the API identity check. No username or resolved user is saved.
5. After PersistGate, the verification hook calls `verifyToken` without a token
   argument. The thunk reads storage, checks token identity, and resolves the API
   user. No token returns null and the hook becomes idle.
6. Only a current verified result becomes Redux auth; malformed input
   produces an Account-local error without a user request or active session.

Old saved login `status`, `error`, and `requestId` are ignored. There are no
Redux request fields to restore. Login and verification each start fresh in React.

While verification is pending or awaiting network Retry, the token stays in its
own key and the cart transform preserves its owner's validated items.
The verification hook tracks checking/errors/Retry, not a token candidate.
The current logout thunk removes the token key. Earlier login/logout also
return a new cart reference without changing `byUserId` contents, so persistence
rewrites the snapshot even when auth is already null or no items changed.
The next saved cart after logout/reset is null; the limit remains saved.
This fixes the earlier token-removal issue. Redux contains only the resolved
`{ id, username }`, and no token appears in data actions or restored actions.
Login verifies identity/cancellation, saves the token, then dispatches user data.
Token save failures stop login and show a local error. The caller handles storage
DOMExceptions without secrets and reports the failure; broader persistence
storage/JSON failure handling remains Step 8.

The API identity lookup is the connected 7B work described in section 2, not
part of the local shape check. Token parsing is not signature verification;
expiration handling remains intentionally omitted for this demo.

#### Token-only follow-up checks

At token-only delivery, all 32 native tests, lint, and build passed. That count
and the request-ID tests described here are historical; current request lifecycle
checks run in the browser. At that delivery, persistence tests covered the
token-only saved shape, pending/failed candidates, logout, malformed data, and
previous sessions with stale/missing user metadata. Existing request-ID tests
still verify that late restoration cannot undo logout or a newer login.

Browser checks used synthetic login/user responses and API-derived cart data:

- Raw tokens and previous saved sessions both restore after a user lookup.
- While checking, storage already contains only the token; the active session
  stays null and protected additions/navigation remain blocked.
- A previous saved admin ID is ignored when the token/API user is non-admin.
- Refresh restores the API user's cart; fresh admin login selects its own cart.
- Logout saves null while preserving both owners' carts and the shared limit.
- Network failure retains the token for a successful Retry.
- A mismatched API identity clears the token; a malformed token starts no user
  request. Both require sign-in without changing carts/settings.

Temporary browser routes/storage were restored after these checks. This
follow-up verified reload, not another browser process close/reopen; the earlier
process-restart evidence below predates the token-only format. Storage failures
and deferred keyboard/focus work remain separate.

### 1.5 Cart validation and retained invalid data

`restoreCart` accepts only the current `{ byUserId: ... }` structure.

For each owner and snapshot, it checks:

- Owner keys represent positive safe integer user IDs in their normal string
  form. For example, `"2"` is valid; `"02"` is not.
- Each owner has an array.
- Product ID and quantity are positive safe integers.
- Price is a finite, nonnegative number.
- Title, category, and image are nonblank strings.
- Product IDs are not duplicated within one owner's array.

Valid entries are copied with only ID, title, category, image, price, and
quantity. Their display remains independent of the current catalogue.

The runtime [CartState](../src/types/productTypes.ts) holds:

| Field | Purpose |
| --- | --- |
| `byUserId` | Checked, usable user carts |

Cart actions update only `byUserId`. The approved simplification removes the
earlier recovery metadata and rejected-value retention. There is no extra slice
or restore coordinator.

Runtime contains `{ byUserId: ... }`. Storage contains only the active
`{ userId, items }` snapshot or null, with the token stored separately. Reading the previous token/cart
format retains only the token owner's validated cart. No separate cleanup is needed.

An invalid owner's entire cart is discarded, while valid owners remain intact.
An invalid user-ID entry is skipped. An invalid collection structure restores
empty carts. Each discard logs a warning, without raw rejected data.
Redux Persist saves the validated result, so rejected entries are not written back.

[cartSlice](../src/store/cartSlice.ts) selectors expose an empty cart when the
current user has no valid saved entry. The UI uses normal empty/list presentation,
without invalid-cart alerts. New additions are allowed.
[accessMiddleware](../src/store/accessMiddleware.ts) still checks sign-in and
mutation ownership; there is no unavailable-cart check.

### 1.6 Product-limit validation and automatic reset

`restoreSettings` requires an integer from 10 to 20.

- If no settings slice was saved, the reducer's normal default is 20 with no warning.
- A valid saved number becomes `{ limit: number }`.
- An invalid saved value becomes `{ limit: 20 }`.

The user approved replacing the earlier manual reset with automatic recovery.
Redux Persist saves the corrected numeric 20 without a user action.
Products and the Admin slider remain usable. There is no user-facing warning
or reset button. A console diagnostic records invalid saved data without adding
notification state to Redux.

[settingsSlice](../src/store/settingsSlice.ts) no longer has a reset action.
Automatic recovery also works for guests. Normal changes to a valid limit still
require admin ID 1, and invalid dispatched changes still throw a RangeError.

Settings therefore changed from a number to a runtime object. Products/Admin
now use `selectProductLimit`; storage still contains a number.

## 2. Implemented: 7B - Restore coordination

This flow was first connected with 7A so filtering saved auth would not leave
refresh without working login restoration. The completion review kept it rather
than adding another restoration system.

[authSlice](../src/store/authSlice.ts) now holds only the verified session.
[AuthProvider](../src/context/AuthProvider.tsx) owns checking/error, login,
logout, and startup verification in React, without a token candidate. It shares
its explicit context value; consumers do not start their own verification requests.

```ts
auth: AppUser | null
```

The startup flow is:

```text
Redux Persist reads storage
  -> transforms validate carts/limit and move previous embedded tokens to their own key
  -> Redux auth starts as null
  -> PersistGate opens, AuthProvider's hook calls verifyToken
  -> verifyToken reads token storage; getUserDetails requests GET /users/{user ID}
  -> mapped API identity must match token identity
  -> current request succeeds: dispatch setAuthenticatedUser with only ID/username
  -> existing selectors expose only that user's cart
```

[main.tsx](../src/main.tsx) mounts AuthProvider inside PersistGate. Its effect
starts verification without blocking public Products; the gate waits only for
storage, not network. There is no `onBeforeLift` request callback.

Already implemented safeguards:

- Duplicate startup/Retry calls do not start parallel restoration requests.
- The verification hook checks its AbortSignal and current auth when a request
  finishes; it does not subscribe to the store. If someone is already
  authenticated, it keeps that user and clears obsolete verification UI,
  including after a late failure. Account's reset action aborts the request
  and removes the stored token before normal login.
- Normal login waits while restoration is unresolved. Account's **Sign in**
  explicitly abandons failed restoration and reveals the form.
- Login errors belong to a separate hook; there is no `clearLoginError` action.
- Network failure preserves the stored token and offers Retry.
- Account's Sign in resets failed verification and removes the stored token;
  normal login keeps request state in its own, simpler hook.
- Invalid identity/response removes the stored token and requires sign-in again.
- There are no login POST, users-list, cart, or product requests solely to restore
  the session. Restoration reuses the existing single-user service.

## 3. Implemented: 7C - Startup UI and access

The global saved-data notice was removed. Each page handles its own state:
[LoginPage](../src/pages/LoginPage.tsx) owns restoration failure/recovery,
[CartPage](../src/pages/CartPage.tsx) shows normal empty/list UI after invalid
entries are discarded, and settings recovery has no UI notification.

| Situation | Current behavior |
| --- | --- |
| Storage is being read | PersistGate waits without a technical Alert |
| Saved identity is pending/checking | Public Products stays visible; Account shows normal loading UI, no Alert |
| Lookup fails with candidate retained | Account error, Retry, and Sign in |
| Saved identity is invalid | Account error and Sign in; no Retry for that candidate |
| Current cart is invalid | Error only on Cart, explaining that its data is preserved |
| Saved limit is invalid | Automatic reset/save to 20; no UI warning or reset button |

During unresolved restoration:

- Cart/Admin keep the requested URL during checking without protected page content.
  If checking fails, those protected URLs redirect to Account for recovery.
- Header does not show unchecked username/admin links.
- Login remains reachable, but does not offer a competing submission until
  verification succeeds or failed restoration is abandoned.
- Public Products remains visible with the valid or automatically recovered limit.
- Add to cart is disabled; it cannot mutate an unverified user's cart.

Once verification succeeds, normal menu, role, owner, and form behavior resumes.
Logout and Account's Sign in preserve user carts and the shared limit.

## 4. Verification already completed

### Automated

**Historical Step 7 evidence:** the list below describes the original tests,
before request state moved into hooks. The current suite has 22 data/service/
persistence tests; current request ordering, Retry, and cancellation are browser-checked.

`npm test` passed all sixteen native Node tests. The added
[persistence tests](../tests/persistence.test.mjs) cover:

- Auth field selection and fresh transient values.
- A structurally checked candidate remaining separate from the active session.
- Malformed token/identity and mismatched returned user.
- Invalid owner/snapshot/quantity/price fields and duplicate product IDs.
- Invalid carts staying unavailable and their raw values remaining saved.
- Invalid saved limits automatically becoming numeric 20, without UI state.
- One active restoration request, retained candidate, network failure and Retry.
- Login-error clearing not changing restoration.
- Sign-out/new login beating late restoration success/failure.

Existing auth/cart access tests still pass. Lint and build pass too.
Existing bundle-size and redux-persist lifecycle warnings remain.

### Browser

Checks at desktop 1280px and mobile 390px covered the relevant flows:

- Delayed Cart/Admin startup without exposing protected content or identity.
- Requested protected URL preserved during checking.
- One user lookup per startup and refresh restoring the correct cart.
- Saved auth originally containing only session; the token-only follow-up
  replaces that saved object while retaining the candidate during checking.
- Logout/refresh clearing saved login while retaining carts/settings.
- Account-local lookup failure/Retry and malformed-session Sign in.
- Invalid cart remaining unavailable and unchanged, with another cart retained.
- Automatic saved-limit reset showing 20 products; valid Admin slider still working.
- Products visible during verification with cart actions disabled.
- Abandoning restoration, fresh login, and adding to the correct cart.
- Mobile Account/Cart errors without horizontal overflow.

Page-local checks also verified quiet Products during delayed/failed restoration,
normal Account loading, failure recovery and protected-route redirects, and
Sign in revealing the normal form. Cart errors stayed on Cart across refresh
and account changes, with the original data preserved. Invalid Admin limits
saved as 20 without an Alert; normal admin edits still worked.

Earlier refresh checks restored their synthetic routes/storage. The additional
process-restart checks below used a separate headless Edge profile, not the
user's browser profile.

## 5. Completed: agreed Step 7 acceptance (7D)

The existing runtime flow passed the remaining functional checks. Application
changes only reuse already-read auth/cart values and group the existing auth
actions together; no new dependencies, wrappers, or recovery features were added.
The later approved limit adjustment replaces manual Reset to 20 with automatic
reset/save. A subsequent approved adjustment removed the global notice and all
settings warnings, moving restoration recovery to Account and cart errors to Cart.

### 5.1 Browser close/reopen

- [x] Use isolated synthetic accounts and separate local carts.
- [x] Sign in, add products, change the shared limit as ID 1, and let saving finish.
- [x] Close/reopen the browser using the same profile/storage, not only reload.
- [x] Confirm checking occurs before protected content, the user is verified,
  and only that user's cart returns.
- [x] Logout, close/reopen again, and confirm the session stays cleared while
  carts/settings remain available for the appropriate later login.

An owned headless Edge process was closed and relaunched with the same isolated
profile. Delayed verification kept `/cart` and hid the username/cart until one
user lookup succeeded. Both owners' carts and the shared limit survived.
After Logout and another process restart, Cart redirected to Login without a
startup user lookup. A later login recovered that owner's unchanged cart.

### 5.2 Combined interactions

- [x] Check delayed/failing restoration together with navigation, mobile drawer
  opening/closing, account changes, and responsive switching.
- [x] Confirm current-user invalid carts stay blocked after refresh/account
  switching, while a different valid owner's cart still works.
- [x] Confirm public Products works during checking on narrow and desktop sizes,
  with no protected-content flash or unexpected URL replacement.

- [x] Confirm abandoning restoration prevents a late lookup result from
  reactivating the session or replacing Login.
- [x] Confirm automatic limit reset preserves the original invalid cart data.

Checks used 1280px desktop and 390px mobile widths. Switching to desktop with
the drawer open removed its backdrop/scroll lock; returning to mobile kept it
closed. Mobile Retry succeeded without horizontal overflow.

**Deferred by the user:** keyboard navigation and focus after Retry or
Sign in. No focus-management code was added.

### 5.3 Completion record

- [x] Record results and the keyboard/focus deferral here and in the roadmap.
- [x] Run all sixteen tests, lint, and build after the small code simplifications.
- [x] Mark Step 7 complete for its agreed scope.

The staged review found stale documentation about the whitelist, saved-data
checks, and notices; these descriptions were corrected. The candidate/request
guards and retained invalid-data wrappers remain necessary for the agreed
behavior and were not removed just to shorten the code.

## 6. Later: Step 8 storage failures

These are not implemented by current shape validation:

| Failure | Required planning before implementation |
| --- | --- |
| Invalid saved JSON | Explain the parse failure and agree on recovery without silently overwriting unknown data |
| Storage cannot be read | Explain unavailable storage; do not claim a successful restore |
| Writes fail or quota is exceeded | Report that changes may not survive refresh |
| Logout token cleanup cannot be confirmed | Clear the live session immediately and report saved cleanup failure |
| Redux Persist uses unavailable-storage fallback | Agree how to detect/report it before adding a custom adapter |

Next Step 8 work should first agree on the smallest notification/retry/recovery
policy, then use existing Redux Persist hooks where sufficient.
Do not silently reintroduce a store factory, generic storage framework,
legacy-cart handling, or success-shaped fallback.

### Approved invalid-cart simplification

The approved behavior is now **discard invalid saved entries on restoration**.
No recovery, repair, export, or invalid-cart alert is needed. Valid owners stay
intact; validation and discard warnings remain in the persistence transform.
Earlier acceptance notes in this document describe the superseded retention
policy. New checks cover clean saves, new additions, quantity controls, refresh,
and valid-owner preservation; the cross-feature suite has 23 passing tests.

## 7. Boundaries that stay unchanged

- Only current-format, user-keyed local carts are supported.
- No `/carts` requests or separate cart IDs.
- No token expiration policy or claim of JWT signature verification.
- Invalid cart entries are discarded during restoration; valid carts are preserved.
- Settings remain shared across accounts; valid edits require ID 1.
- Live products and saved sample/API ID collisions belong to 5.1.2.
- Step 9 full login acceptance is separate from the focused checks above.
