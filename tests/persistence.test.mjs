import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { persistReducer, persistStore } from 'redux-persist';
import authReducer, { initialAuthState, setAuthenticatedUser, signOut } from '../src/store/authSlice.ts';
import cartReducer, { addItem, selectCartItems } from '../src/store/cartSlice.ts';
import settingsReducer, { setProductLimit } from '../src/store/settingsSlice.ts';
import { accessMiddleware } from '../src/store/accessMiddleware.ts';
import { readToken, saveToken, removeToken } from '../src/services/tokenStorage.ts';
import { mockTokenStorage } from './helpers/tokenStorage.mjs';
import {
  createSessionPersistence, settingsTransform, restoreCart, restoreSettings,
} from '../src/store/persistence.ts';

const user = { id: 2, username: 'saved-user' };
const token = `header.${Buffer.from(JSON.stringify({ sub: 2, user: user.username })).toString('base64url')}.signature`;
const product = { id: 1, title: 'Saved', category: 'Sample', image: 'sample.svg', price: 12.34, quantity: 2 };

test('persistence moves the previous snapshot token to storage and restores only its owner cart', t => {
  mockTokenStorage(t);
  const persistence = createSessionPersistence();
  const saved = { token, userId: 2, items: [product] };
  const cart = persistence.cartTransform.out(saved, 'cart', {});
  assert.deepEqual(cart, { byUserId: { 2: [product] } });
  assert.equal(readToken(), token);
  const expected = { userId: 2, items: [product] };
  assert.deepEqual(persistence.cartTransform.in(cart, 'cart', { auth: null }), expected);
  assert.deepEqual(persistence.cartTransform.in(cart, 'cart', { auth: user }), expected);
  removeToken();
  assert.equal(persistence.cartTransform.in(cart, 'cart', { auth: null }), null);
});

test('previous sessions contribute only their token without trusting their saved user metadata', t => {
  mockTokenStorage(t);
  const persistence = createSessionPersistence();
  for (const auth of [token, ...[undefined, null, { id: 1, username: 'stale-admin' }]
    .map(user => ({ session: { token, user }, status: 'loading', error: 'Old' }))]) {
    removeToken();
    const raw = { auth: JSON.stringify(auth) };
    const cart = persistence.cartTransform.out({ byUserId: { 2: [product], 3: [product] } }, 'cart', raw);
    assert.deepEqual(persistence.transforms[0].out(auth, 'auth', raw), initialAuthState);
    assert.deepEqual(cart, { byUserId: { 2: [product] } });
    assert.equal(readToken(), token);
    assert.deepEqual(persistence.cartTransform.in(cart, 'cart', { auth: null }), { userId: 2, items: [product] });
    removeToken();
    assert.equal(persistence.cartTransform.in(cart, 'cart', { auth: null }), null);
  }
  for (const signedOut of [null, { session: null }]) {
    assert.deepEqual(persistence.cartTransform.out({ byUserId: { 2: [product] } }, 'cart',
      { auth: JSON.stringify(signedOut) }), { byUserId: {} });
    assert.equal(readToken(), null);
  }
});

test('malformed tokens and mismatched saved owners cannot restore a cart', t => {
  mockTokenStorage(t);
  t.mock.method(console, 'warn', () => {});
  const persistence = createSessionPersistence();
  for (const bad of [{ unexpected: true }, 42, [], 'bad']) {
    assert.deepEqual(persistence.cartTransform.out({ token: bad, userId: 2, items: [product] }, 'cart', {}),
      { byUserId: {} });
    assert.equal(readToken(), typeof bad === 'string' ? bad : null);
    removeToken();
    assert.equal(persistence.cartTransform.in({ byUserId: {} }, 'cart', { auth: null }), null);
  }
  assert.deepEqual(persistence.cartTransform.out({ token, userId: 3, items: [product] }, 'cart', {}),
    { byUserId: {} });
  assert.equal(readToken(), token);
  assert.deepEqual(persistence.cartTransform.in({ byUserId: {} }, 'cart', { auth: null }),
    { userId: 2, items: [] });
});

test('saved cart validation discards invalid user carts and permits new additions while preserving other owners', t => {
  mockTokenStorage(t);
  saveToken(token);
  t.mock.method(console, 'warn', () => {});
  for (const bad of [
    [{ ...product, quantity: 0 }], [{ ...product, quantity: 1.5 }],
    [{ ...product, price: -1 }], [{ ...product, price: '12' }],
    [{ ...product, image: '' }], [product, product], null,
  ]) {
    const saved = { byUserId: { 2: bad, 3: [product] } };
    const cart = restoreCart(saved);
    assert.deepEqual(cart, { byUserId: { 3: [product] } });
    const store = configureStore({
      reducer: { auth: authReducer, cart: cartReducer },
      preloadedState: { cart },
      middleware: defaults => defaults().concat(accessMiddleware),
    });
    store.dispatch(setAuthenticatedUser(user));
    assert.deepEqual(selectCartItems(store.getState()), []);
    store.dispatch(addItem({ userId: 2, product }));
    const expected = { byUserId: { 2: [{ ...product, quantity: 1 }], 3: [product] } };
    assert.deepEqual(selectCartItems(store.getState()), expected.byUserId[2]);
    assert.deepEqual(createSessionPersistence().cartTransform.in(store.getState().cart, 'cart',
      { auth: user }), { userId: 2, items: expected.byUserId[2] });
    assert.deepEqual(restoreCart(expected), expected);
  }
  assert.equal(console.warn.mock.callCount(), 7);
});

test('invalid cart structures restore empty carts and invalid user IDs do not discard valid owners', t => {
  t.mock.method(console, 'warn', () => {});
  for (const bad of [null, [], {}, { byUserId: null }, { byUserId: [] }]) {
    const cart = restoreCart(bad);
    assert.deepEqual(cart, { byUserId: {} });
  }
  for (const owner of ['02', '-1', '0', '1.5', 'abc']) {
    const cart = restoreCart({ byUserId: { [owner]: [product], 3: [product] } });
    assert.deepEqual(cart, { byUserId: { 3: [product] } });
  }
  assert.equal(console.warn.mock.callCount(), 10);
});

test('real persistence rewrites the active owner without exposing tokens in Redux state or actions', async t => {
  mockTokenStorage(t);
  const persistence = createSessionPersistence();
  let saved = null;
  const storage = {
    getItem: async () => saved,
    setItem: async (_key, value) => { saved = value; },
    removeItem: async () => { saved = null; },
  };
  const reducer = persistReducer({
    key: 'test', storage, whitelist: ['cart', 'settings'],
    transforms: [...persistence.transforms, settingsTransform],
  }, combineReducers({ auth: authReducer, cart: cartReducer, settings: settingsReducer }));
  const actions = [];
  const store = configureStore({
    reducer,
    middleware: defaults => defaults({ serializableCheck: false }).concat(
      () => next => action => {
        if (signOut.match(action)) removeToken();
        actions.push(action);
        return next(action);
      }, accessMiddleware),
  });
  let persistor;
  await new Promise(resolve => { persistor = persistStore(store, null, resolve); });
  const readSaved = async () => {
    await persistor.flush();
    const root = JSON.parse(saved);
    assert.equal(Object.hasOwn(root, 'auth'), false);
    assert.equal(JSON.stringify(store.getState()).includes(token), false);
    assert.equal(JSON.stringify(actions).includes(token), false);
    assert.equal(JSON.stringify(root).includes(token), false);
    assert.equal(JSON.parse(root.settings), 20);
    return JSON.parse(root.cart);
  };
  try {
    assert.equal(await readSaved(), null);
    saveToken(token);
    store.dispatch(setAuthenticatedUser(user));
    assert.deepEqual(await readSaved(), { userId: 2, items: [] });
    store.dispatch(addItem({ userId: 2, product }));
    const ownItems = store.getState().cart.byUserId[2];
    assert.deepEqual(await readSaved(), { userId: 2, items: ownItems });
    store.dispatch(signOut());
    assert.equal(store.getState().auth, null);
    assert.equal(store.getState().cart.byUserId[2], ownItems);
    assert.equal(await readSaved(), null);
    assert.equal(readToken(), null);
    const otherUser = { id: 3, username: 'other' };
    saveToken('another-verified-token');
    store.dispatch(setAuthenticatedUser(otherUser));
    assert.deepEqual(await readSaved(), { userId: 3, items: [] });
    store.dispatch(addItem({ userId: 3, product }));
    const otherItems = store.getState().cart.byUserId[3];
    assert.deepEqual(await readSaved(), { userId: 3, items: otherItems });
    saveToken(token);
    store.dispatch(setAuthenticatedUser(user));
    assert.deepEqual(await readSaved(), { userId: 2, items: ownItems });
    assert.equal(store.getState().cart.byUserId[3], otherItems);
    store.dispatch(signOut());
    store.dispatch(signOut());
    assert.equal(await readSaved(), null);
  } finally {
    persistor.pause();
  }
});

test('resetting pending restoration clears token storage and the saved cart while Redux auth is already null', async t => {
  mockTokenStorage(t);
  const persistence = createSessionPersistence();
  let saved = JSON.stringify({
    cart: JSON.stringify({ token, userId: 2, items: [product] }),
    settings: '20', _persist: JSON.stringify({ version: -1, rehydrated: true }),
  });
  const storage = {
    getItem: async () => saved,
    setItem: async (_key, value) => { saved = value; },
    removeItem: async () => { saved = null; },
  };
  const actions = [];
  const store = configureStore({
    reducer: persistReducer({ key: 'test', storage, whitelist: ['cart', 'settings'],
      transforms: [...persistence.transforms, settingsTransform] },
    combineReducers({ auth: authReducer, cart: cartReducer, settings: settingsReducer })),
    middleware: defaults => defaults({ serializableCheck: false }).concat(() => next => action => {
      if (signOut.match(action)) removeToken();
      actions.push(action);
      return next(action);
    }),
  });
  let persistor;
  await new Promise(resolve => { persistor = persistStore(store, null, resolve); });
  try {
    await persistor.flush();
    assert.equal(store.getState().auth, null);
    assert.equal(readToken(), token);
    assert.deepEqual(JSON.parse(JSON.parse(saved).cart), { userId: 2, items: [product] });
    assert.equal(JSON.stringify(store.getState()).includes(token), false);
    assert.equal(JSON.stringify(actions).includes(token), false);
    store.dispatch(signOut());
    await persistor.flush();
    assert.equal(JSON.parse(JSON.parse(saved).cart), null);
    assert.equal(readToken(), null);
    assert.deepEqual(store.getState().cart, { byUserId: { 2: [product] } });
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
