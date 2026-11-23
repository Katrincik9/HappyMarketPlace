# 5.1.1 Step 7 - Save and restore sessions and user carts safely

## Status

| Part | Current state |
| --- | --- |
| 7A - Saved fields and guards | Implemented and checked |
| 7B - Restore coordination | Implemented and checked |
| 7C - Startup UI and access | Implemented and checked; keyboard/focus work deferred |
| 7D - Agreed acceptance | Completed, including isolated browser process restart |
| Step 8 - Storage failures | Not implemented |

Step 7 is complete for the agreed scope. Keyboard/focus behavior was explicitly
deferred by the user; it is not implemented or verified by this completion.
Step 8 and invalid-cart recovery remain separate future work.

Read with the [implemented Steps 1-6](PHASE_5_1_FEATURE_PLAN.md),
[architecture](ARCHITECTURE.md), and [roadmap](IMPLEMENTATION_PHASES.md).

## 1. Implemented: 7A - Saved fields and guards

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
The explicit root whitelist permits only `auth`, `cart`, and `settings`.
Adding a future root slice will not automatically start saving it.

[persistence.ts](../src/store/persistence.ts) contains three transforms.
A transform has a saving function and a restoring function:

```text
Redux state -> saving function -> localStorage
localStorage -> restoring function -> checked runtime state
```

The auth transform implements the agreed Option A. Cart/settings transforms
validate their current formats. Invalid carts are retained; invalid limits
automatically reset to 20 without a UI warning. There is no
nested persistence, new storage key, old-cart migration, or storage purge.

### 1.3 Exactly what is saved

| Slice | Saved value | Runtime-only fields |
| --- | --- | --- |
| Auth | `{ session: { token, user: { id, username } } }` or `{ session: null }` | Login status/error/request ID and all restoration state |
| Cart | `{ byUserId: ... }`, containing compact product snapshots/quantities | Unavailable-entry tracking and invalid-collection wrapper |
| Settings | Numeric product limit | Runtime settings object; no warning flag |

Passwords, raw API users, an admin flag, cart totals, and an active-cart copy
are not added to storage.

Rejected cart values are an important exception to normal valid data:
the transforms retain their original saved values instead of overwriting them
with empty carts or a successful-looking default. Runtime tracking wrappers
are not saved. Invalid limits use the separately approved automatic reset below.

### 1.4 Auth validation and temporary-state reset

`restoreAuth` reads an `unknown` saved value:

1. `{ session: null }` produces the normal signed-out initial state.
2. A session must have a string token, positive safe integer user ID, and
   nonblank string username.
3. `readTokenIdentity` checks the token structure and identity fields.
4. Saved user ID/username must match the token identity.
5. A structurally valid saved session becomes `auth.restoration.candidate`.
   It does not become the active `auth.session`.
6. Invalid saved identity produces a restoration error and no active session.

Old saved login `status`, `error`, and `requestId` are ignored. Runtime login
state starts at `idle`, `null`, and `null`, respectively.

While the candidate is awaiting verification or a network retry, the saving
function uses the active session **or** the candidate. This prevents unrelated
state updates from erasing saved login just because `auth.session` is still null.
Sign out clears both, so the next saved auth value contains `session: null`.

The API identity lookup is the connected 7B work described in section 2, not
part of the local shape check. Token parsing is not signature verification;
expiration handling remains intentionally omitted for this demo.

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
| `recovery.unavailableByUserId` | Original rejected values for individual owners |
| `recovery.invalidSavedCart` | Original value when the collection shape or owner keys are invalid |

Cart actions update only `byUserId`. Persistence validation manages the nested
`recovery` fields. The wrapper `{ value: unknown } | null` distinguishes no invalid
collection from an invalid saved `null`. Both concerns stay in one Redux slice;
there is no extra persistence slice or restore coordinator.

This is a runtime-only grouping. Storage still contains `{ byUserId: ... }`,
including retained invalid entries, or the original invalid collection value.
The `recovery` object is not saved, and no migration is needed.

An invalid owner's cart is unavailable, but other valid owners' carts remain
usable. An invalid collection shape/owner key blocks the whole collection.
In both cases, the original rejected data is retained and written back unchanged.
There is no invalid-cart reset/delete action; recovery was deliberately deferred.

[cartSlice](../src/store/cartSlice.ts) selectors expose no items for an
unavailable cart. The UI shows an error rather than calling it an empty cart.
[accessMiddleware](../src/store/accessMiddleware.ts) rejects attempts to change
it, including direct dispatches outside the UI.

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

[authSlice](../src/store/authSlice.ts) now has separate restoration state:

```ts
restoration: {
  candidate: Session | null;
  status: 'idle' | 'pending' | 'checking' | 'failed';
  error: string | null;
  requestId: string | null;
}
```

The startup flow is:

```text
Redux Persist reads storage
  -> transforms validate saved values
  -> valid saved identity becomes a pending candidate
  -> PersistGate.onBeforeLift dispatches restoreSession
  -> resolveSession(token) requests GET /users/{token user ID}
  -> mapped API identity must match token identity
  -> current request succeeds: activate session and clear restoration state
  -> existing selectors expose only that user's cart
```

[main.tsx](../src/main.tsx) starts the thunk without awaiting the network in
`onBeforeLift`. This lets the app render public Products during verification;
storage bootstrapping does not wait on a network request behind its own gate.

Already implemented safeguards:

- Duplicate startup/Retry calls do not start parallel restoration requests.
- Request IDs prevent late success/failure from undoing sign-out or a newer login.
- Normal login waits while restoration is unresolved. Account's **Sign in**
  explicitly abandons failed restoration and reveals the form.
- `clearLoginError` does not clear restoration errors or interrupt checking.
- Network failure preserves the candidate and offers Retry.
- Invalid identity/response clears the candidate and requires sign-in again.
- There are no login POST, users-list, cart, or product requests solely to restore
  the session. Restoration reuses the existing single-user service.

## 3. Implemented: 7C - Startup UI and access

The global saved-data notice was removed. Each page handles its own state:
[LoginPage](../src/pages/LoginPage.tsx) owns restoration failure/recovery,
[CartPage](../src/pages/CartPage.tsx) owns unavailable-cart errors, and settings
recovery has no UI notification.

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
- Saved auth containing only session; candidate retained while checking.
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

### Invalid-cart recovery remains undecided

The approved behavior is still **keep the affected cart unavailable without
deleting it; decide recovery later**. No reset, repair, export, or deletion
feature is authorized by this document. Discuss a recovery action separately
if it is wanted; unaffected users' carts must remain intact.

## 7. Boundaries that stay unchanged

- Only current-format, user-keyed local carts are supported.
- No `/carts` requests or separate cart IDs.
- No token expiration policy or claim of JWT signature verification.
- No automatic deletion of invalid cart data.
- Settings remain shared across accounts; valid edits require ID 1.
- Live products and saved sample/API ID collisions belong to 5.1.2.
- Step 9 full login acceptance is separate from the focused checks above.
