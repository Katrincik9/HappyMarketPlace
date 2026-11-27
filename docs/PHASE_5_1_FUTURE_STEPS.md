# 5.1.1 - Remaining login steps

**Steps 1-7 are implemented for the agreed scope. Keyboard/focus work is
explicitly deferred by the user. Steps 8-9 remain unfinished.**

Approve and implement one step at a time. This guide is not approval to build
everything at once. Keep each change small and reuse the existing store, types,
API functions, identity helpers, and tests.

See [delivered steps](PHASE_5_1_FEATURE_PLAN.md) for what works now.

## Steps 1-6 - Completed

The [feature notes](PHASE_5_1_FEATURE_PLAN.md) consolidate the implemented steps:
identity/models, mapped Axios requests, Redux/thunk, ID 1 admin selector, and
the connected Account form, navigation/guards, and user-owned carts.
The former separate Step 3/4/5/6 plans were merged there.

The form keeps direct TextField registration, password visibility, and Submit
text. Both fields/Submit are disabled while checking. Failures clear fields and
show a safe error; a session redirects to Products. Browser checks passed.

Current persistence filters/validates session/cart/setting fields. A startup
thunk verifies saved identity before protected access. Browser process restart
checks pass; storage exceptions and Steps 8-9 remain pending.

## Step 6 - Navigation, guards, and user-owned carts

Read the [implemented Step 6](PHASE_5_1_FEATURE_PLAN.md#step-6---navigation-guards-and-one-local-cart-per-user).
It describes delivered menu/guard work and local cart ownership, not a pending proposal.
6A menus, identity, Logout, routes, role/sign-in action checks, and the guest
dialog are delivered. See its [implementation notes](PHASE_5_1_FEATURE_PLAN.md#delivered-step-6a).
6B adds user-keyed carts and connects the mutation checks described in 6C.

### Navigation

| State | Visible items |
| --- | --- |
| Guest | Products, Login |
| Signed-in normal user | Products, Cart, username, Logout |
| Signed-in ID 1 | Products, Cart, Admin, username, Logout |

Desktop identity is a non-clickable outlined badge with a user icon.
Mobile identity is informational too. Logout is an action, not a route.
Both menus agree and the mobile drawer closes after navigation/logout.
The guest Login link keeps the `/account` URL.

### Routes and actions

Guests opening Cart/Admin directly go to Account. A signed-in non-admin opening
Admin sees access denied. Hiding a link alone is not an access check.

Guest Add to cart opens the agreed dialog with Cancel and Log in. Cancel changes
nothing; Log in opens Account. Do not restore the removed inline caption.
The cart action path must also check the session, not only the button.

### Cart ownership

The shared array is replaced with one local cart per stable user ID.
Select and change items using the current session; do not keep a second
active-cart copy. There is no separate cart ID, ApiCart mapper, backend cart
selection, or `/carts` request.

Keep quantities, removal, USD totals, and product snapshots unchanged. Logout
hides the active cart without deleting it. Another user must not see its items.
Only the current user-keyed cart format is supported. No old-format transform
or migration is included.
Safe local saving/restoration is Step 7. Login, user lookup, and products use
the API, while cart quantities and product snapshots remain local.

Likely remaining files: ProductCard, CartPage, cart slice/selectors, access
middleware, CartItem types, existing tests, and directly related docs.

Check guest/user/admin navigation and direct URLs, guest dialog, guarded cart
actions, user switching, logout, and desktop/mobile behavior.

## Step 7 - Save and restore sessions and user carts (completed agreed scope)

Read the [detailed Step 7 notes](PHASE_5_1_STEP_7_PLAN.md) for the implemented
data flow, persistence choice, validation, startup UI, and completed acceptance
checks. Keyboard/focus work remains explicitly deferred.

Continue using redux-persist and its built-in browser storage adapter.
7A replaced unfiltered root saving with approved field selection.

Save only:

- Session token and minimum user identity.
- One local cart's snapshots and quantities per user ID.
- The existing product-limit setting.

Do not save loading/error/request IDs, form fields, raw API users, passwords,
or a redundant admin flag. Derive admin status from the restored user ID.

Restore stored data, validate it, and fetch the token's user before exposing a
signed-in session. While that work is pending, protected pages and user carts
must wait. Public Products should remain usable, without fabricated identity
or a flash of another user's content.

Keep login across refresh/browser restart until Logout. Restore the current
user's local cart without fetching backend carts. Redux Persist currently
validates the current cart format through transforms, without legacy migration.

Logout clears the active session and its saved token, but keeps user carts and
settings. Returning users recover only their own cart. Keep catalogue snapshots
independent of which products are currently visible.

Check login/refresh, cart/refresh, logout/refresh, user switching, and whether
saved data contains only the approved fields. Browser-check the same flow.
Do not add expiration handling: it was intentionally removed for this demo.

## Step 8 - Storage and restoration failures

Before coding, agree on the smallest clear handling for these cases:

| Case | Required outcome |
| --- | --- |
| Malformed or unresolvable saved session | Sign out and explain why; never invent a user. |
| User lookup fails during restoration | Show error and Sign in on Account; redirect failed protected visits there. Verification Retry is intentionally omitted. |
| Saved cart is malformed | Report it and do not substitute another user's cart. |
| Browser storage cannot be read | Explain the failure; do not overwrite unknown saved data as if restoration succeeded. |
| Browser storage cannot be written | Say changes may not survive refresh. |
| Logout cannot remove the saved token | Clear memory immediately and explain that saved cleanup could not be confirmed. |

Reuse redux-persist hooks where they cover the case. Its built-in adapter may
use a no-op fallback when storage is unavailable; discuss that trade-off before
adding custom storage code. Do not quietly reintroduce a complex store factory,
generic persistence framework, or success-shaped fallback.

The Step 3 request-ID checks already protect login/logout ordering. Keep them,
and their restoration equivalents are implemented. Preserve both during later work.

Use focused tests with synthetic bad responses/storage failures. Check visible
feedback in a browser. Do not log raw login errors or credentials.

## Step 9 - Full login acceptance and docs

Focused auth tests already exist from Step 3. Extend those tests only for new
behavior; do not wait until this step to check each change.

Run `npm test`, `npm run lint`, and `npm run build`. Then verify together:

- Guest dialog and direct-route restrictions.
- Valid/invalid login and form reset.
- ID 1 admin versus normal-user access.
- Username display and Logout on desktop/mobile.
- Separate carts across user switching and refresh.
- Restored sessions and waiting states.
- Safe failure/Retry messages.
- Old requests never undoing logout or a newer login.

Check narrow screens and the desktop menu breakpoint in a browser. Update the
feature notes, roadmap, architecture, and README to match what was actually
implemented and verified. Keep pending checks explicit.

## Outside this feature

Products still use mocks. Live products, products loading/error/empty states,
Admin-controlled API limits, and restored-limit validation belong to 5.1.2.
Cart ownership does not depend on product requests; stored snapshots supply
display data. 5.1.2 will connect mapped API products to the same local cart flow.
Buy remains an enabled placeholder. No payments, registration, backend role
checks, user editing, mapper class, or custom backend is included here.
