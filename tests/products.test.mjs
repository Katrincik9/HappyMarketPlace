import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError, CanceledError, isCancel } from 'axios';
import { apiClient } from '../src/services/api/apiClient.ts';
import { getProducts } from '../src/services/api/productsApi.ts';
import { ResponseError } from '../src/services/validation.ts';
import productsReducer from '../src/store/productsSlice.ts';
import authReducer, { signOut } from '../src/store/authSlice.ts';
import cartReducer, {
  addItem, decreaseQuantity, increaseQuantity, removeItem, selectCartItems, selectCartTotal,
} from '../src/store/cartSlice.ts';
import settingsReducer, { setProductLimit } from '../src/store/settingsSlice.ts';
import { accessMiddleware } from '../src/store/accessMiddleware.ts';
import { createSessionPersistence } from '../src/store/persistence.ts';
import { saveToken } from '../src/services/tokenStorage.ts';
import { mockTokenStorage } from './helpers/tokenStorage.mjs';

const product = {
  id: 1,
  title: ' Product ',
  price: 19.99,
  description: 'Product description',
  category: 'Example',
  image: 'https://example.com/product.png',
  rating: { rate: 3.5, count: 12 },
};

function setup(t, respond) {
  mockTokenStorage(t);
  const previous = apiClient.defaults.adapter;
  const requests = [];
  apiClient.defaults.adapter = async config => {
    requests.push(config);
    return { data: await respond(config), status: 200, statusText: 'OK', headers: {}, config };
  };
  t.after(() => { apiClient.defaults.adapter = previous; });
  return requests;
}

function createCartStore(userId, cart) {
  if (userId !== undefined) {
    saveToken(`header.${Buffer.from(JSON.stringify({ sub: userId, user: `api-user-${userId}` })).toString('base64url')}.signature`);
  }
  return configureStore({
    reducer: { auth: authReducer, cart: cartReducer, settings: settingsReducer, products: productsReducer },
    preloadedState: {
      auth: userId === undefined ? null : {
        id: userId, username: `api-user-${userId}`,
      },
      ...(cart === undefined ? {} : { cart }),
    },
    middleware: defaults => defaults().concat(accessMiddleware),
  });
}

test('mapped API additions persist compact snapshots without repricing on a later response', async t => {
  let response = [{ ...product, extra: 'backend-only' }];
  const requests = setup(t, () => response);
  const store = createCartStore(2);
  const [mapped] = await getProducts(10);
  store.dispatch(addItem({ userId: 2, product: mapped }));
  store.dispatch(addItem({ userId: 2, product: mapped }));
  response = [{ ...product, title: 'Updated API title', price: 99, image: 'https://example.com/updated.png' }];
  const [updated] = await getProducts(10);
  store.dispatch(addItem({ userId: 2, product: updated }));

  const snapshot = {
    id: product.id, title: product.title, category: product.category,
    image: product.image, price: product.price, quantity: 3,
  };
  assert.deepEqual(selectCartItems(store.getState()), [snapshot]);
  assert.equal(selectCartTotal(store.getState()), 59.97);
  const persistence = createSessionPersistence();
  const saved = persistence.cartTransform.in(store.getState().cart, 'cart', store.getState());
  assert.deepEqual(saved, { userId: 2, items: [snapshot] });
  assert.deepEqual(persistence.cartTransform.out(JSON.parse(JSON.stringify(saved)), 'cart', {}), {
    byUserId: { 2: [snapshot] },
  });
  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['get', '/products'], ['get', '/products'],
  ]);
});

test('API cart mutations stay owner-checked and the same API ID is independent for each user', async t => {
  const requests = setup(t, () => [product]);
  const [mapped] = await getProducts(10);
  const owner = createCartStore(2);
  owner.dispatch(addItem({ userId: 2, product: mapped }));
  const original = owner.getState().cart;
  const crossUser = [
    addItem({ userId: 3, product: mapped }),
    increaseQuantity({ userId: 3, productId: mapped.id }),
    decreaseQuantity({ userId: 3, productId: mapped.id }),
    removeItem({ userId: 3, productId: mapped.id }),
  ];
  for (const action of crossUser) {
    assert.throws(() => owner.dispatch(action), /only change your own cart/);
    assert.equal(owner.getState().cart.byUserId, original.byUserId);
  }
  const guest = createCartStore(undefined, original);
  for (const action of crossUser) {
    assert.throws(() => guest.dispatch(action), /Log in/);
    assert.equal(guest.getState().cart, original);
  }
  const other = createCartStore(3, original);
  other.dispatch(addItem({ userId: 3, product: mapped }));
  other.dispatch(increaseQuantity({ userId: 3, productId: mapped.id }));
  assert.equal(other.getState().cart.byUserId[2], original.byUserId[2]);
  assert.equal(selectCartItems(other.getState())[0].quantity, 2);
  assert.equal(selectCartTotal(other.getState()), 39.98);
  other.dispatch(decreaseQuantity({ userId: 3, productId: mapped.id }));
  other.dispatch(decreaseQuantity({ userId: 3, productId: mapped.id }));
  assert.deepEqual(selectCartItems(other.getState()), []);
  other.dispatch(addItem({ userId: 3, product: mapped }));
  other.dispatch(removeItem({ userId: 3, productId: mapped.id }));
  assert.deepEqual(selectCartItems(other.getState()), []);
  assert.equal(other.getState().cart.byUserId[2], original.byUserId[2]);
  owner.dispatch(signOut());
  assert.deepEqual(selectCartItems(owner.getState()), []);
  assert.equal(owner.getState().cart.byUserId, original.byUserId);
  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [['get', '/products']]);
});

test('a lower catalogue limit and request failure preserve hidden cart snapshots and exact totals', async t => {
  const catalogue = Array.from({ length: 20 }, (_, index) => ({
    ...product, id: index + 1, title: `API product ${index + 1}`, price: index === 0 ? 4.5 : 19.99,
  }));
  let fail = false;
  const requests = setup(t, config => {
    if (fail) throw new AxiosError('Synthetic catalogue failure', 'ERR_NETWORK');
    return catalogue.slice(0, config.params.limit);
  });
  const store = createCartStore(1);
  const full = await getProducts(store.getState().settings);
  const smaller = await getProducts(10);
  const hidden = full.find(item => !smaller.some(visible => visible.id === item.id));
  assert.ok(hidden);
  for (let count = 0; count < 3; count++) store.dispatch(addItem({ userId: 1, product: hidden }));
  for (let count = 0; count < 2; count++) store.dispatch(addItem({ userId: 1, product: smaller[0] }));
  const original = store.getState().cart;
  const persistence = createSessionPersistence();
  const saved = persistence.cartTransform.in(original, 'cart', store.getState());
  assert.equal(selectCartTotal(store.getState()), 68.97);

  store.dispatch(setProductLimit(10));
  const smallerResult = await getProducts(store.getState().settings);
  assert.equal(smallerResult.some(item => item.id === hidden.id), false);
  assert.equal(store.getState().cart, original);
  assert.equal(selectCartTotal(store.getState()), 68.97);
  assert.deepEqual(selectCartItems(store.getState()).map(({ quantity }) => quantity), [3, 2]);

  fail = true;
  await assert.rejects(getProducts(store.getState().settings), /Synthetic catalogue failure/);
  assert.equal(store.getState().cart, original);
  assert.equal(selectCartTotal(store.getState()), 68.97);
  assert.deepEqual(persistence.cartTransform.in(store.getState().cart, 'cart', store.getState()), saved);
  assert.deepEqual(persistence.cartTransform.out(JSON.parse(JSON.stringify(saved)), 'cart', {}), original);
  store.dispatch(signOut());
  assert.deepEqual(selectCartItems(store.getState()), []);
  assert.equal(store.getState().cart.byUserId, original.byUserId);
  assert.equal(store.getState().settings, 10);
  assert.deepEqual(requests.map(({ params }) => params.limit), [20, 10, 10, 10]);
});

test('products requests use the committed limit and return fresh, exact application models', async t => {
  const response = { ...product, extra: 'discarded', rating: { ...product.rating, extra: true } };
  const requests = setup(t, () => [response]);
  for (const limit of [10, 15, 20]) {
    const result = await getProducts(limit);
    assert.deepEqual(result, [product]);
    assert.notEqual(result[0], response);
    assert.notEqual(result[0].rating, response.rating);
  }
  assert.deepEqual(requests.map(({ method, url, params }) => [method, url, params]), [
    ['get', '/products', { limit: 10 }],
    ['get', '/products', { limit: 15 }],
    ['get', '/products', { limit: 20 }],
  ]);
});

test('invalid limits fail before making an HTTP request', async t => {
  const requests = setup(t, () => []);
  for (const limit of [9, 21, 10.5, NaN, Infinity, '10', null, undefined]) {
    await assert.rejects(getProducts(limit), ResponseError);
  }
  assert.equal(requests.length, 0);
});

test('empty and shorter lists succeed, including valid zero and upper rating boundaries', async t => {
  let response = [];
  setup(t, () => response);
  assert.deepEqual(await getProducts(10), []);
  response = [
    { ...product, price: 0, image: 'http://example.com/product.png', rating: { rate: 0, count: 0 } },
    { ...product, id: Number.MAX_SAFE_INTEGER, rating: { rate: 5, count: Number.MAX_SAFE_INTEGER } },
  ];
  assert.deepEqual(await getProducts(10), response);
});

test('malformed fields, duplicate IDs, and oversized bodies reject the whole response', async t => {
  let response;
  setup(t, () => response);
  const invalidProducts = [
    null, [],
    ...[0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, '1'].map(id => ({ ...product, id })),
    ...['title', 'description', 'category'].flatMap(field =>
      ['', ' \t ', null, 42].map(value => ({ ...product, [field]: value }))),
    ...[-1, NaN, Infinity, '19.99'].map(price => ({ ...product, price })),
    ...['', '/relative.png', 'not a URL', 'https://', 'ftp://example.com/image.png',
      'data:image/png;base64,abc', null].map(image => ({ ...product, image })),
    ...[null, [], {}, { rate: 3.5 }, { count: 12 }].map(rating => ({ ...product, rating })),
    ...[-0.1, 5.1, NaN, Infinity, '3.5'].map(rate =>
      ({ ...product, rating: { ...product.rating, rate } })),
    ...[-1, 1.5, Number.MAX_SAFE_INTEGER + 1, Infinity, '12'].map(count =>
      ({ ...product, rating: { ...product.rating, count } })),
  ];
  for (const invalid of invalidProducts) {
    response = [product, invalid];
    await assert.rejects(getProducts(10), ResponseError);
  }
  for (const invalid of [null, {}, 'products', [product, product],
    Array.from({ length: 11 }, (_, index) => ({ ...product, id: index + 1 }))]) {
    response = invalid;
    await assert.rejects(getProducts(10), ResponseError);
  }
});

test('HTTP, network, and timeout errors propagate without empty-list fallbacks', async t => {
  let failure;
  setup(t, () => { throw failure; });
  for (const error of [
    new AxiosError('Synthetic HTTP failure', undefined, undefined, undefined, { status: 500 }),
    new AxiosError('Synthetic network failure', 'ERR_NETWORK'),
    new AxiosError('Synthetic timeout', 'ECONNABORTED'),
  ]) {
    failure = error;
    await assert.rejects(getProducts(10), actual => actual === error);
  }
});

test('the optional signal reaches Axios and supports in-flight and pre-request cancellation', async t => {
  const requests = setup(t, config => new Promise((resolve, reject) => {
    config.signal.addEventListener('abort', () => reject(new CanceledError()), { once: true });
  }));
  const controller = new AbortController();
  const pending = getProducts(10, controller.signal);
  assert.equal(requests[0].signal, controller.signal);
  controller.abort();
  await assert.rejects(pending, isCancel);
  await assert.rejects(getProducts(10, controller.signal), isCancel);
  assert.equal(requests.length, 1);
});
