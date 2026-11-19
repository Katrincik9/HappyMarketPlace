# Fake Store API Route Reference

This document describes the REST API implemented by
[`keikaavousi/fake-store-api`](https://github.com/keikaavousi/fake-store-api).
The public base URL is `https://fakestoreapi.com`.

All request and response bodies are JSON. No route requires authentication, and
the login token is not used by any other route.

## Common behavior

- Successful requests return HTTP `200` unless noted otherwise.
- Collection responses are JSON arrays.
- A lookup for an unknown ID returns JSON `null` with HTTP `200`.
- `limit` is numeric. A missing, zero, negative, or nonnumeric value does not
  constrain the result in a predictable, documented way; send a positive
  integer.
- `sort=desc` sorts by `id` descending. Any other value, including omitted
  `sort`, sorts ascending.
- `POST`, `PUT`, and `PATCH` simulate writes: they echo a response but do not
  persist data. `DELETE` returns the existing object but does not remove it.

## Resource schemas

### Product

```json
{
  "id": 1,
  "title": "Product title",
  "price": 109.95,
  "description": "Product description",
  "category": "men's clothing",
  "image": "https://example.com/image.jpg"
}
```

Some product records returned by the public API may also include:

```json
{
  "rating": {
    "rate": 3.9,
    "count": 120
  }
}
```

### Cart

```json
{
  "id": 1,
  "userId": 1,
  "date": "2020-03-02T00:00:00.000Z",
  "products": [
    {
      "productId": 1,
      "quantity": 2
    }
  ]
}
```

### User

```json
{
  "id": 1,
  "email": "john@example.com",
  "username": "johnd",
  "password": "example-password",
  "name": {
    "firstname": "John",
    "lastname": "Doe"
  },
  "address": {
    "city": "Kilcoole",
    "street": "7835 New Road",
    "number": 3,
    "zipcode": "12926-3874",
    "geolocation": {
      "lat": "-37.3159",
      "long": "81.1496"
    }
  },
  "phone": "1-570-236-7033"
}
```

## Products

### `GET /products`

Returns all products.

**Query parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `limit` | positive integer | No | Maximum number of products to return. |
| `sort` | `asc` or `desc` | No | Sort by `id`; defaults to ascending. |

**Request body:** none

**Response:** `Product[]`

```json
[
  {
    "id": 1,
    "title": "Product title",
    "price": 109.95,
    "description": "Product description",
    "category": "men's clothing",
    "image": "https://example.com/image.jpg"
  }
]
```

### `GET /products/{id}`

Returns one product.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | Product ID. |

**Request body:** none

**Response:** `Product | null`

### `GET /products/categories`

Returns all distinct product category names.

**Parameters:** none

**Request body:** none

**Response:** `string[]`

```json
[
  "electronics",
  "jewelery",
  "men's clothing",
  "women's clothing"
]
```

### `GET /products/category/{category}`

Returns products in a category.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `category` | string | Yes | Exact category name; URL-encode spaces and apostrophes. |

**Query parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `limit` | positive integer | No | Maximum number of products to return. |
| `sort` | `asc` or `desc` | No | Sort by `id`; defaults to ascending. |

**Request body:** none

**Response:** `Product[]`

### `POST /products`

Simulates adding a product. The data is not persisted.

**Parameters:** none

**Request body**

```json
{
  "title": "Test product",
  "price": 13.5,
  "description": "Product description",
  "image": "https://example.com/product.jpg",
  "category": "electronics"
}
```

| Field | Type | Required by schema | Description |
| --- | --- | --- | --- |
| `title` | string | Yes | Product name. |
| `price` | number | Yes | Product price. |
| `description` | string | No | Product description. |
| `image` | string | No | Product image URL. |
| `category` | string | No | Category name. |

**Response:** the submitted product plus a generated `id`.

```json
{
  "id": 21,
  "title": "Test product",
  "price": 13.5,
  "description": "Product description",
  "image": "https://example.com/product.jpg",
  "category": "electronics"
}
```

> The checked-in implementation currently returns ID `21`. Older examples may
> show `31`.

### `PUT /products/{id}`

Simulates replacing a product. The data is not persisted.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | Product ID. |

**Request body:** the same fields documented for `POST /products`.

**Response:** the submitted fields plus the path `id`.

### `PATCH /products/{id}`

Uses the same handler as `PUT`, so it echoes the body fields rather than
performing a merge against stored data. The data is not persisted.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | Product ID. |

**Request body:** any subset of the `POST /products` fields.

**Response:** the submitted fields plus the path `id`. Omitted fields are not
included in the response.

### `DELETE /products/{id}`

Simulates deleting a product. The stored product is not removed.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | Product ID. |

**Request body:** none

**Response:** the existing `Product`, or `null` when the ID is not found.

## Carts

### `GET /carts`

Returns carts, optionally filtered to a date range.

**Query parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `limit` | positive integer | No | Maximum number of carts to return. |
| `sort` | `asc` or `desc` | No | Sort by `id`; defaults to ascending. |
| `startdate` | date | No | Inclusive lower date boundary. Defaults to 1970-01-01. |
| `enddate` | date | No | Exclusive upper date boundary. Defaults to the current time. |

Use an ISO 8601 value such as `2020-01-01` or
`2020-01-01T00:00:00.000Z` for date parameters.

**Request body:** none

**Response:** `Cart[]`

### `GET /carts/{id}`

Returns one cart.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | Cart ID. |

**Request body:** none

**Response:** `Cart | null`

### `GET /carts/user/{userId}`

Returns all carts owned by a user, optionally filtered by date.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `userId` | integer | Yes | User ID. |

**Query parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `startdate` | date | No | Inclusive lower date boundary. |
| `enddate` | date | No | Exclusive upper date boundary. |

**Request body:** none

**Response:** `Cart[]`

### `POST /carts`

Simulates adding a cart. The data is not persisted.

**Parameters:** none

**Request body**

```json
{
  "userId": 5,
  "date": "2020-02-03T00:00:00.000Z",
  "products": [
    {
      "productId": 5,
      "quantity": 1
    },
    {
      "productId": 1,
      "quantity": 5
    }
  ]
}
```

| Field | Type | Required by schema | Description |
| --- | --- | --- | --- |
| `userId` | number | Yes | Owner's user ID. |
| `date` | date string | Yes | Cart date. |
| `products` | object array | Yes | Cart line items. |
| `products[].productId` | number | Yes | Product ID. |
| `products[].quantity` | number | Yes | Product quantity. |

**Response:** the submitted cart plus a generated `id`.

```json
{
  "id": 11,
  "userId": 5,
  "date": "2020-02-03T00:00:00.000Z",
  "products": [
    {
      "productId": 5,
      "quantity": 1
    }
  ]
}
```

> The checked-in implementation currently returns ID `11`. Older examples may
> show `21`.

### `PUT /carts/{id}`

Simulates replacing a cart. The data is not persisted.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | Cart ID. |

**Request body:** the same fields documented for `POST /carts`.

**Response:** the submitted fields plus the path `id`.

### `PATCH /carts/{id}`

Uses the same echo-only handler as `PUT`; it does not merge with stored data.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | Cart ID. |

**Request body:** any subset of the `POST /carts` fields.

**Response:** the submitted fields plus the path `id`.

### `DELETE /carts/{id}`

Simulates deleting a cart. The stored cart is not removed.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | Cart ID. |

**Request body:** none

**Response:** the existing `Cart`, or `null` when the ID is not found.

## Users

### `GET /users`

Returns all users.

**Query parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `limit` | positive integer | No | Maximum number of users to return. |
| `sort` | `asc` or `desc` | No | Sort by `id`; defaults to ascending. |

**Request body:** none

**Response:** `User[]`

### `GET /users/{id}`

Returns one user.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | User ID. |

**Request body:** none

**Response:** `User | null`

### `POST /users`

Simulates adding a user. The data is not persisted.

**Parameters:** none

**Request body**

```json
{
  "email": "john@example.com",
  "username": "johnd",
  "password": "example-password",
  "firstname": "John",
  "lastname": "Doe",
  "address": {
    "city": "Kilcoole",
    "street": "7835 New Road",
    "geolocation": {
      "lat": "-37.3159",
      "long": "81.1496"
    }
  },
  "number": 3,
  "zipcode": "12926-3874",
  "phone": "1-570-236-7033"
}
```

| Field | Type | Required by schema | Description |
| --- | --- | --- | --- |
| `email` | string | Yes | Email address. |
| `username` | string | Yes | Login username. |
| `password` | string | Yes | Login password. |
| `firstname` | string | Yes | First name. |
| `lastname` | string | Yes | Last name. |
| `address.city` | string | No | City. |
| `address.street` | string | No | Street. |
| `number` | number | No | Address number. |
| `zipcode` | string | No | Postal code. |
| `address.geolocation.lat` | string | No | Latitude. |
| `address.geolocation.long` | string | No | Longitude. |
| `phone` | string | No | Phone number. |

The response is shaped as a `User`: `firstname` and `lastname` are nested under
`name`, while `number` and `zipcode` are nested under `address`.

**Response:** the submitted user plus a generated `id`.

> Source-level implementation caveat: the checked-in controller reads
> `firstname`, `lastname`, `number`, and `zipcode` from the request root. The
> repository's README and examples instead show the fully nested `User` shape
> for these fields. If the deployed service has not been updated to normalize
> that input, use the source-compatible body above for a write.

### `PUT /users/{id}`

Simulates replacing a user. The data is not persisted.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | User ID. |

**Request body:** the same source-compatible fields documented for
`POST /users`.

**Response:** a `User` containing the submitted fields plus the path `id`.

### `PATCH /users/{id}`

Uses the same handler as `PUT`; despite the HTTP method, it does not merge with
stored data.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | User ID. |

**Request body:** any subset of the `POST /users` fields. Fields omitted from the
input are omitted or empty in the echo response.

**Response:** a `User` containing the submitted fields plus the path `id`.

### `DELETE /users/{id}`

Simulates deleting a user. The stored user is not removed.

**Path parameters**

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | Yes | User ID. |

**Request body:** none

**Response:** the existing `User`, or `null` when the ID is not found.

## Authentication

### `POST /auth/login`

Checks the supplied credentials against a user in the database and returns a
JSON Web Token when they match.

**Parameters:** none

**Request body**

```json
{
  "username": "johnd",
  "password": "m38rmF$"
}
```

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `username` | string | Yes | A username returned by `GET /users`. |
| `password` | string | Yes | The matching user's password. |

**Success response:** HTTP `200`

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR..."
}
```

**Invalid credentials response:** HTTP `401`, plain text

```text
username or password is incorrect
```

> The checked-in handler does not send a response when either credential field
> is missing. Clients should validate both fields before making the request.

## HTML pages

These routes render the repository's website rather than returning JSON.

| Method | Route | Response |
| --- | --- | --- |
| `GET` | `/` | API landing page HTML |
| `GET` | `/docs` | Interactive documentation HTML |

## Source inspection notes

This reference was derived from the registered Express routes, controllers,
Mongoose schemas, tests, and rendered documentation in the repository. The
source does not provide a formal schema or centralized validation layer, so the
notes above distinguish the intended public object shapes from the write-route
quirks visible in the checked-in implementation.
