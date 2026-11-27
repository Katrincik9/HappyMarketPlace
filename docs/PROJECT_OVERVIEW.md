# Happy Marketplace

## Purpose and Scope

Happy Marketplace is a learning/demo online marketplace. It lets users browse
products, sign in, manage a personal cart, and lets the demo admin control how
many products are shown. Fake Store API provides the product and authentication
services; this project does not have its own backend.

The mobile design reference is inspiration, not a design to copy:
[design reference](https://docs.google.com/drawings/d/1AScz1Mx2setqWXdq_Jr9wpyqDpEbpkhd0V_rYl_YWxc/edit).
The interface should also provide thoughtfully designed tablet and desktop
layouts, with a larger logo on wider screens.

See [Architecture](ARCHITECTURE.md) for how the application is organized and
[Implementation Phases](IMPLEMENTATION_PHASES.md) for progress and next steps.
The root [AGENTS.md](../AGENTS.md) contains project working instructions.

## Technology and Design Requirements

- React with TypeScript, built with Vite.
- Use the repository's ESLint configuration.
- Use Redux with Redux Thunk for asynchronous workflows.
- Use Axios for API requests and React Router for page navigation.
- Use Material UI extensively and customize its primary and secondary theme
  colors.
- Use plain CSS; do not add a CSS preprocessor.
- Start with a mobile layout and extend it for tablet and desktop. Keep the
  reference design as inspiration rather than copying it.
- Use MUI's CSS cascade layers so application styles can override component
  styles predictably.

## Functional Requirements

### Products

- Load products from `https://fakestoreapi.com/products`.
- Show each product's title, price in USD, description, category, image, rating
  number, and stars.
- Keep the displayed rating number exact and round stars to the nearest whole
  star: 3.4 shows 3; 3.5 shows 4.
- Signed-in users can add products to their cart. Guests who select Add to cart
  are prompted to sign in, and their cart is not changed.

### Cart

- Show the signed-in user's products with the image, category, title, unit
  price, quantity, and subtotal. Omit catalogue-only description and rating.
- Show the cart total and provide controls to increase, decrease, or remove an
  item. Decreasing an item at quantity one removes it.
- Repeatedly adding a product increases its quantity.
- Provide a Buy button; checkout is not part of this demo.
- Keep each user's cart separate and available when they sign in again. Guests
  cannot view or change a cart.

### Login and Logout

- Accept a username and password using Fake Store API's login endpoint:
  `POST https://fakestoreapi.com/auth/login`.
- Show a profile menu with the username and, when available, the user's first
  and last name from the API, with each name's first letter capitalized.
  Include Logout in the profile menu on desktop;
  show the avatar, name, and username in the mobile navigation drawer. If the
  API omits either name part, show the username without failing login.
- Keep a signed-in session across refreshes by verifying the saved login before
  restoring the user's identity and cart.
- Logout returns the app to its guest state without deleting the user's saved
  cart.
- Never save passwords. This demo login is not production-grade security.

### Admin

- User ID 1 is the demo admin. Admin-only access must be restricted to this
  account.
- Show the Admin link in the desktop profile menu and in the mobile drawer.
- Provide a product-limit control for integers from 10 to 20.
- Save the selected limit in the browser and request
  `/products?limit=<value>` using it.
- The limit is shared across accounts in the same browser.

## Current Status

**Implemented:** Core product browsing, login/session restoration, logout,
per-user carts, protected navigation, and the admin product limit.

**Pending:** Final cross-feature and production-host verification, a broader
keyboard/focus and accessibility review, and remaining storage-failure
acceptance. See [Implementation Phases](IMPLEMENTATION_PHASES.md) for details.

## Out of Scope

Real payments and order processing, user registration, product management,
building a custom backend, search and filters, and synchronizing carts between
devices.

## Next Steps

Use [Implementation Phases](IMPLEMENTATION_PHASES.md) for the current progress,
open items, and prerequisites for future work.
