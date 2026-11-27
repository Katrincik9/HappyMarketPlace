import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { persistReducer, persistStore, REHYDRATE } from 'redux-persist';
import authReducer, { setAuthenticatedUser } from '../src/store/authSlice.ts';
import { signOut as signOutUser } from '../src/store/authThunks.ts';
import cartReducer, { addItem, increaseQuantity, decreaseQuantity, removeItem } from '../src/store/cartSlice.ts';
import settingsReducer, { setProductLimit } from '../src/store/settingsSlice.ts';
import { accessMiddleware } from '../src/store/accessMiddleware.ts';
import { getCart, saveCart, CartStorageError } from '../src/services/cartStorage.ts';
import { readToken, saveToken } from '../src/services/tokenStorage.ts';
import { getSavedSettings, pauseOnSettingsReadFailure, settingsTransform, restoreSettings } from '../src/store/persistence.ts';
import { mockTokenStorage } from './helpers/tokenStorage.mjs';

const user = { id: 2, username: 'saved-user' };
const token = `header.${Buffer.from(JSON.stringify({ sub: 2, user: user.username })).toString('base64url')}.signature`;
const product = { id: 1, title: 'Saved', category: 'Sample', image: 'sample.svg', price: 12.34, quantity: 2 };
const cartKey = id => `happy-marketplace-cart:${id}`;

function storeForTest() {
  return configureStore({
    reducer: { auth: authReducer, cart: cartReducer, settings: settingsReducer },
    middleware: defaults => defaults().concat(accessMiddleware),
  });
}

test('active carts are saved per user and survive logout, account switching, and a fresh store', t => {
  mockTokenStorage(t);
  const store = storeForTest();
  const activate = (target, user) => target.dispatch(setAuthenticatedUser({ user, items: getCart(user.id) }));
  saveToken(token);
  activate(store, user);
  store.dispatch(addItem({ userId: 2, product }));
  store.dispatch(addItem({ userId: 2, product }));
  store.dispatch(signOutUser());
  assert.equal(readToken(), null);
  assert.equal(store.getState().auth, null);
  assert.equal(store.getState().cart, null);
  const other = { id: 3, username: 'other' };
  activate(store, other);
  assert.deepEqual(store.getState().cart, { userId: 3, items: [] });
  store.dispatch(addItem({ userId: 3, product: { ...product, price: 8 } }));
  store.dispatch(signOutUser());
  const fresh = storeForTest();
  activate(fresh, user);
  assert.deepEqual(fresh.getState().cart, { userId: 2, items: [product] });
  assert.equal(getCart(3)[0].price, 8);
});

test('failed logout keeps the active user and saved cart until token removal succeeds', t => {
  mockTokenStorage(t);
  t.mock.method(console, 'error', () => {});
  const store = storeForTest();
  saveToken(token);
  saveCart(user.id, [product]);
  store.dispatch(setAuthenticatedUser({ user, items: getCart(user.id) }));
  const remove = t.mock.method(localStorage, 'removeItem', () => {
    throw new DOMException('Blocked', 'SecurityError');
  });
  assert.deepEqual(store.dispatch(signOutUser()), {
    storageError: 'Cannot remove your saved session. Please try again.',
  });
  assert.deepEqual(store.getState().auth, user);
  assert.deepEqual(store.getState().cart, { userId: user.id, items: [product] });
  assert.equal(readToken(), token);
  remove.mock.restore();
  const unexpected = new TypeError('Unexpected error');
  const unexpectedRemove = t.mock.method(localStorage, 'removeItem', () => { throw unexpected; });
  assert.throws(() => store.dispatch(signOutUser()), error => error === unexpected);
  assert.deepEqual(store.getState().auth, user);
  unexpectedRemove.mock.restore();
  assert.equal(store.dispatch(signOutUser()), null);
  assert.equal(store.getState().auth, null);
  assert.equal(store.getState().cart, null);
  assert.equal(readToken(), null);
  assert.deepEqual(getCart(user.id), [product]);
});

test('a failed cart write rolls back each mutation and retains the previously saved cart', t => {
  mockTokenStorage(t);
  t.mock.method(console, 'error', () => {});
  const store = storeForTest();
  saveCart(2, [product]);
  store.dispatch(setAuthenticatedUser({ user, items: getCart(2) }));
  const before = store.getState().cart;
  const setItem = localStorage.setItem;
  t.mock.method(localStorage, 'setItem', (key, value) => {
    if (key === cartKey(2)) throw new DOMException('Blocked', 'QuotaExceededError');
    setItem(key, value);
  });
  for (const action of [
    addItem({ userId: 2, product }),
    increaseQuantity({ userId: 2, productId: 1 }),
    decreaseQuantity({ userId: 2, productId: 1 }),
    removeItem({ userId: 2, productId: 1 }),
  ]) {
    assert.throws(() => store.dispatch(action), CartStorageError);
    assert.equal(store.getState().cart, before);
    assert.deepEqual(getCart(2), [product]);
  }
});

test('saved cart validation discards invalid data without affecting other owners', t => {
  mockTokenStorage(t);
  t.mock.method(console, 'warn', () => {});
  t.mock.method(console, 'error', () => {});
  saveCart(3, [product]);
  for (const invalid of [
    'invalid json', JSON.stringify(null), JSON.stringify([product, product]),
    JSON.stringify([{ ...product, quantity: 0 }]), JSON.stringify([{ ...product, price: -1 }]),
  ]) {
    localStorage.setItem(cartKey(2), invalid);
    assert.deepEqual(getCart(2), []);
    assert.deepEqual(getCart(3), [product]);
  }
  assert.throws(() => saveCart(2, [{ ...product, quantity: 0 }]), CartStorageError);
});

test('a quantity that cannot be represented safely is not saved or kept in Redux', t => {
  mockTokenStorage(t);
  t.mock.method(console, 'error', () => {});
  const maximum = { ...product, quantity: Number.MAX_SAFE_INTEGER };
  saveCart(2, [maximum]);
  const store = storeForTest();
  store.dispatch(setAuthenticatedUser({ user, items: getCart(2) }));
  assert.throws(() => store.dispatch(increaseQuantity({ userId: 2, productId: 1 })), CartStorageError);
  assert.deepEqual(store.getState().cart.items, [maximum]);
  assert.deepEqual(getCart(2), [maximum]);
});

test('storage read errors are not mistaken for an empty cart', t => {
  mockTokenStorage(t);
  t.mock.method(console, 'error', () => {});
  t.mock.method(localStorage, 'getItem', () => { throw new DOMException('Blocked', 'SecurityError'); });
  assert.throws(() => getCart(2), CartStorageError);
});

test('only the saved limit is restored from an old Redux Persist entry', async t => {
  mockTokenStorage(t);
  saveCart(2, [product]);
  const saved = JSON.stringify({
    settings: '15',
    auth: JSON.stringify({ token, user }),
    cart: 'invalid legacy cart data',
  });
  let stored = saved;
  const storage = {
    getItem: async () => stored,
    setItem: async (_key, value) => { stored = value; },
    removeItem: async () => { stored = null; },
  };
  const actions = [];
  const reducer = persistReducer({
    key: 'happy-marketplace', storage, whitelist: ['settings'],
    transforms: [settingsTransform], getStoredState: getSavedSettings,
  }, combineReducers({ auth: authReducer, cart: cartReducer, settings: settingsReducer }));
  const store = configureStore({
    reducer,
    middleware: defaults => defaults({ serializableCheck: false }).concat(() => next => action => {
      if (action.type === REHYDRATE) actions.push(action);
      return next(action);
    }),
  });
  let persistor;
  await new Promise(resolve => { persistor = persistStore(store, null, resolve); });
  try {
    assert.equal(store.getState().settings, 15);
    assert.equal(store.getState().auth, null);
    assert.equal(store.getState().cart, null);
    assert.equal(JSON.stringify(actions).includes(token), false);
    assert.deepEqual(getCart(2), [product]);
    assert.equal(readToken(), null);
    await persistor.flush();
    assert.equal(JSON.parse(stored).settings, '15');
  } finally {
    persistor.pause();
  }
});

test('a failed settings read pauses saving without overwriting the saved entry', async t => {
  t.mock.method(console, 'error', () => {});
  const original = JSON.stringify({ settings: '15' });
  let stored = original;
  const storage = {
    getItem: async () => { throw new Error('Storage unavailable'); },
    setItem: async (_key, value) => { stored = value; },
    removeItem: async () => { stored = null; },
  };
  const reducer = persistReducer({
    key: 'happy-marketplace', storage, whitelist: ['settings'],
    transforms: [settingsTransform], getStoredState: getSavedSettings,
  }, combineReducers({ settings: settingsReducer }));
  const store = configureStore({
    reducer,
    middleware: defaults => defaults({ serializableCheck: false }).concat(pauseOnSettingsReadFailure),
  });
  let persistor;
  await new Promise(resolve => { persistor = persistStore(store, null, resolve); });
  try {
    store.dispatch(setProductLimit(10));
    await persistor.flush();
    assert.equal(stored, original);
  } finally {
    persistor.pause();
  }
});

test('Redux Persist saves only settings', async t => {
  mockTokenStorage(t);
  let saved = null;
  const storage = {
    getItem: async () => saved,
    setItem: async (_key, value) => { saved = value; },
    removeItem: async () => { saved = null; },
  };
  const reducer = persistReducer({
    key: 'test', storage, whitelist: ['settings'], transforms: [settingsTransform],
  }, combineReducers({ auth: authReducer, cart: cartReducer, settings: settingsReducer }));
  const store = configureStore({
    reducer,
    middleware: defaults => defaults({ serializableCheck: false }).concat(accessMiddleware),
  });
  let persistor;
  await new Promise(resolve => { persistor = persistStore(store, null, resolve); });
  try {
    store.dispatch(setAuthenticatedUser({ user, items: [] }));
    store.dispatch(addItem({ userId: 2, product }));
    await persistor.flush();
    const root = JSON.parse(saved);
    assert.equal(JSON.parse(root.settings), 20);
    assert.equal(Object.hasOwn(root, 'cart'), false);
    assert.equal(Object.hasOwn(root, 'auth'), false);
    assert.equal(JSON.stringify(root).includes(token), false);
    assert.deepEqual(getCart(2), [{ ...product, quantity: 1 }]);
  } finally {
    persistor.pause();
  }
});

test('missing limits default to 20, invalid saved limits recover, and updates stay valid', t => {
  t.mock.method(console, 'warn', () => {});
  const initialSettings = settingsReducer(undefined, { type: '@@init' });
  assert.equal(initialSettings, 20);
  for (const bad of [null, '15', 9, 21, 12.5, {}, [], NaN, Infinity]) {
    const state = restoreSettings(bad);
    assert.equal(state, 20);
    assert.equal(settingsTransform.in(state, 'settings', {}), 20);
    assert.equal(settingsReducer(state, setProductLimit(12)), 12);
    assert.throws(() => settingsReducer(initialSettings, setProductLimit(bad)), RangeError);
  }
  for (const limit of [10, 15, 20]) {
    assert.equal(restoreSettings(limit), limit);
    assert.equal(settingsTransform.in(limit, 'settings', {}), limit);
    assert.equal(settingsReducer(initialSettings, setProductLimit(limit)), limit);
  }
});
