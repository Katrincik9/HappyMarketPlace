# Architecture

## Architectural Concept

The main workflows use different paths through the UI, state, and services:

```text
Authentication
React UI -> AuthProvider (controls/status via Context) -> auth thunk
                                                       -> API services -> Fake Store API
                                                       -> storage services -> localStorage
                                                       -> Redux actions

Product fetching
React UI -> useProducts -> products API service -> Fake Store API
              |-> Redux action with received products

Cart mutations
React UI -> Redux cart action -> access middleware -> reducer updates Redux
                                  |                  -> then saves via cart storage -> localStorage
                                  +-- checks user and cart ownership

Shared Redux state updates
Redux action -> reducers -> Redux store -> selectors -> React UI

Product-limit persistence (separate from the workflows above)
Redux Persist <-> localStorage (product limit only)
```

React renders the interface and dispatches user actions. Context exposes
`AuthProvider`'s authentication controls and status to React components; it is
not a separate application-state layer. Authentication thunks coordinate API
and storage calls before dispatching verified user/cart updates. Product
fetching is managed by `useProducts`, while cart middleware checks access and
synchronizes accepted cart changes to storage. Reducers update Redux state,
which components read through selectors. Redux Persist separately saves and
restores only the product limit.

## Project Structure

```text
src/
  App.tsx
  main.tsx
  theme.ts
  routes/
    AppRoutes.tsx
  components/
    header/
    productCard/
  pages/
    AdminPage.tsx
    CartPage.tsx
    LoginPage.tsx
    ProductsPage.tsx
  context/
    AuthProvider.tsx
    authContext.ts
  hooks/
    useNavigation.ts
    useProducts.ts
    useStore.ts
  store/
    authSlice.ts
    authThunks.ts
    cartSlice.ts
    productsSlice.ts
    settingsSlice.ts
    accessMiddleware.ts
    persistence.ts
    store.ts
  services/
    api/
    cartStorage.ts
    tokenDecoder.ts
    tokenStorage.ts
    validation.ts
  types/
  constants/
```

- `main.tsx` sets up the theme, Redux, saved-settings gate, authentication
  provider, and browser router. 
- `App.tsx` provides the shared layout;
- `routes/` defines URLs, pages, redirects, and route protection.
- `pages/` contains route-level screens; `components/` contains reusable
  interface parts. `theme.ts` defines the shared Material UI theme.
- `context/` exposes the authentication provider and its typed context.
  `hooks/` contains shared Redux access and page/menu request behavior.
- `store/` configures Redux and contains state slices, authentication thunks,
  access checks, and settings persistence.
- `services/api/` contains the shared Axios client and endpoint functions.
  Other services handle token/cart storage and validation.
- `types/` defines shared application and API types. `constants/` contains
  shared navigation and product-limit values.

## URL Routes

React Router's `BrowserRouter` maps browser URLs to pages. Links change the URL
without reloading the application, and direct URLs can open their matching page.

| URL | Result |
| --- | --- |
| `/` | Redirects to `/products` |
| `/products` | Product catalogue |
| `/cart` | Cart for a signed-in user |
| `/admin` | Admin page for the demo admin |
| `/account` | Login page |
| Any other URL | Not-found page |

Cart and Admin routes check access before showing their pages. Hosting must
return the application entry page for app URLs so direct links and refresh work.

## State Management

Each kind of state has one owner:

| Owner | Data owned |
| --- | --- |
| Redux | Verified user identity, user's active cart, fetched products, and committed product limit |
| React Context | Authentication status, errors, and login/logout operations |
| Component state | Temporary interface state, such as form input and navigation drawer |
| localStorage | Saved authentication token and a separate cart for each user |
| Redux Persist | Product limit |
| React Router | Current URL, navigation, and browser history |

The admin role is derived from the verified user's ID. Cart totals are derived
from cart items rather than stored separately.

## API Communication and Data Validation

The API services use a shared Axios client to contact Fake Store API. The
authentication service validates the login response token and user response.
`getUserFromToken` reads the identity needed to request that user; `getUserDetails`
checks the returned ID and username against the token identity before the user
can become active in the application.

The products service requests the catalogue with the selected limit. API
responses are treated as unknown data and checked for the expected product
fields, valid values, unique IDs, and a result size within the requested limit.
Invalid responses produce an error for the caller to handle.

## UI Structure and Navigation

Material UI supplies interface components and the shared theme. React Router
handles links, browser history, and route selection. Protected routes and
matching action checks restrict Cart to signed-in users and Admin to the
configured demo admin.

The interface is responsive and mobile-first: compact navigation is used on
smaller screens, with expanded navigation and layout as space increases.
Component styles stay with their components, and page-level styles stay with
their pages.

## Persistence and Access Control

On refresh, Redux Persist restores the product limit. The authentication
provider reads the token from its separate localStorage key and verifies its
identity with the API. Only after verification succeeds does the app load that
user's validated cart from their user-specific key and place the verified user
and active cart in Redux together. Products are fetched by the products hook;
they are not persisted.

Cart middleware checks that a user is signed in and that each cart action
targets the active user's cart. After an accepted change, it saves the cart to
that user's key. Route guards protect Cart from guests and Admin from
non-admin users; middleware also restricts product-limit changes to the admin.
Logout removes the token and clears the active user and cart from Redux, while
leaving saved carts and the product limit intact.

These client-side checks support the demo experience; they are not a substitute
for authorization enforced by a production backend.
