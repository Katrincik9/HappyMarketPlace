# 5.1.1 - Implemented login steps

**Current cart follow-up:** Redux keeps only the active cart; localStorage keeps
separate carts for all users. Legacy carts are not migrated and cart/session storage
failures are visible. Settings failures have no in-app message; failed reads
are logged and pause saving. Earlier `byUserId` and persistence descriptions below are historical;
see the [current architecture](ARCHITECTURE.md).

Steps 1-6 are implemented and explained here.
[Step 7 notes](PHASE_5_1_STEP_7_PLAN.md) describe the delivered persistence and
restoration flow, including browser restart checks. Keyboard/focus work is
deferred by the user; Steps 8-9 remain unfinished.

**Current request-state follow-up:** Redux auth contains only
`AppUser | null` (ID/username, no token).
[AuthProvider](../src/context/AuthProvider.tsx) owns shared authentication status,
errors, login, logout, and startup verification. The existing thunks still verify
and save user/cart data. Leaving Account cancels login and drops its error. Failed submissions
still clear both fields, so retry requires re-entry. Older Step 3/5 request-state,
request-ID, `clearLoginError`, and test-count descriptions below record the
original delivery, not the current interfaces. See the
[current architecture](ARCHITECTURE.md) for active ownership and verification.

| Step | Status | Result |
| --- | --- | --- |
| 1. Identity and models | Implemented | Types and token identity helpers. |
| 2. Requests and mapping | Implemented | Axios login and single-user requests. |
| 3. Auth state and thunks | Implemented | In-memory Redux login/logout flow. |
| 4. Fixed administrator | Implemented | `selectIsAdmin` derives the ID 1 rule from the session. |
| 5. Account form | Implemented | Real submission, disabled controls, safe errors, field reset, and session-based redirect. |
| 6A. Menus and access | Implemented | Role-aware links, username, Logout, protected routes/actions, and guest dialog. |
| 6B/6C. Local cart ownership | Implemented | User-keyed snapshots, current-user selectors, guarded mutations, logout/account switching. |

Read the [Step 7 notes](PHASE_5_1_STEP_7_PLAN.md) and the
[remaining login steps](PHASE_5_1_FUTURE_STEPS.md). Those documents do not approve
implementation of later steps.

## Step 1 - Verify identity and define the models

## What we learned from the API

- Login accepts a username and password and returns a token.
- The token is a JWT: three encoded parts separated by dots.
- Its payload, the middle part, contains `sub` (user ID) and `user` (username).
- These values match a user returned by the users endpoint.
- Observed tokens have no `exp` (expiration time). We only read ID and username;
  expiration handling has been left out to keep this demo simple.
- Reading a token is not the same as checking its signature. This is demo
  authentication, not production security.

## Files kept

### API types

[apiTypes.ts](../src/types/apiTypes.ts) describes the API fields we expect:

- `ApiLoginRequest`: username and password sent to login.
- `ApiLoginResponse`: the returned token.
- `ApiUser`: the user ID and username needed from the users response.

These types do not make requests or remove extra response fields. TypeScript
types only help us check code while developing.

### App types

[authTypes.ts](../src/types/authTypes.ts) describes the data our app needs:

- `LoginCredentials`: the form's username and password.
- `AppUser`: the user ID and username.
- `Session`: the token and user.

API and app types have separate jobs even when their fields match. Step 2's
explicit mapping copies only the fields our app needs.
The users API can return passwords and other fields we must not retain.

### Identity helpers

[tokenDecoder.ts](../src/services/tokenDecoder.ts) contains `getUserFromToken`:

It reads the token's middle part, checks its fields, and returns only the user ID
and username. It reports bad token data as an error. The decoding supports names
with non-English letters too.

[authApi.ts](../src/services/api/authApi.ts) contains `getUserDetails(token)`,
which reads the identity, requests that user, and returns the mapped user only
when both identity fields match. It rejects missing, invalid, or mismatched users.

[validation.ts](../src/services/validation.ts) contains the small shared field
checks and the error type used by these helpers.

## Step 2 - Add login/users requests and mapping

[apiClient.ts](../src/services/api/apiClient.ts) creates one Axios client with the
Fake Store API address and a 10-second timeout. Axios is the library that sends
HTTP requests.

[authApi.ts](../src/services/api/authApi.ts) provides:

- `login(credentials)` sends `POST /auth/login` with only username/password.
  It checks the response and returns a new object containing only the token.
- `getUser(id)` sends `GET /users/{id}`, checks the returned user, and returns
  a new object containing only ID and username. No users list is downloaded.
- `getUserDetails(token)` combines token identity reading and the user request,
  then checks that the returned identity matches.

We read response data as `unknown`: the server's data must be checked before
we use it. The field checks confirm the API types; mapping then picks the app
fields. A TypeScript type alone cannot perform either job at runtime.

Missing or invalid user data throws an error; it never creates a session.
Request errors are passed to the caller too. No passwords, raw responses, or
errors are logged or saved.

The complete service flow is:

```ts
const { token } = await login(credentials);
const user = await getUserDetails(token);
```

```text
POST /auth/login -> token -> read ID -> GET /users/{id}
  -> map user -> match ID and username -> return user
```

The login request checks credentials. The public user request retrieves the user;
it does not verify the token's signature.

Admin policy implemented in Step 4: user ID **1** is the admin. This replaces
random selection. Other users still log in as themselves. Step 6A now connects
the role to menus, routes, and setting-action checks.

Checked with synthetic request/mapping cases, build, lint, and live browser API
calls for users, successful login, and rejected invalid credentials.

## Step 3 - Add auth state and thunks

### Files changed

- [authTypes.ts](../src/types/authTypes.ts) adds `AuthState`.
- [authSlice.ts](../src/store/authSlice.ts) holds auth state, reducers, the
  `signIn` thunk, the `signOut` action, and safe error messages.
- [store.ts](../src/store/store.ts) registers `auth` beside `cart` and `settings`.
- [auth.test.mjs](../tests/auth.test.mjs) adds focused tests using Node's built-in
  runner. `npm test` runs them; no test framework was installed.

### What Redux keeps

```ts
{
  session: null,
  status: 'idle',
  error: null,
  requestId: null
}
```

- `session` becomes `{ token, user }` after successful login.
- `status` is `idle`, `loading`, or `failed`. Successful login returns to `idle`;
  the session tells us whether the user is signed in.
- `error` contains a safe message, not a raw request error.
- `requestId` identifies the login attempt allowed to update state.

No separate `isLoggedIn`, full users list, admin flag, or password is stored.

### What the reducers do

A reducer changes state after receiving an action, which is a small message:

1. `loginStarted` marks loading, clears the previous error, and saves the ID.
2. `loginSucceeded` saves the session, returns to idle, and clears the ID.
3. `loginFailed` removes any session, marks failed, saves the message, and
   clears the ID.
4. `signOut` returns the auth state to its starting values.

Success/failure actions from an old request are ignored. Reducers do not make
requests, write storage, or change the cart. `signOut` and `clearLoginError`
are exported as plain actions; the login lifecycle actions stay inside the slice module.

### What the sign-in thunk does

A thunk can wait for requests and dispatch actions. The existing Redux Toolkit
store already has thunk middleware, so no extra Redux package was needed.

```text
dispatch(signIn(credentials))
  -> stop if login is already loading or a session exists
  -> create a request ID and dispatch loginStarted
  -> trim the username, but leave the password unchanged
  -> POST /auth/login through login()
  -> stop if logout or another attempt made this request obsolete
  -> await getUserDetails(token)
       -> decode the token's ID/username
       -> GET /users/{id}
       -> validate and map the returned user
       -> check both identity fields match
  -> dispatch loginSucceeded with the session
```

The thunk returns a promise that
finishes when the attempt finishes; callers read the result from Redux state.
Step 5 now calls it from the Account form.

`signIn` is a regular named function that returns the async thunk.
`SignInThunk` is just a short name for its Redux type, keeping the long type out
of the login flow. The blocks read as: check state, start, request, save, or fail.

### How errors work

The thunk catches failures and dispatches `loginFailed` with a safe message:

| Failure | Stored message |
| --- | --- |
| HTTP 401 | Incorrect username or password. |
| Timeout | The request timed out. Please try again. |
| No server response | Cannot reach the login service. Please try again. |
| Other HTTP error | The login service is unavailable. Please try again. |
| Response/token validation | The existing `ResponseError` message. |
| Unexpected error | An unexpected login error occurred. Please try again. |

Errors are available in state; Step 5 displays them in the form.
Raw Axios errors can contain credentials, so they are not logged or dispatched.
The plain thunk captures credentials only as short-lived arguments. Unlike
`createAsyncThunk(credentials)`, it does not copy them into action metadata.

### Duplicate submissions and logout

Starting a request marks loading before the first wait. A second sign-in sees
that state and sends no extra request. An already signed-in user also cannot
start another login until signing out.

Logout clears the session and request ID immediately. A late login response
then cannot start a user lookup. If the lookup was already running, its result
cannot change state because its request ID is no longer current. This also
protects a newer login attempt from an older result. Requests are ignored when
obsolete, not cancelled.

### Storage and UI boundaries

Step 3 originally kept the settings-only persistence whitelist. Step 6 saved
whole auth/cart/settings slices. Step 7A filtered the token/snapshots/numeric limit.
The later active-session follow-up whitelists cart/settings and saves one
`{ token, userId, items }` snapshot or null, plus the numeric limit. The later
user-only Redux follow-up moves the token to its own localStorage key and saves
only `{ userId, items }` or null through Redux Persist. Login/logout
rewrite it while retaining all carts in Redux memory. Refresh restores only its
owner; signed-out refresh loses all memory carts. The restore thunk still verifies
identity before access. The previous token/cart format remains readable without
trusting saved user metadata. No new storage adapter, store factory, or
cart migration was added.
Browser read/write/JSON failure handling remains Step 8.

Step 3 did not change the UI. Step 5 connects only the Account form.
Step 6A adds menus/access checks; 6B adds user carts and mutation owner checks.

### Checks completed

`npm test` passes six focused tests covering:

- Successful request order, mapped identity, username trimming, and logout.
- Safe errors, retry, and keeping passwords/raw errors out of state/actions.
- Invalid responses and user mismatches.
- Duplicate submission and logout before the login response.
- A late user lookup not replacing a newer login failure.
- The fixed admin rule for guests, ID 1, ID 2, logout, and switching users.

Build and lint also pass. Tests use synthetic data, not saved demo credentials.
These checks do not mean the form, roles, saved sessions, or guards are finished.

## Step 4 - Use user ID 1 as the administrator

Added `selectIsAdmin` to [authSlice.ts](../src/store/authSlice.ts):

```ts
export const selectIsAdmin = (state: RootState) =>
  state.auth.session?.user.id === 1;
```

This check is a selector beside the auth slice. A selector reads
state and returns an answer; it does not create another saved copy of that answer.
Guests and other users return false. User ID 1 returns true only after
the normal login and single-user identity checks succeed.

There is no random selection, users-list request, saved admin choice, or
editable role switch. This changes the original random-admin requirement by
agreement. Menus and route guards will use the selector in Step 6, not Step 4.

| Current session | `selectIsAdmin` |
| --- | --- |
| Guest | `false` |
| User ID 1 | `true` |
| Other user ID | `false` |

The optional access `?.` reads the user only when a session exists.

The selector changes no state and makes no requests. Logout clears the session,
so admin status becomes false without another action. A later login for ID 2
uses its own session and does not inherit ID 1's role. One focused test in
[auth.test.mjs](../tests/auth.test.mjs) verifies this complete sequence.

All six tests, build, and lint passed at Step 4. That step needed no dependency,
storage, menu, route, cart, or form changes. Admin remained an unrestricted UI
preview at that point; Step 6A now connects the selector to navigation and guards.

## Step 5 - Connect the Account form

### Files and responsibilities

[LoginPage.tsx](../src/pages/LoginPage.tsx) now connects the existing form to
Redux. No new wrapper, service, dependency, CSS file, or test framework was added.
The page collects input and displays state; the thunk still owns the requests.

```text
Account form -> dispatch signIn(credentials) -> login request
  -> token identity -> single-user request -> mapped, matching session
  -> Redux updates -> Account redirects to Products
```

### Read Redux and keep inputs local

```ts
const dispatch = useAppDispatch();
const { session, status, error } = useAppSelector(state => state.auth);
const loading = status === 'loading';
```

The typed hooks connect the page to the existing store. When auth state changes,
React updates the disabled controls, error message, or redirect.

React Hook Form keeps username/password and field errors local. Both TextFields
keep their direct `{...register(...)}` props. No `inputRef` was introduced and
registration was not moved into `slotProps`. The password's existing
`slotProps.input` still supplies only its visibility button.

`useWatch` reads username/password from the same form state and supplies each
TextField's `value`. This keeps MUI's floating labels in sync when `reset()`
clears the inputs; otherwise an empty field can keep a raised label. No second
copy of the values is kept in component state.
Browser regression checks confirmed that both values clear and both labels
return inside the fields after a 401. Typing/retry, validation, password
visibility, pending disabled controls, and Enter submission still work.

Both fields are required. A whitespace-only username or password is rejected before any
request. The thunk trims surrounding username spaces, but leaves passwords
unchanged. The visibility button has a changing Show/Hide password label.

### Submit, wait, and clear

```ts
const onSubmit = handleSubmit(async credentials => {
  await dispatch(signIn(credentials));
  reset();
});
```

`handleSubmit` checks the fields first. Valid local input starts the thunk;
`await` waits for the attempt to finish. `reset()` then clears both fields,
including after incorrect credentials. Local validation failures do not send
requests or clear the entered values.

While waiting for both login and user lookup:

- Username, password, and Submit are disabled.
- The button text stays exactly **Submit**.
- The form remains visible; the thunk also blocks duplicate requests.

On failure, the page displays the safe Redux message in a MUI error Alert,
stays on Account, and enables the fields/button again. A new attempt clears the
old request error. The page makes no Axios calls and adds no second error catch.

On each visit, a small effect dispatches `clearLoginError`. Unlike local form
values, the Redux request error survives page navigation unless explicitly
cleared. This action removes that previous message and returns failed status
to idle; it does not sign out or cancel a pending login.
Browser checks cover failure, leaving for Products, returning through Login or
browser Back, and successful retry. Returning during an active attempt keeps
that request running and shows any new failure normally.

### Redirect only from a session

```tsx
if (session) return <Navigate to="/products" replace />;
```

This replaces the old unconditional preview redirect. A successful login opens
Products only after the user lookup and identity checks create a session.
An already signed-in Account visit also redirects, without another login.
There is no second imperative redirect.

### Verification completed

- All six native Node tests, `npm run lint`, and `npm run build` passed.
- Browser checks covered required fields, whitespace rejection, validation
  focus, direct registration values/reset, Show/Hide, and Enter submission.
- Delayed synthetic requests confirmed disabled fields/button, unchanged
  Submit text, and one POST even after another dispatched click.
- A synthetic 401 cleared both fields, displayed the error, and allowed retry.
- Network and user-lookup failures stayed on Account; a later successful
  attempt waited for user lookup before redirecting.
- A real API login redirected successfully. A signed-in Account visit made
  no extra API requests.
- Form overflow checks passed at 300, 390, 900, and 1280px; the mobile form was
  also inspected visually. Final cross-feature/pointer acceptance remains pending.

Synthetic routes were removed and the test session was cleared. No credentials
or tokens were saved in source or test fixtures. Existing redux-persist
serializability warnings and the build's large-bundle warning remain.

## What works now

The form, thunk, and mapped services now work together. Remaining limits:

- Products still use mocks. Cart snapshots are now separated by user ID.
- Only the current user-keyed cart format is supported, without a migration.
- Step 7 validates saved shapes and verifies restored identity through the
  7B/7C flow; browser process restart checks pass.
- Role-aware menus, identity, Logout, route guards, action checks, and guest
  dialog are implemented in [Step 6A](#delivered-step-6a).
- Local cart ownership is implemented in 6B, including mutation checks from 6C.
  Storage failure handling remains future work.
  Cart API requests are no longer planned; one local cart per user ID is the rule.

## Next step

Steps 6-7 are delivered for the agreed scope; see the
[Step 7 notes](PHASE_5_1_STEP_7_PLAN.md) for acceptance and deferred keyboard/focus work.
Discuss Step 8 before more implementation.
The [future steps guide](PHASE_5_1_FUTURE_STEPS.md) covers remaining Steps 8-9.

See the [roadmap](IMPLEMENTATION_PHASES.md) for later requirements.

## Step 6 - Navigation, guards, and one local cart per user

**Implemented and verified.** 6C was covered when the existing controls were
connected to the user-keyed cart in 6B. It is not a remaining implementation step.

### Delivered: Step 6A

#### Menus and identity

[useNavigation](../src/hooks/useNavigation.ts) reads the current user and
`selectIsAdmin`, filters the shared navigation items, and returns `items`,
`username`, and `onLogout`. DesktopNavigation and MobileNavigation call it
directly. Header handles the logo/layout and responsive menu selection.
The mobile drawer keeps its open/close state local.

| Visitor | Navigation |
| --- | --- |
| Guest | Products, Login |
| Signed-in normal user | Products, Cart, username, Logout |
| Signed-in ID 1 | Products, Cart, Admin, username, Logout |

Login keeps the `/account` URL. Username is information, not a navigation link.
Desktop renders an outlined person-icon Chip; mobile renders text.
The URL determines selection; no current-page or extra role state is stored.
Mobile links and Logout close the drawer. Switching to desktop unmounts the
drawer, removing its backdrop/scroll lock; switching back starts closed.

#### Route and action guards

The local `ProtectedRoute` in [App](../src/App.tsx) wraps Cart/Admin:

- Guests are redirected to `/account` with history replacement.
- Signed-in non-admin visitors to Admin see an access-denied MUI Alert.
- Allowed visitors see the nested page through React Router's `Outlet`.

[accessMiddleware](../src/store/accessMiddleware.ts) checks direct Redux
actions before reducers run. Only ID 1 can dispatch `setProductLimit`.
All four cart mutations require a session. The owner check added in 6B also
requires `action.payload.userId` to match `session.user.id`, even for admins.
Redux Toolkit's `isAnyOf` groups the cart action checks.
Rejected direct dispatches throw explicit errors; normal UI paths use guards
and the guest dialog instead. These frontend checks are not backend security.

#### Guest product dialog

[ProductCard](../src/components/productCard/ProductCard.tsx) leaves Add to cart
enabled for guests, but opens Login required without changing any cart.
Cancel, Escape, and dismissal close it. Log in opens `/account`.
The dialog uses unique title/description IDs; no inline login caption is added.

#### Logout and routing

The shared hook navigates to Products with `replace: true`, then dispatches
`signOut`. Auth clears immediately; saved carts and the shared limit stay.
Existing auth request IDs prevent late login results from undoing Logout.

[BrowserRouter](../src/main.tsx) uses `useTransitions={false}`. Deferred
navigation previously raced with synchronous Redux logout: a protected route
could redirect to Account before Products became active. Synchronous router
updates preserve the intended Products destination without timers or flags.

### Delivered: Step 6B and 6C

#### State and ownership

[CartState](../src/types/productTypes.ts) is:

```ts
type CartState = {
  byUserId: Partial<Record<number, CartItem[]>>;
};
```

`Partial` means an account may have no entry yet. Its first addition creates
one. There is no separate cart ID, active-cart copy, cart API service, or
`/carts` request. Carts belong to stable user IDs, not usernames or tokens.

Step 7 originally retained invalid saved data in recovery metadata. The approved
follow-up removes it: persistence discards invalid user carts/user-ID entries,
preserves valid owners, and restores empty carts for invalid overall structures.
Cart actions still update only `byUserId`, with authentication/ownership checks.

#### Actions and snapshots

[cartSlice](../src/store/cartSlice.ts) accepts:

- `addItem({ userId, product })`.
- `increaseQuantity({ userId, productId })`.
- `decreaseQuantity({ userId, productId })`.
- `removeItem({ userId, productId })`.

ProductCard obtains the user ID from the current session when dispatching;
middleware rejects guests or a different target owner before any change.
Add copies only ID, title, category, image, price, and quantity into a CartItem.
Repeated addition increments quantity, plus/minus adjust it, minus at one
removes the row, and delete removes it directly. Other users' arrays are untouched.

#### Selection, totals, and account switching

`selectCartItems` selects only the current session's entry. Guests and new users
receive a stable empty array. `selectCartTotal` uses the existing cents-based
calculation; no mutable total is stored.
[CartPage](../src/pages/CartPage.tsx) uses these selectors.

Logout hides the active cart without deleting the collection. Signing in as
another user selects only that account's items; returning selects the original
items again. Cart rendering uses saved snapshots, not the current catalogue,
so reducing the product limit does not remove cart entries.
USD formatting, container-query rows, and the placeholder Buy button remain.

#### Current persistence boundary

At the end of Step 6 Redux Persist saved the user-keyed format directly.
Step 7A later added current-format validation/field-selection transforms.
Only the current cart format is supported; no legacy migration or storage purge.

Basic saving and saved identity/data validation are now implemented; see
[Step 7](PHASE_5_1_STEP_7_PLAN.md) for field filtering and restoration details.
Storage failures remain Step 8. Products still use samples; switching to API
products and resolving sample/API ID collisions belong to 5.1.2.

### Step 6 verification

- Nine native Node tests cover auth/access and independent cart snapshots,
  quantities, totals, guest/cross-user rejection, and logout/account selection.
- Desktop/mobile browser checks cover role menus, protected URLs, the identity
  badge, guest dialog dismissal/Log in/focus return, and Logout from Cart/Admin.
- Cart flows at 1280px and 390px cover first/repeated addition, plus/minus,
  minus-at-one, deletion, totals, Buy, refresh, account switching, and return.
  No cart API requests were sent.
- Menu checks covered 300, 390, 599, 600, 899, 900, 901, and 1280px, long names,
  and drawer resize cleanup. Final cross-feature acceptance remains Step 9.
- Lint/build passed. Existing bundle-size and redux-persist lifecycle warnings
  remain. Synthetic browser routes/data were cleaned up.
