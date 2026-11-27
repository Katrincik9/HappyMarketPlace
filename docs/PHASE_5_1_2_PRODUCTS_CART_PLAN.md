# 5.1.2 - Products and cart integration

**Current cart follow-up:** Redux holds only the active cart; separate
localStorage keys save all users' carts. Legacy embedded formats are not migrated and
cart/session storage failures are visible. Failed settings reads are logged
and pause saving without an in-app message. Older cart/persistence descriptions below are
historical; see the [current architecture](ARCHITECTURE.md). Product fetching
behavior is unchanged.

**Steps 1-10 are implemented and checked for their agreed scope.
Production-host verification, deferred keyboard/focus, and broader
accessibility work remain separate.**

This guide describes the concrete changes proposed for replacing sample products
with API products. It explains the files, communication, checks, and stopping
point for each step.

Approve and implement one small step at a time. Writing this plan does not
authorize application changes, unresolved policies, or the whole future phase.

Read with the [roadmap](IMPLEMENTATION_PHASES.md),
[architecture](ARCHITECTURE.md), and
[implemented 5.1.1 Step 6 carts](PHASE_5_1_FEATURE_PLAN.md#step-6---navigation-guards-and-one-local-cart-per-user).

## Current request-state ownership

The approved follow-up keeps products in Redux as `Product[]`, but
moves loading, safe errors, Retry, cancellation, and current-result checks
to [useProducts](../src/hooks/useProducts.ts).
Shared logic beside the hook calls `getProducts(limit, signal)` and dispatches
`setProducts` once for current results. The user-approved simplification removes the redundant
`loadProducts` thunk without changing Redux product storage. Request fields,
controllers, promises, and errors are neither Redux state nor persisted data.
The simplified hook uses separate `isLoading`/`error` values and a Retry counter,
not a request-state object or store instance. It now keeps one successful result
and one shared running request outside Redux, keyed by limit and dispatch identity.
Same-limit visits reuse the result or request, including empty success and
StrictMode replay. Different limits and Retry cancel outdated requests; Retry
bypasses cache. Failures are not cached. Cleanup ignores local updates but allows
already-running work to finish and populate Redux/cache after navigation.
Admin never starts a request. The cache is not saved; refresh fetches again.
The old Redux products remain hidden by Skeletons during replacement, so the
unused clear-products action is removed.

Browser checks measure actual request counts for pending/completed remounts,
empty reuse, Retry, failed-return retries, old success/failure, 20 -> 10 -> 20
reversal, forced Retry through a second hook, and refresh. Cart data/persistence
remain unchanged. Earlier unmount-abort/no-background descriptions below record
the superseded behavior.

The request-hook follow-up had 22 tests, including six product-service tests and three
API-cart tests; the three wrapper-only tests were removed. Browser checks cover loading,
HTTP/network/mapping/actual timeout errors, Retry/empty, StrictMode, explicit
cleanup/Retry, 20 -> 10 -> 20 changes, old success/failure, same-limit restarts,
Admin commits/no background requests, and unchanged snapshots.
The later cart simplification adds one focused persistence case, bringing the
cross-feature suite to 23 tests. It replaces invalid-cart retention with
discard-on-restore, removes recovery metadata/unavailable-cart checks and alerts,
and verifies clean saves, new additions, controls, refresh, and valid owners.
Earlier invalid-cart acceptance notes below record the superseded policy.
The subsequent active-session follow-up saves only the active owner's
`{ token, userId, items }` snapshot and the limit. Logout clears the snapshot,
not Redux carts; relogin in the same app restores the memory cart. Refresh restores
only the saved owner. That delivery had 25 tests, with browser checks for this
lifecycle, verification Retry/reset, and previous token/cart compatibility.
The user-only Redux follow-up now uses `{ id, username }` auth, a separate token
storage helper, and a token-free `{ userId, items }` saved cart. That delivery
had 26 tests. The later active-cart follow-up supersedes that saved shape and
has 31 tests. Earlier token-containing shapes below are historical.

Step 5-7 implementation details and test counts below record the original
Redux-request-state delivery, superseded by this follow-up. Presentation and
cart policies are unchanged. See the [architecture](ARCHITECTURE.md) for all
current hook/session/persistence boundaries.

## What exists today

- [ProductsPage](../src/pages/ProductsPage.tsx) requests mapped API products
  using the committed limit. The mock catalogue and its unused illustrations
  are removed; there is no local slicing or sample fallback.
- [Product and CartItem](../src/types/productTypes.ts) already describe catalogue
  cards and compact saved cart snapshots.
- [ProductCard](../src/components/productCard/ProductCard.tsx) has catalogue/cart
  variants, ratings, prices, quantity controls, and the guest login dialog.
  Images fit without cropping/stretching; failed images show a local placeholder.
- [cartSlice](../src/store/cartSlice.ts) keeps only the current owner's cart.
  Login/restoration loads it; logout clears it without removing saved carts.
- [settingsSlice](../src/store/settingsSlice.ts) currently stores a number, not
  a settings object. Admin keeps its slider draft locally and commits to Redux.
- [ApiProduct](../src/types/apiTypes.ts) is a separate backend contract.
- [productsApi](../src/services/api/productsApi.ts) validates unknown responses
  and returns fresh Product objects through `getProducts(limit, signal?)`.
- [productsSlice](../src/store/productsSlice.ts) provides product items, data
  actions, and a selector. Its hook calls the service and owns the request lifecycle.
  Its reducer is registered but products are not persisted.
- [ProductsPage](../src/pages/ProductsPage.tsx) keeps private page-local
  ProductsLoading and ProductsError components and inline empty presentation.
  They follow real hook-owned request state; product data still comes from Redux.
- [apiClient](../src/services/api/apiClient.ts) already provides the Fake Store
  API address and a timeout. Axios and Redux thunk support are installed.
- 5.1.1 Steps 1-7 implement login, role/owner guards, saved-field filtering,
  saved-cart validation, and verified session restoration.
- Restoration failures belong to Account. Invalid saved carts are discarded
  without a Cart alert; invalid saved limits automatically become 20 without a UI warning.

**Still pending:** broader storage-failure review, production-host verification,
and deferred keyboard/focus and broader
accessibility acceptance. Image presentation is approved and delivered.

Keep the existing layout and working cart behavior. Do not rebuild them simply
because the source of the data changes.

## Boundary with 5.1.1: do not implement carts twice

| Work | Owning step |
| --- | --- |
| Session, ID 1 admin rule, menus, route/action guards, guest dialog | 5.1.1 |
| One local cart per user ID, selectors, guarded local mutations | 5.1.1 Step 6B/6C |
| Validated saved session and user-keyed cart snapshots | 5.1.1 Step 7, implemented |
| Storage read/write/JSON failures | 5.1.1 Step 8, not implemented |
| Product mapping and catalogue requests | 5.1.2 Steps 1/2 below |
| Live catalogue, request UI, Admin API limit, product/cart integration | 5.1.2 |

Cart entries store the compact product snapshot needed for display plus
quantity. They do not need backend cart responses or product-detail lookups.
Local cart ownership is already implemented and does not need to be built again.
This replaces the previous backend-cart plan.

Product mapping/service work can be developed independently of login. Existing
5.1.1 guards must stay connected during live integration. Storage-failure checks
remain separate until Step 8 is implemented; normal restoration checks are
already available and must be reused.

## Decisions to approve before the affected implementation

Response validation, request presentation, page-owned fetching, the
no-migration sample-data decision, and image presentation/fallback are approved.

| Decision | Proposed approach | Must be agreed before |
| --- | --- | --- |
| An invalid product or duplicate ID in a response | Approved: reject the whole response with ResponseError; Products shows its local error | Implemented in Steps 1/2 and connected in Step 6 |
| A response containing more products than requested | Approved: treat it as a response error, not a reason to slice locally | Implemented in Step 2 |
| Initial/replacement requests | Approved: Skeleton cards only during an active products request; page-local Alert/Retry on failure and the agreed message on successful empty data; no temporary preview state | Implemented and checked in Steps 3/6 |
| Request trigger location | Approved: fetch while Products is mounted; Admin commits the setting, and returning to Products uses it | Implemented and checked in Step 6 |
| Saved sample IDs overlapping API IDs | User confirmed no saved sample carts need preserving; switch without cleanup, migration, or source-distinct IDs | Resolved before Step 6; existing cart behavior retained |
| A valid image URL that fails to load | Approved: small Image unavailable placeholder in catalogue and cart; keep the product usable and saved URL unchanged | Implemented and browser-checked in Step 10 |

The sample/API decision applies to this demo transition. It did not authorize
cart cleanup. A later, separate approval permits discarding invalid saved cart
entries during restoration, not deleting valid carts or handling legacy collisions.

## Planned file changes

Existing files below are links. New files are shown as code paths because they
do not exist yet.

| File | Planned responsibility |
| --- | --- |
| [apiTypes.ts](../src/types/apiTypes.ts) | Add the separate `ApiProduct` response contract |
| [productTypes.ts](../src/types/productTypes.ts) | Product/CartItem and the implemented ProductsState type |
| [productsApi.ts](../src/services/api/productsApi.ts) | Implemented: validate/map responses and expose `getProducts` |
| [productsSlice.ts](../src/store/productsSlice.ts) | Product items, data actions, and selector only |
| [useProducts.ts](../src/hooks/useProducts.ts) | Loading/errors/Retry, shared requests, memory cache, and guarded data commits |
| [store.ts](../src/store/store.ts) | Products registered without adding it to the persistence whitelist |
| [ProductsPage.tsx](../src/pages/ProductsPage.tsx) | Local catalogue UI and the single request trigger |
| [ProductsPage.css](../src/pages/ProductsPage.css) | Page-specific loading/error/empty layout if needed |
| [ProductCard.tsx](../src/components/productCard/ProductCard.tsx) and [its CSS](../src/components/productCard/ProductCard.css) | Only adjustments needed by real content and an approved image fallback |
| [products.test.mjs](../tests/products.test.mjs) | Six mapping/service tests and three API-cart integration tests; hook lifecycles checked in the browser |

There is no planned new cart service, store factory, global notice component,
generic request framework, or test framework.

## How the parts will communicate

```text
PersistGate finishes reading saved data
  -> Products mounts and selects the committed settings number
  -> useProducts owns request state and calls getProducts(limit, signal)
  -> productsApi.getProducts(limit, signal)
  -> shared Axios client -> GET /products?limit=...
  -> validate response -> map ApiProduct to Product
  -> service returns mapped data or rejects to the hook
  -> current hook result dispatches a data action -> reducer saves items
  -> selector supplies cards; hook loading/error controls request presentation

Signed-in Add to cart -> guarded local cart action
  -> read the current session's userId
  -> copy the mapped Product's compact snapshot into that user's cart
  -> selectors update quantities and totals
  -> redux-persist saves user-keyed carts through the agreed persistence flow
```

Account identity verification may still be running when this public products
request starts. Products does not wait for login verification. Add to cart
remains blocked until the session is resolved, as it is today.

Services send/map data. Thunks coordinate asynchronous work. Hooks own request
lifecycles and accept only current results; reducers update shared data.
Cart changes stay synchronous and local. Components display state and
dispatch user intentions. No Axios or
localStorage calls belong inside a reducer.

## Step 1 - Define and validate the product models

### Goal and files

Make the backend contract explicit without changing the existing application
Product or cart snapshot fields.

Add `ApiProduct` to [apiTypes.ts](../src/types/apiTypes.ts). It describes the
same required fields as the current Product, but remains a separate declaration:

```ts
type ApiProduct = {
  id: number;
  title: string;
  price: number;
  description: string;
  category: string;
  image: string;
  rating: { rate: number; count: number };
};
```

Do not define it as an alias for Product. Backend data and application data
are different responsibilities even when their fields currently match.

### How it is implemented

Step 1 adds the contract and agrees on the rules. The private runtime helpers
are added with their real service caller in Step 2, so this step does not leave
unused functions or empty scaffolding in the build.

1. Put those small private validation/mapping functions in `productsApi.ts`,
   following [authApi.ts](../src/services/api/authApi.ts).
2. Accept actual response values as `unknown`. An Axios type annotation alone
   must not make an unchecked server response look valid.
3. Reuse `isRecord`, `isPositiveInteger`, and `ResponseError` from
   [validation.ts](../src/services/validation.ts).
4. Check each required field using the rules below.
5. Map the checked value into a fresh Product, including a fresh rating object.
   Return only ID, title, price, description, category, image, and rate/count.
6. Do not round ratings, convert prices to formatted strings, or add quantities
   here. Those operations belong to display and cart behavior.

| Field | Check |
| --- | --- |
| ID | Positive safe integer |
| Title, description, category | String with nonblank content |
| Price | Finite number, zero or greater |
| Rating | Object with both required fields |
| Rating rate | Finite number from 0 to 5 |
| Rating count | Non-negative safe integer |
| Image | Structurally valid HTTP/HTTPS URL |

Use trimming to check whether text is blank, not to rewrite valid server text
unnecessarily. A URL being structurally valid does not prove its image loads.
Only catch the expected URL parsing error; do not hide unrelated failures.

### Focused checks and stopping point

- A complete response maps to the exact application field set.
- Extra response fields are not copied.
- Important malformed fields produce a ResponseError, not default values.
- A rate of 3.5 remains 3.5 in the mapped Product.

Keep mapping private unless a real second caller needs it. Test it through the
public service in Step 2 rather than exporting helpers only for tests.

- [x] Contract and validation rules approved.
- [x] ApiProduct added and type-checked; runtime mapping rules agreed.
- [x] No page/request wiring was added in Step 1; Step 6 later replaced samples.

## Step 2 - Add the mapped product list request

### Goal and public function

Implemented in [productsApi.ts](../src/services/api/productsApi.ts):

```ts
getProducts(limit: number, signal?: AbortSignal): Promise<Product[]>
```

### How it is implemented

1. Validate `limit` using the existing 10-20 integer rule. An invalid argument
   throws before an HTTP request is sent.
2. Call the existing `apiClient.get<unknown>('/products', ...)` with
   `params: { limit }` and the optional `signal`.
3. Require the response body to be an array.
4. Add the private validation/mapping functions designed in Step 1 and map every
   entry through them.
5. Check for duplicate product IDs. Apply the approved whole-response failure
   policy instead of silently dropping duplicate or malformed records.
6. Under the approved response-size rule, reject a list longer than `limit`.
   Do not use `.slice` to conceal a server limit problem.
7. Return the mapped list; propagate HTTP, timeout, abort, and mapping failures
   to the thunk.

`[]` is successful empty data. `null`, a non-array object, or an invalid record
is not. A valid result can contain fewer products than requested: the API's
limit is a maximum, not a promise that every request returns that many products.

The service does not dispatch Redux actions, navigate, display Alerts, or read
localStorage. This public endpoint needs no auth header or token interceptor.
No `/products/{id}` or `/carts` request is added for cart display.

### Concrete checks

[products.test.mjs](../tests/products.test.mjs) uses the synthetic Axios adapter
pattern already used by the auth/persistence tests and restores the adapter
after each test. No real API requests are made by these checks.

- Request path is `/products`, with numeric `params.limit` values 10, 15, and 20.
- Invalid limits send no request.
- Successful objects become mapped Products, without extra backend fields.
- Empty arrays remain successful empty arrays.
- Malformed bodies, invalid records, duplicate IDs, and an oversized response
  follow the approved error policy.
- An AbortSignal reaches Axios; errors are propagated, not replaced with `[]`.

- [x] Service and six focused tests pass.
- [x] Only mapped Product objects leave the service.
- [x] No live catalogue or Redux request state is connected yet.

The service accepts the browser's built-in optional AbortSignal and forwards it
to Axios. It does not create an AbortController or decide when to cancel.
Tests create a controller to check in-flight and already-aborted requests.
The products hook now supplies its signal; page-owned cancellation remains
future work.

**Verification at Steps 1-2 delivery:** lint and build passed. The full `npm test` run had 20 passing
tests out of 22, including all six products tests. Two existing auth/persistence
tests still expect an object-shaped settings state instead of the current
number. Those unrelated tests are unchanged. The existing large-bundle build
warning remains. No browser check is needed for this service-only change;
live request/UI acceptance remains pending.

## Step 3 - Prepare catalogue loading, error, and empty UI

**Presentation implemented in Step 3 and connected/checked in Step 6.**

Three private components live in [ProductsPage.tsx](../src/pages/ProductsPage.tsx):

- `ProductsLoading({ count })`: the existing responsive grid with the requested
  number of outlined MUI Skeleton cards and one "Loading products..." status.
  Decorative cards are hidden from assistive technology and have no controls.
- `ProductsError({ message, onRetry })`: a local error Alert and Retry button
  that calls the supplied callback.
- `ProductsEmpty()`: "No products are available right now."

Their styles stay in [ProductsPage.css](../src/pages/ProductsPage.css) inside
`@layer app`. Step 3 added no simulated state, preview switches, request
dispatches, or image-fallback changes. Step 6 now supplies live Redux values.

### Goal and files

Prepare the page-local UI for these states without simulated local state or
temporary preview controls. Connect it to real Redux request state in Step 6.
Keep this page-only UI beside [ProductsPage.tsx](../src/pages/ProductsPage.tsx)
and any page styling in [ProductsPage.css](../src/pages/ProductsPage.css);
do not place page-only components in the shared components folder.

| State | Visible result |
| --- | --- |
| Initial/replacement loading | MUI Skeleton cards in the existing responsive grid, only while the products API request is in progress |
| Request failed | Page-local MUI error Alert and Retry button |
| Successful empty list | "No products are available right now." |
| Successful non-empty list | Existing ProductCard catalogue grid |

### Presentation approach and Step 6 connection

1. Keep the page heading and existing grid.
2. Prepare loading cards using MUI Skeleton for the image and text regions.
   They are placeholders, not Product objects and not addable cart entries.
   Step 6 will show them only for an active products request, for both initial
   loading and replacement loading after a committed limit change.
3. Use one normal loading announcement rather than an Alert containing technical
   request/session messages. Placeholder children should not repeat it.
4. Put the Products error and Retry button inside ProductsPage, not App or a
   global saved-data notice.
5. Prepare the successful-empty message exactly as
   "No products are available right now."
6. Continue rendering the existing ProductCard for successful non-empty data.
7. Prepare presentation components with explicit props for the real request
   values and Retry callback. Do not add local loading/error/empty state,
   preview switches, or fake production responses. Step 6 supplies Redux
   values and connects Retry to the request flow. Until then, the current
   sample catalogue remains unchanged; it is not a request-failure fallback.

The approved replacement policy visually replaces old cards with Skeletons
while the new request is in progress. For example, changing the limit from
10 to 20 shows Skeletons until the new response arrives, not the previous ten
cards. Failure shows the local Alert/Retry, not an empty-success message or
sample fallback. Successful `[]` shows only the agreed empty message.

Use the existing grid rather than a new layout system. Keep styles in
`@layer app`; do not add a global wrapper or reusable component without reuse.

### Real-image preparation

Catalogue image dimensions are currently not constrained like cart images.
When real images are available, agree on a catalogue image area with
`object-fit: contain`, so unusually shaped images do not control card height.
Keep this rule scoped to the catalogue variant.

If approved, handle an image download failure locally in ProductCard with an
image-unavailable placeholder. Do not turn an otherwise valid product into a
list-request error, invent an image URL, or delete its saved cart snapshot.
Keep that failure state local to the displayed image and reset it when the
image URL changes, so a corrected/refetched image can load normally.

### Checks and stopping point

- Step 3 prepares presentation only; real request-driven acceptance remains
  pending until Step 6. Isolated component checks do not prove Redux integration.
- In Step 6, use intercepted API responses in browser checks (not application
  preview state) to check delayed loading, failure/Retry, empty, and normal
  responses at narrow/mobile, tablet, and desktop sizes.
- Check readable messages, usable Retry placement, and no horizontal overflow.
- Skeletons appear only during an active products request and have no
  functional Add to cart controls.
- Real product fields remain visible; do not introduce description truncation
  or a details page without discussing that design change.

- [x] Initial/replacement Skeletons, local Alert/Retry, exact empty message,
  and no temporary development state approved.
- [x] Page-local markup/styles prepared.
- [x] No temporary preview state/controls or new request framework added.
- [x] Live Redux/network integration and browser review completed in Step 6.

**Step 3 verification:** lint and build pass. Isolated browser checks rendered
the exported components with test props, outside the application/store, at
300, 390, 768, and 1280px. Both 10- and 20-card loading layouts had no horizontal
overflow, one status announcement, and no interactive controls. Retry called
its supplied callback; the exact empty message rendered without an Alert.
No application preview code or browser fixtures were saved.

At Step 3 delivery, the configured test run was 20/22 passing, with the same two existing
settings-object expectations described in Step 2. The large-bundle build warning
also remains. Skeleton visibility during real requests, replacement timing,
and real Retry requests were subsequently checked in Step 6.

## Step 4 - Validate restored settings before the first product request

**Settings prerequisites, persistence exclusion, and first-request behavior
verified across Steps 4-6.**

No application changes were needed for this step. The current settings reducer,
transforms, PersistGate placement, and persistence whitelist already provide
the required foundation. No duplicate state, adapter, or request trigger was added.

### What is already implemented

This step reuses 5.1.1 Step 7; it does not implement saved-data validation again.

- `settings` is the committed numeric limit.
- The settings reducer rejects invalid dispatched values.
- [restoreSettings](../src/store/persistence.ts) checks saved values separately.
- PersistGate finishes storage bootstrapping before mounting the routes.
- Admin owns only its local slider draft.

- No saved setting: use the existing default of 20.
- Valid saved setting: use that number for the first request.
- Invalid saved setting: automatically use/save 20 without a UI warning.
  Preserve the approved quiet recovery; do not add a reset button or clamping.
- Failed storage read/write: reuse the handling agreed in 5.1.1 Step 8; do not
  treat an unread value as confirmed missing data.

### Rules retained for Steps 5-6

1. In the future ProductsPage request effect, select the current numeric
   `state.settings`, as the existing Products/Admin pages do today.
2. Do not introduce a second editable limit in the products slice or read
   localStorage directly from ProductsPage.
3. Keep [store.ts](../src/store/store.ts)'s whitelist restricted to
   `auth`, `cart`, and `settings` when registering products.
4. Leave the existing transforms and storage key in place. Do not add another
   storage adapter, notice flag, migration, or writer for this feature.

Storage readiness and auth readiness are different. The first products request
waits for storage bootstrapping, but does not wait for the public user lookup
used to verify a saved session. The catalogue can load while Account restoration
is checking; cart actions remain guarded.

### Exact checks

- Saved 10 causes the first product request to use 10, not 20 followed by 10.
- Missing data uses 20. Invalid saved values recover to 20 without a UI warning.
- A delayed user lookup does not block the public product request.
- Changing products status/items does not add a products key to saved state.
- Controllers, promises, loading/error fields, and request IDs are not persisted.

Storage read/write/JSON exceptions are not covered by these shape checks.
Leave those tests and recovery behavior marked pending under 5.1.1 Step 8.

- [x] Existing numeric settings restoration retained and covered by tests.
- [x] Missing settings default to 20; invalid saved limits recover/save as 20;
  valid 10/15/20 values and valid updates are preserved; invalid updates throw.
- [x] PersistGate waits for storage; its restoration callback dispatches the
  user lookup without awaiting it. No change was needed.
- [x] Existing persistence whitelist remains auth/cart/settings only.
- [x] No duplicate settings state or restoration system added.
- [x] First request uses the restored limit and is not blocked by a delayed
  user lookup (Step 6).
- [x] After registering products, loading/succeeded/failed state changes do not
  save it or its request fields (Step 5 isolated browser check).

**Step 4 verification:** the existing auth/persistence tests now expect the
current numeric settings state instead of the former object. The settings test
also covers the missing-setting default and valid/invalid reducer updates.
All 22 configured tests, lint, and build pass. The existing large-bundle warning
remains. Documentation now describes settings as a number. No UI behavior
changed, so no additional browser check was needed for this test/documentation
step. Actual product-request timing is deliberately not claimed as verified.

## Step 5 - Add products Redux state and the loading thunk

**Historical implementation:** request fields, createAsyncThunk lifecycle
actions, and request-ID guards described in this step are replaced by the
[current hook-owned flow](#current-request-state-ownership).

**Implemented, registered, and tested. Step 6 now connects ProductsPage.**

### Goal and state

[productsSlice.ts](../src/store/productsSlice.ts) is registered in the existing
store. ProductsState lives with the shared product types:

```ts
type ProductsState = {
  items: Product[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  requestId: string | null;
  requestedLimit: number | null;
};
```

Initial state is empty items, idle status, and null error/request fields.
An empty idle list is not a successful empty response.

`requestedLimit` records which limit this request/result belongs to. It is not
another setting and cannot change the committed limit.

### Implemented thunk

Use Redux Toolkit's existing `createAsyncThunk` for `loadProducts(limit)`.
It supplies pending/fulfilled/rejected actions, a request ID, an AbortSignal,
and an abortable dispatch result. No additional package is needed.

Auth's plain thunk stays unchanged: its credentials should not enter action
metadata. Product limits are ordinary public request arguments, so the built-in
thunk removes boilerplate here. This choice was approved for Step 5.

The payload function:

1. Pass `limit` and the thunk's signal to `getProducts`.
2. Return only mapped Product arrays.
3. Convert real failures into a safe Products message using `rejectWithValue`,
   following the existing Axios/ResponseError distinction.
4. Keep cancellation distinct from a real failure so it is not displayed as a
   service-error Alert.

### Reducer transitions

| Action | State change |
| --- | --- |
| Pending | Clear items/error; set loading, current request ID, and requested limit |
| Current fulfilled | Store mapped items; set succeeded; clear error/request ID |
| Current real rejection | Set failed and a safe error; clear request ID |
| Current intentional abort | Return to idle without a failure Alert; clear request identity |
| Older fulfilled/rejected | Ignore it because its request ID no longer matches |

Keep request-ID guards from the first implementation, not as a later optional
patch. Never put controllers or promises in Redux state.

Selectors remain in the slice file and supply the page's items/request state.
Keep error formatting small and local; do not add a generic async-service layer.
`selectProductsState` returns the complete products state; `selectProducts`
returns its items. Neither creates derived copies. Intentional abort clears
both request ID and requested limit; ordinary failure retains the attempted
limit for the future page's error rendering.

### Focused tests and stopping point

- A request is loading before its adapter promise resolves.
- Non-empty and empty success both produce succeeded, with the correct items.
- HTTP/timeout/mapping failures produce a safe error, not successful empty data.
- A later request clears a previous error.
- Older success and failure cannot overwrite a newer result.
- An abort is not reported as a server failure.
- Existing auth/cart/settings tests still pass after registering products.

- [x] Products reducer/thunk/selectors added and tested.
- [x] Products remains outside persistence.
- [x] Step 5 did not switch catalogue UI; that change was completed in Step 6.

**Step 5 verification:** all 26 tests, lint, and build pass. Four added thunk
tests cover pending/replacement loading, mapped and empty success, safe errors
and retry, older success/failure, current cancellation, and older cancellation
while a newer request is loading.

An isolated browser check imported the real registered store and used a
synthetic Axios adapter. After loading, succeeded, and failed transitions,
flushed storage contained only auth/cart/settings plus Redux Persist metadata;
other slices were unchanged. The adapter and original storage were restored.
No application preview controls or automatic request triggers were added.
Existing Redux Persist lifecycle serializability warnings and the large-bundle
build warning remain. Real page requests and Skeleton/Retry wiring were then
completed in Step 6.

## Step 6 - Connect ProductsPage and the committed Admin limit

**Follow-up:** the single request effect now lives in `useProducts`, not the
page itself; the page reads hook loading/error and Redux-backed items. The
thunk-based sketch below records the earlier implementation, not the current hook.

**Implemented and browser-checked.**

### Prerequisites

Steps 1-5 are ready. The user confirmed that no saved sample carts need
preserving and explicitly approved switching without cleanup or migration.
Existing cart actions, IDs, snapshots, and persistence remain unchanged.

### One request trigger

ProductsPage uses products selectors and Step 3's UI, with one effect:

```ts
const limit = useAppSelector(state => state.settings);
const [retryCount, setRetryCount] = useState(0);

useEffect(() => {
  const request = dispatch(loadProducts(limit));
  return () => request.abort();
}, [dispatch, limit, retryCount]);
```

The sketch matches the implemented flow (`productLimit` is the current variable
name). `retryCount` is only a local signal for the same effect; it is not
persisted request/business state.

The Retry button increments that counter. The effect then reads the latest
committed limit and owns cleanup for the Retry request too. Do not dispatch a
second unmanaged request directly from the button.

### Page rendering rules

1. Loading for the current limit shows the prepared Skeletons only while its
   products API request is in progress.
2. Idle or a state belonging to a different `requestedLimit` must not display
   old-limit cards/errors or a successful-empty message. Keep the heading/grid
   shell until the effect starts the current request; do not simulate loading
   with local state or show Skeletons before a request is in progress.
3. Failed state for the current limit shows the local error and Retry.
4. Succeeded with no items shows the successful-empty message.
5. Succeeded with items renders the mapped Products directly.

Remove the sample import and `.slice(0, limit)` from the live path.
Do not fall back to mockProducts after a network error.

### Admin and navigation behavior

Under the approved page-owned trigger, Admin only commits the setting.
While Products is unmounted, slider changes cause no background product
request. Returning to Products requests the latest committed value.
No immediate background refetch from Admin was added.

Keep the existing draft/commit distinction and role checks. Guests and normal
users share the same catalogue setting but cannot dispatch valid Admin edits.
No product HTTP logic goes into AdminPage or a new global effect.

### Exact browser checks

- Direct Products visits and refresh request the validated committed limit.
- Admin draft dragging does not change the Redux limit; committing does.
- Returning from Admin requests 10, 15, or 20 through actual Axios parameters.
- Every rendered card matches a mapped response entry; no local slicing hides
  an oversized or incorrect response.
- For a test response with enough products, the requested limits give the
  expected counts. A legitimate smaller/empty response remains successful.
- Retry uses the latest setting, clears the old error, and uses the same cleanup.
- Public loading still works while saved identity verification is delayed.

React StrictMode may start an attempt, abort it during cleanup, and start a
replacement in development. Do not promise a single HTTP attempt in that mode;
verify finite work and the final current result instead.

- [x] Live page wiring and request scope approved.
- [x] Catalogue no longer reads sample data; mock data and unused sample SVGs removed.
- [x] Real limit parameters, request UI, Retry, and navigation verified.

**Step 6 verification:** all 26 tests, lint, and build pass. Browser checks used
controlled API responses to verify:

- Saved 10 is used immediately, including development StrictMode replay.
- Delayed requests show Skeletons without old cards or active cart buttons.
- HTTP failure shows local Alert/Retry without sample fallback; Retry clears
  the error, and successful `[]` shows the exact empty message.
- A smaller valid response renders only its returned entries.
- A delayed user lookup does not block public products; Add stays disabled
  until verification completes, without a global verification Alert.
- Guests still get the login dialog. Signed-in repeated additions store the
  mapped API snapshot, increase quantity to two, and total 39.98 for price 19.99.
- Admin's pointer drag changes the visible draft to 15 while Redux stays 10;
  release commits 15. No request occurs while Products is unmounted.
- Returning to Products sends limits 10/15/20 as appropriate; replacement
  loading shows 20 Skeletons, not the former ten cards. Refresh uses saved 15.
- Missing/invalid saved limits request and save 20 without warning UI.
- Leaving Products during loading aborts to idle without a failure message.
- API-backed cards fit at 300/390/768/1280px after responsive updates settle.

An unmocked browser request also returned ten real Fake Store API products;
their catalogue fit at the same widths. Test routes and original storage were
restored. No production fixtures were added. Existing bundle-size, persistence
lifecycle, and cart-selector warnings remain outside this step.

## Step 7 - Finish cancellation and stale-response handling

**Follow-up:** hooks now perform cancellation/current-result checks before data
dispatch. Older reducer lifecycle tests below are historical; browser checks
verify the current hook behavior.

**Complete: existing application behavior passed the remaining checks.
Only tests and documentation changed in this step.**

### What should already exist

Step 2 forwards the signal, Step 5 guards request IDs and handles aborts, and
Step 6 aborts the effect-owned request during cleanup. Do not build these twice.
This step finishes edge-case checks and fixes only demonstrated gaps.

### Cancellation chain

```text
Limit/retry change or leaving Products
  -> effect cleanup calls request.abort()
  -> thunk signal becomes aborted
  -> Axios stops the request
  -> rejected action is classified as intentional abort
  -> current request becomes idle, or an older request is ignored
```

Cancellation saves unnecessary work. Request IDs protect correctness even if
a transport finishes late or does not honor cancellation promptly.

Do not add a loading-only duplicate-request condition without proving that
StrictMode cleanup/replay still starts its replacement. An aborted request can
still look loading briefly before its rejection is reduced.

### Controlled ordering checks

In `tests/products.test.mjs`, hold adapter promises so completion order is
chosen by the test rather than timing:

1. Start A for limit 10.
2. Start B for limit 20.
3. Resolve B first; save its items/current limit.
4. Resolve A last; B's state must remain unchanged.
5. Repeat with A failing after B succeeds.
6. Abort a current request; it must not become a visible server error.
7. Abort an older request while a newer one is pending; it must not clear the
   newer request's loading state.

Browser-check leaving Products during loading, returning, Retry cleanup, and
development StrictMode replay. Separately verify real network failures still
show a Products error. Do not make cart clearing part of any request outcome.

- [x] Late success/failure and abort ordering verified.
- [x] No stuck loading, stale error, or StrictMode replacement dead end.
- [x] No controllers/promises in Redux or persistence.

### Delivered checks and result

The existing tests already covered older success/failure after newer success,
current abort returning to idle, and older abort during newer loading.
Two focused tests were added to [products.test.mjs](../tests/products.test.mjs):

- Old success or failure arriving while a newer request is still loading
  leaves that newer state unchanged; it can then finish successfully.
- Aborting and immediately starting the same limit, before the old abort
  rejection finishes, keeps the replacement loading. Late completion or
  failure from the old transport cannot overwrite its result.

Controlled browser checks used the actual application entry and observed
Axios signals outside Redux, without modifying application files:

- Development StrictMode started two attempts: the first signal was aborted,
  the replacement remained active and completed. No loading-only deduplication
  condition or additional request machinery was needed.
- Leaving Products during loading aborted its signal and returned to idle
  without an error. Returning started a fresh request and rendered its result.
- A late response from an abandoned request did not render stale products.
- An injected network failure showed the Products error and Retry, unlike
  intentional cancellation.
- Retry cleared the old error; leaving during Retry aborted that request.
  Returning again succeeded without stuck loading or stale errors.
- Cart snapshots stayed unchanged. Redux contained plain data, and flushed
  storage still contained only auth/cart/settings plus persistence metadata,
  not products or runtime request objects.

At Step 7 delivery, all 28 tests, lint, and build passed. Browser routes, request observation, and
original storage were cleaned up; no fixtures were saved in the application.
No demonstrated application bug required a code change. Existing bundle-size
and Redux Persist lifecycle warnings remain. Step 8 cart integration acceptance,
Step 9's combined scenarios, image decisions, storage failures, and deferred
keyboard/focus work are not marked complete by these cancellation checks.

## Step 8 - Connect actual products to the user-owned cart

**Complete: verified using clean API-only cart fixtures. Only tests and
documentation changed; no application-code fix was needed.**

### Agreed scope

Keep the existing API product IDs, user-specific cart structure, and local
actions. Legacy demo-cart collision handling is outside Step 8. Do not add
migration, cleanup, product-source identifiers, a new cart slice, service,
thunk, or identity system.

### What will concretely change

The existing ProductCard already dispatches:

```ts
addItem({ userId: session.user.id, product })
```

Step 6 changes where that `product` comes from: it is a mapped API Product.
This step checks that path and makes only necessary directly related changes.
It does not add another cart slice, thunk, service, or ID.

The existing reducer copies ID, title, category, image, and price and starts
quantity at one. It does not save description/rating in CartItem.
Repeated addition of the same genuine product ID increases quantity and keeps
the first stored snapshot; do not silently reprice or rewrite it on refetch.

### Behavior to preserve

- Guests get the existing Cancel/Log in dialog without a cart mutation.
- Unresolved session restoration and unavailable carts keep additions blocked.
- Signed-in writes target only the current stable user ID.
- Increase/decrease/remove remain synchronous local actions with owner guards.
- CartPage selects saved snapshots, not matching entries from products.items.
- Catalogue failures, limit changes, and product cancellation do not invalidate
  existing snapshots or derived totals.
- Unavailable saved carts show their error only on Cart and retain original
  values in `cart.recovery`, using implemented 5.1.1 Step 7.
- Actual storage exceptions remain 5.1.1 Step 8; this integration must not claim
  to have added their handling.

### Sample/API decision resolved before Step 6

The user confirmed that no saved sample carts need preserving. The samples were
only a temporary UI test before API products. The approved approach removes the
mock catalogue and keeps existing cart functionality, without cleanup, migration,
or source-distinct identities. No saved cart, quarantined value, auth, or setting
is deleted. This is not a general migration policy for future data changes.

### Focused checks

- Mapped API fields, not a matching mock, become the saved snapshot.
- Repeated add increases quantity without duplicating rows or rewriting price.
- Plus/minus, minus-at-one, remove, guest/cross-user rejection, and account
  switching retain existing behavior.
- Cart JSON contains compact snapshots/quantities, not whole API records.
- The runtime recovery wrapper is not written as part of valid saved cart data.
- No `/carts` or cart-related product-detail request occurs.
- Use clean API-only cart data; do not introduce legacy demo-cart collision handling.

- [x] Sample-data decision respected: no cart cleanup, migration, or ID changes.
- [x] Live additions and existing cart controls verified.
- [x] Snapshot independence, recovery metadata, and owner guards preserved.

### Delivered checks and result

Two tests were added in [products.test.mjs](../tests/products.test.mjs), using
the existing services, reducers, access middleware, and persistence transform:

- Fetch mapped API products, add the same ID repeatedly, refetch changed
  title/image/price, and add again. Quantity increases while the first compact
  snapshot remains unchanged. Saving/restoring preserves exactly the display
  fields and quantity; the runtime recovery wrapper is not saved.
- Start with API-only cart data and verify guest/cross-user mutation rejection,
  independent entries for the same API ID under two users, quantity controls,
  minus-at-one, deletion, and logout hiding rather than deleting the cart.
  Cart actions make no HTTP requests.

Browser verification started with empty carts and intercepted API responses;
every added item came through the product request and normal Add to cart UI.
It covered:

- Guest login dialog without a cart write, followed by real form/thunk flow
  against synthetic login/user responses.
- Repeated additions, plus/minus, minus-at-one removal, delete, and empty UI.
- Exact totals: three units at 19.99 plus two at 4.50 total 68.97.
- Refetching the same API ID with changed details does not rewrite an existing
  owner's snapshot or price when that owner adds it again.
- A -> B -> A login switching: B gets an independent snapshot of the same API
  ID; A still sees A's original quantity and price.
- Cart omits catalogue description/rating/Add to cart, uses the compact saved
  JSON shape, and fits at 390/1280px.
- Requests are limited to products, login, and user lookup. No `/carts` or
  cart-related product-detail request occurs.

All 30 tests, lint, and build pass, including the existing saved-cart recovery
and access tests. The new fixtures contain no legacy demo carts, and no
migration or data-cleanup behavior was added. Temporary browser routes were
removed and original storage restored after testing. Existing bundle-size
and persistence lifecycle warnings remain.

Step 9 below records the combined limit-change/failure/refresh journey.
Storage failures, image decisions, and deferred keyboard/focus work remain pending.

## Step 9 - Verify catalogue changes and saved-cart behavior together

### Goal

Prove that live catalogue requests do not change the already implemented cart
lifetime rules:

- Lowering the product limit changes only the catalogue, never existing carts.
- Product request failures do not erase cart snapshots or quantities.
- Logout hides the active cart but preserves its saved data and shared settings.
- Another user sees only their own local cart.
- Refresh/restart restores that user's saved snapshots and quantities.
- A new user starts with an empty cart, without importing a backend cart.

### Concrete combined scenario

1. Load 20 actual products and select one absent from the smaller 10-product
   response. Do not assume which ID is outside the limit without checking.
2. Sign in as user A and add it twice.
3. Record its saved fields, quantity, subtotal, and total.
4. Commit limit 10 as ID 1, then open Products and inspect the actual request.
5. Return to A's Cart: the hidden catalogue product must still appear with
   unchanged snapshot/quantity/total.
6. Fail a catalogue request; A's saved cart must still work on Cart.
7. Logout: Products becomes public and cart data stays saved.
8. Sign in as user B: B sees only B's entries.
9. Sign in as A again and refresh; verification restores A's original cart.

Use [calculateTotal](../src/services/currency.ts) and existing USD formatting.
It rounds unit prices into integer cents before summing quantities. Do not save
or independently update a cart total.

For an exact-money fixture, three items at $19.99 and two at $4.50 must total
$68.97. Assert the quantity/price calculation, not only the number of rows.

### Recovery and failure checks

- An invalid owner's cart stays unavailable after refresh/account switching;
  another valid owner's cart still works.
- An invalid saved collection, including raw `null`, remains retained rather
  than turning into a fabricated empty cart.
- A product-list error is shown on Products, not misreported as a cart failure.
- Normal saved-session verification has no global technical Alert.
- Storage exception scenarios stay pending until 5.1.1 Step 8 defines and
  implements them. Do not add a second writer or global notice as a shortcut.

- [x] Hidden-from-catalogue snapshots and exact totals verified.
- [x] Logout/account switching and verified refresh tested with live products.
- [x] Unavailable-cart retention and page-local errors preserved.
- [ ] Storage exception acceptance completed after its separate prerequisite.

### Implemented and checked

Step 9 is complete for the approved catalogue/cart verification scope. No
application change was needed. Storage exceptions remain a separate pending
5.1.1 Step 8 prerequisite, not a feature added or checked here.

One focused test in [products.test.mjs](../tests/products.test.mjs) combines
20/10-product responses, a product absent from the smaller response, unchanged
cart snapshots/quantities, the exact $68.97 fixture, a failed catalogue request,
compact save/restore, and logout preserving carts/settings.

Browser checks used real API 20- and 10-product datasets, with controlled
subsequent catalogue responses/failure and synthetic login/user responses:

- The difference between the two API lists identified product ID 11; its
  $109 snapshot at quantity 2 stayed at $218 after the limit changed to 10.
- User A -> admin -> A -> new B -> A preserved separate carts. New B started
  empty, then held only B's own item. Returning to A and refreshing restored
  A's verified session, original snapshot/quantity/total, and shared limit 10.
- The failed catalogue request showed a Products error without damaging Cart
  or misreporting a cart failure. No cart or product-detail request was needed.
- A saved owner entry with quantity 0 remained unavailable after refresh and
  account switching, while another owner's valid API snapshot stayed usable.
- A raw saved `null` collection remained `null` after refresh. Products showed
  no global cart Alert and disabled addition; Cart showed its local error,
  without fabricated empty-cart, total, or Buy UI.

A separate owned browser profile verified an actual browser process restart,
not only reload. After saving a real API product ID 11 at quantity 2 and limit
10, the browser process closed and a new process opened the same profile.
Direct `/cart` navigation performed user verification and restored the exact
snapshot and $218 total. Products state started idle and was absent from saved
data; no catalogue/cart/detail request was needed to display the saved cart.

All 31 tests, lint, and build pass. Temporary routes/storage were restored,
both owned browser processes closed, the temporary profile removed, and the
test server stopped. No migration, cleanup behavior, source IDs, new cart
infrastructure, or storage-failure handling was introduced. Existing bundle-size
and persistence/selector warnings remain; Step 10 and deferred work stay open.

## Step 10 - Final browser acceptance and documentation

### Commands and evidence

Run focused native Node tests after each behavior is added. Use the existing
runner and synthetic Axios adapters; do not install another framework.
Finish implementation work with `npm test`, `npm run lint`, and `npm run build`.

Then use real API reads for normal catalogue content and controlled browser
routes for failure, delay, empty, and image-error cases. Record actual results,
not just that a command or screenshot ran.

### Acceptance matrix

| Scenario | Required result |
| --- | --- |
| Saved limit 10 | First products request uses 10; no preliminary default-20 request |
| Invalid saved limit | 20 is used/saved without a UI warning |
| Empty successful response | Empty-catalogue message, not an error |
| HTTP/timeout/mapping failure | Local Products error and working Retry; no sample fallback |
| Older response/failure | Cannot replace the current request/result |
| Intentional cancellation | No service-error Alert or stuck loading |
| Delayed saved-user verification | Public products can load; cart actions remain blocked |
| Guest Add to cart | Existing dialog; Cancel makes no change; Log in opens Account |
| Valid user addition | Correct mapped snapshot stored only in that owner's cart |
| Product outside a later limit | Saved cart snapshot, quantity, and total stay unchanged |
| Invalid saved cart | Cart-local error; original invalid values remain saved |
| Non-admin setting change | Route/action guards still reject it |
| Rating thresholds | 3.4 shows 3 stars and 3.5 shows 4; numeric rates remain unchanged |

### Responsive and real-content checks

- Check narrow/mobile, tablet, desktop, and both sides of the menu breakpoint.
- Use real long titles/descriptions and varied image proportions.
- Keep catalogue cards vertical and cart container-query layouts intact.
- Constrain catalogue images without stretching/cropping product content.
- If approved, a failed image shows the agreed placeholder without breaking
  the whole product list or saved cart.
- Check rating/count rows, prices, buttons, and no horizontal overflow.
- Resize with the mobile drawer open and confirm backdrop/scroll-lock cleanup.

Keyboard/focus polish remains explicitly deferred by the user. Do not silently
reopen it or mark it verified. If separately approved, add the relevant Retry,
dialog, and cart-control focus checks to the later acceptance scope.

### Documentation and cleanup

Update the [roadmap](IMPLEMENTATION_PHASES.md), [overview](PROJECT_OVERVIEW.md),
[architecture](ARCHITECTURE.md), and [README](../README.md) after implementation.
Mark individual delivered steps and their checks, not the entire phase after
its first successful response.

Restore synthetic browser routes/storage and stop
owned test helpers. Keep real credentials/tokens out of source, fixtures, and
logs. Synthetic test identities are not evidence of production authentication.

- [x] Product-specific tests, lint, and build pass.
- [x] Network/state/interaction and responsive acceptance recorded.
- [x] Temporary test setup cleaned up.
- [x] Current source and docs agree on delivered versus pending work.
- [x] Pending storage failures, resolved image decisions, and deferred
  keyboard/focus work remain explicit wherever applicable.

### Implemented and checked

The approved Step 10 scope is complete. Changes are limited to
[ProductCard](../src/components/productCard/ProductCard.tsx) and
[its CSS](../src/components/productCard/ProductCard.css), plus documentation:

- Catalogue images use a bounded area and `object-fit: contain`. Existing
  cart image/container-query layouts remain intact.
- A failed image URL is tracked only in component state. HTTP image failures
  and invalid image contents show Image unavailable in the same image area.
  Neither the Product nor its saved CartItem URL is rewritten.
- Loaded images use the product title as alternative text; the placeholder
  identifies the unavailable product image. This is not a full accessibility pass.
- A real API description containing a long unbroken phrase was clipped at
  300px. Details now allow wrapping and shrinking instead of hiding that text.

All 31 existing native tests, `npm run lint`, and `npm run build` pass.
No new dependency, test framework, service, Redux state, or persistence writer
was added. Image/rating/layout checks below ran in the browser, not as new
native tests.

Final browser evidence:

| Check | Result |
| --- | --- |
| Production build with real API content | All 20 products and images load; catalogue cards remain vertical |
| Catalogue widths | 300/390/599/600/768/899/900/1280/1600px, without page or card horizontal overflow |
| Navigation breakpoint | An open mobile drawer disappears on desktop; backdrop/scroll lock clear; returning to mobile leaves it closed |
| Saved limits | Saved 10 requests 10 first; invalid 99 requests and saves 20 without a warning Alert |
| Request errors | HTTP 503, network failure, malformed product data, and an actual roughly 10-second Axios timeout show local errors; Retry succeeds for each |
| Empty result | Exact agreed empty text, without cards, Skeletons, or an error |
| Guest dialog | Cancel leaves the cart unchanged; Log in opens Account |
| Delayed verification | Public products render, additions stay disabled, and unverified identity/cart links stay hidden until lookup succeeds |
| Image failures | HTTP 404 and invalid image contents show placeholders in catalogue and cart; products and cart controls remain usable |
| Later valid image response | Previously failed product IDs display their new valid images |
| Ratings | 3.4 renders 3 filled stars and numeric 3.4; 3.5 renders 4 and numeric 3.5 |
| Cart widths | 300/390/599/600/768/899/900/1280px, with stacking/rows determined by cart container width and no card overflow |
| Money and controls | 3 x $19.99 + 2 x $4.50 = $68.97; plus/minus, minus-at-one, deletion, and empty cart work despite failed images |
| Saved image data | Original failed URLs and quantities are retained in compact snapshots |
| Invalid owner cart | Original quantity 0 remains saved after refresh; Products has no global cart Alert, Cart owns the error, and another valid owner works |
| Non-admin | Admin page and direct settings dispatch are rejected; limit stays unchanged |
| Admin slider | Pointer dragging changes only the draft; release commits/saves 20 without an Admin background request |
| Replacement/cancellation | Returning to Products shows 20 Skeletons rather than old cards; leaving aborts to idle without error; returning loads current data, not an abandoned result |
| Request boundaries | No cart or product-detail request is needed |

The six native thunk lifecycle/ordering/cancellation tests and Step 7 browser
signal checks also remain passing evidence for stale success/failure protection.
Step 9's combined real-limit, account-switching, refresh, raw-invalid-collection,
and genuine browser process restart evidence remains applicable; image changes
do not alter those state/persistence boundaries.

The production placeholder was also visually checked on mobile. Synthetic
routes/storage were restored, the shared page returned to about:blank, and
owned development/preview helpers stopped. The unrelated existing server on
another port was left untouched.

Existing bundle-size, persistence lifecycle, and empty-cart selector warnings
remain. Production hosting was not deployed or verified. Storage exceptions
remain 5.1.1 Step 8; keyboard/focus and broader accessibility work stay deferred.
This completes the agreed products/cart step, not every future project phase.

## Suggested approval order

1. Approve Step 1's contract/validation policy and implement that small boundary.
2. Add/test the Step 2 service without connecting live UI.
3. Review Step 3's loading/error/empty presentation.
4. Reuse Step 4's existing persistence behavior and confirm first-request rules.
5. Add/test Step 5's products state and thunk.
6. Resolve sample/API identity and request-scope decisions before Step 6.
7. Connect Step 6; finish Step 7's cancellation/ordering checks.
8. Verify the existing local cart against live products in Steps 8/9.
9. Finish Step 10's agreed acceptance and documentation.

The UI-first sequence means request-state presentation is reviewed before live
page wiring. Preparing models/services first does not authorize replacing the
working UI. 5.1.1 Step 8 remains a separate storage-failure prerequisite, not
another hidden implementation task inside this plan.

Before each part, review the current source and explain the exact scope.
Do not implement the next part automatically because it appears here.

## Not included

Search, filters, pagination, product editing, backend cart requests, checkout/payments, backend role
enforcement, a custom backend, cross-device saving, and new persistence or
service frameworks. Buy remains an enabled placeholder without checkout.
