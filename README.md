# Happy Marketplace

A mobile-first marketplace demo built with React, TypeScript, Vite, and Material UI.
The project is being developed UI-first, with Redux powering cart behavior and
the product-limit setting. Axios services provide products and demo login/users requests
using [Fake Store API](https://fakestoreapi.com/). The Account form now uses
Redux's sign-in thunk.

**5.1.1 Steps 1-5** provide types, token helpers, mapped Axios requests,
Redux login/logout, the ID 1 admin selector, and real Account form submission.
**Step 6A** adds role-aware menus, username display, Logout, protected
routes/actions, and the guest login dialog.
Read the [implemented steps](docs/PHASE_5_1_FEATURE_PLAN.md) and
[completed Step 7 notes](docs/PHASE_5_1_STEP_7_PLAN.md). See the
[future login steps](docs/PHASE_5_1_FUTURE_STEPS.md) for what comes later.

## Current progress

- MUI theme, plain CSS, and CSS cascade layers configured.
- Responsive header, logo, mobile/desktop navigation, and shared page layout.
- React Router navigation for Products, Cart, Admin, and Account, including
  direct URLs, browser history, active links, and a Page not found screen.
- Shared ProductCard with catalogue/cart variants and a responsive API-backed
  catalogue. Cart cards stack in narrow containers and
  use a side-by-side layout in wider containers. Catalogue images fit without
  cropping; failed images show a local placeholder without changing saved URLs.
- Account form using React Hook Form for required-field validation, with a
  password visibility toggle, real login, disabled pending controls, safe errors,
  field clearing, and a session-based Products redirect.
- Redux cart with one product per row, quantity controls, deletion, subtotals,
  and a full USD total.
- Admin slider controlling 10-20 visible products, saved by redux-persist in
  local storage and restored before rendering. The default is 20.
- ProductsPage requests the committed limit on mount/return, with loading
  Skeletons, local error/Retry, and a successful-empty message. Requests cancel
  on cleanup; stale responses cannot overwrite newer results. No sample fallback
  or Admin background request is used.

Guests cannot open or change Cart; Add to cart opens a Cancel/Log in dialog.
Each signed-in account has its own local cart, keyed by user ID. Logout hides
it without deleting it. Guest and cross-user mutations are rejected.
Redux-persist saves only the session, user carts, and shared limit. Current-format
transforms check saved data; session restoration verifies the user before
protected access. Account handles restoration failures with Retry or Sign in;
normal verification has no alert. Invalid carts stay saved but unavailable, with
an error only on Cart. Invalid saved limits automatically reset to 20 without a UI warning.
Form fields and temporary auth fields are not persisted.
Buy has no checkout action. Only ID 1 can open Admin or change the shared limit.
Step 7 includes verified browser process restart and combined desktop/mobile checks.
Products/cart Step 9 also verifies hidden catalogue snapshots, request failures,
account switching, refresh/restart, and retained invalid cart data together.
Products/cart Step 10 completes the approved image handling and browser
acceptance, including rating thresholds and real-content responsive checks.
Keyboard/focus and broader accessibility work remain deferred. Storage failure
handling and production-host verification are still pending.

There are no cart API requests or separate cart IDs. Products, login, and user
lookup use the API.
Settings stay shared across accounts in this
browser; login lasts until Logout.
Detailed progress and remaining requirements are tracked in the
[implementation phases](docs/IMPLEMENTATION_PHASES.md).

## Run locally

Install Node.js and npm compatible with the project's Vite version, then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite.
If dependencies change while Vite is running, restart the development server.

## Routes and hosting

- `/products`, `/cart`, `/admin`, `/account`.
- `/` redirects to `/products`; unknown URLs show Page not found.

For production, configure the host to serve `index.html` for application paths,
without rewriting real asset requests. This lets direct links and refresh work.
Cart requires login; Admin requires user ID 1. Guest navigation says Login,
while the URL remains `/account`. Logout returns to Products.

## Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run lint` | Check TypeScript/TSX with ESLint |
| `npm test` | Run focused auth/cart/persistence/products tests with Node's built-in runner |
| `npm run build` | Type-check and create a production build |
| `npm run preview` | Serve the production build locally after building |

All 31 tests pass using synthetic fixtures; no extra test framework is installed.
Lint/build pass. Step 6 browser checks cover request UI, limits, and unchanged
cart behavior; an unmocked products request also succeeds.
Step 7 additionally checks cancellation, late results, Retry cleanup, and
development StrictMode replacement without changing application behavior.
Step 8 verifies clean API-only cart additions, controls, snapshot preservation,
compact saving, and account separation without migration or new cart infrastructure.
Step 9 combines limit changes, failures, account switching, refresh, a real
isolated browser process restart, and invalid-data retention. No application
change was needed for Steps 8-9.
Step 10 checks the production build with all 20 real products, local errors and
Retry (including an actual timeout), image failures, rating rounding, cart
controls, Admin boundaries, responsive layouts, and drawer cleanup.
Existing bundle-size and persistence/selector warnings remain.

## Project documentation

- [Project overview](docs/PROJECT_OVERVIEW.md): requirements, scope, and open decisions.
- [Architecture](docs/ARCHITECTURE.md): current structure, state ownership,
  service boundaries, and responsive design guidance.
- [Implementation phases](docs/IMPLEMENTATION_PHASES.md): completed work,
  remaining steps, and acceptance criteria.
- [Products/cart plan](docs/PHASE_5_1_2_PRODUCTS_CART_PLAN.md): delivered Steps 1-10,
  verification details, and remaining work.
- [Agent instructions](AGENTS.md): required context and plan-before-implementation workflow.
