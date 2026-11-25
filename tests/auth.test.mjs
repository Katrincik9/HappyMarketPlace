import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError, isCancel } from 'axios';
import authReducer, { initialAuthState, selectIsAdmin, setAuthenticatedUser, signOut } from '../src/store/authSlice.ts';
import { signIn, verifyToken } from '../src/store/authThunks.ts';
import { apiClient } from '../src/services/api/apiClient.ts';
import cartReducer, { addItem, decreaseQuantity, increaseQuantity, removeItem, selectCartItems, selectCartTotal } from '../src/store/cartSlice.ts';
import settingsReducer, { setProductLimit } from '../src/store/settingsSlice.ts';
import { accessMiddleware } from '../src/store/accessMiddleware.ts';
import { readToken, saveToken, removeToken, TokenStorageError } from '../src/services/tokenStorage.ts';
import { mockTokenStorage } from './helpers/tokenStorage.mjs';

const user = { id: 2, username: 'demo-user' };
const token = `header.${Buffer.from(JSON.stringify({ sub: 2, user: user.username })).toString('base64url')}.signature`;
const credentials = { username: ' demo-user ', password: 'synthetic-password' };

function setup(t, respond) {
  mockTokenStorage(t);
  const previous = apiClient.defaults.adapter;
  const requests = [];
  const actions = [];
  apiClient.defaults.adapter = async config => {
    requests.push(config);
    return { data: await respond(config), status: 200, statusText: 'OK', headers: {}, config };
  };
  t.after(() => { apiClient.defaults.adapter = previous; });
  const store = configureStore({
    reducer: { auth: authReducer },
    middleware: defaults => defaults().concat(() => next => action => {
      actions.push(action);
      return next(action);
    }),
  });
  return { store, requests, actions };
}

test('login stores only the mapped authenticated user after identity verification', async t => {
  let startLookup;
  let finishLookup;
  const lookupStarted = new Promise(resolve => { startLookup = resolve; });
  const { store, requests, actions } = setup(t, config => config.url === '/auth/login'
    ? { token } : new Promise(resolve => {
      finishLookup = resolve;
      startLookup();
    }));
  const pending = store.dispatch(signIn(credentials));
  await lookupStarted;
  assert.equal(store.getState().auth, null);
  assert.deepEqual(actions, []);
  finishLookup({ ...user, password: 'discarded-password', address: {} });
  const session = await pending;
  assert.deepEqual(session, user);
  assert.deepEqual(store.getState().auth, user);
  assert.equal(readToken(), token);
  assert.deepEqual(actions, [setAuthenticatedUser(session)]);
  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['post', '/auth/login'], ['get', '/users/2'],
  ]);
  assert.deepEqual(JSON.parse(requests[0].data), {
    username: user.username, password: credentials.password,
  });
  assert.equal(JSON.stringify(actions).includes(credentials.password), false);
  assert.equal(JSON.stringify(actions).includes(token), false);
  assert.equal(JSON.stringify(store.getState()).includes(token), false);
  assert.equal(JSON.stringify(store.getState()).includes('discarded-password'), false);
  store.dispatch(signOut());
  assert.equal(store.getState().auth, null);
});

test('failed login rejects to its caller without saving an error and can be requested again', async t => {
  let failure = new AxiosError('Private request details', 'ERR_NETWORK');
  const { store, actions } = setup(t, config => {
    if (failure) throw failure;
    return config.url === '/auth/login' ? { token } : user;
  });
  await assert.rejects(store.dispatch(signIn(credentials)), actual => actual === failure);
  assert.equal(store.getState().auth, null);
  assert.deepEqual(actions, []);
  failure = null;
  assert.deepEqual(await store.dispatch(signIn(credentials)), user);
  assert.deepEqual(store.getState().auth, user);
});

test('invalid login responses and API identities cannot produce a verified session', async t => {
  let response;
  const { store } = setup(t, config => response(config));
  for (const respond of [
    () => ({ token: '' }),
    config => config.url === '/auth/login' ? { token: 'malformed' } : user,
    config => config.url === '/auth/login' ? { token } : null,
    config => config.url === '/auth/login' ? { token } : { ...user, id: 1 },
    config => config.url === '/auth/login' ? { token } : { ...user, username: 'someone-else' },
  ]) {
    response = respond;
    await assert.rejects(store.dispatch(signIn(credentials)));
    assert.equal(store.getState().auth, null);
  }
});

test('login cancellation reaches Axios and prevents the follow-up user lookup', async t => {
  let finish;
  const { store, requests } = setup(t, () => new Promise(resolve => { finish = resolve; }));
  const controller = new AbortController();
  const pending = store.dispatch(signIn(credentials, controller.signal));
  assert.equal(requests[0].signal, controller.signal);
  controller.abort();
  finish({ token });
  await assert.rejects(pending, isCancel);
  assert.equal(requests.length, 1);
  assert.equal(store.getState().auth, null);
  assert.equal(readToken(), null);
});

test('cancelling the user lookup cannot commit an authenticated user from a late response', async t => {
  let startLookup;
  let finishLookup;
  const lookupStarted = new Promise(resolve => { startLookup = resolve; });
  const { store, requests, actions } = setup(t, config => config.url === '/auth/login'
    ? { token } : new Promise(resolve => {
      finishLookup = resolve;
      startLookup();
    }));
  const controller = new AbortController();
  const pending = store.dispatch(signIn(credentials, controller.signal));
  await lookupStarted;
  assert.equal(requests[1].signal, controller.signal);
  controller.abort();
  finishLookup(user);
  await assert.rejects(pending, isCancel);
  assert.equal(store.getState().auth, null);
  assert.equal(readToken(), null);
  assert.deepEqual(actions, []);
});

test('token verification requests only the mapped user and rejects malformed tokens before HTTP', async t => {
  const { store, requests } = setup(t, () => ({ ...user, password: 'discarded' }));
  const controller = new AbortController();
  saveToken(token);
  assert.deepEqual(await store.dispatch(verifyToken(controller.signal)), user);
  assert.deepEqual(requests.map(({ url }) => url), ['/users/2']);
  assert.equal(requests[0].signal, controller.signal);
  removeToken();
  assert.equal(await store.dispatch(verifyToken()), null);
  for (const bad of ['', 'bad']) {
    saveToken(bad);
    await assert.rejects(store.dispatch(verifyToken()));
  }
  assert.equal(requests.length, 1);
  assert.equal(store.getState().auth, null);
});

test('token storage failures reject login and verification without committing authenticated data', async t => {
  const { store, actions } = setup(t, config => config.url === '/auth/login' ? { token } : user);
  t.mock.method(console, 'error', () => {});
  t.mock.method(localStorage, 'setItem', () => { throw new DOMException('Blocked', 'QuotaExceededError'); });
  await assert.rejects(store.dispatch(signIn(credentials)), TokenStorageError);
  assert.equal(store.getState().auth, null);
  assert.deepEqual(actions, []);
  t.mock.method(localStorage, 'getItem', () => { throw new DOMException('Blocked', 'SecurityError'); });
  await assert.rejects(store.dispatch(verifyToken()), TokenStorageError);
  assert.equal(store.getState().auth, null);
});

test('only the verified user ID 1 is admin and logout removes that role', () => {
  let auth = authReducer(initialAuthState, setAuthenticatedUser({ id: 1, username: 'admin' }));
  assert.equal(selectIsAdmin({ auth }), true);
  auth = authReducer(auth, signOut());
  assert.equal(selectIsAdmin({ auth }), false);
  auth = authReducer(auth, setAuthenticatedUser(user));
  assert.equal(selectIsAdmin({ auth }), false);
});

test('cart and limit actions stay owner-checked and logout preserves user carts', () => {
  const product = { id: 1, title: 'Sample', category: 'Sample', image: 'sample.svg', price: 12.34 };
  const store = configureStore({
    reducer: { auth: authReducer, cart: cartReducer, settings: settingsReducer },
    middleware: defaults => defaults().concat(accessMiddleware),
  });
  assert.throws(() => store.dispatch(addItem({ userId: 2, product })), /Log in/);
  store.dispatch(setAuthenticatedUser(user));
  assert.throws(() => store.dispatch(setProductLimit(10)), /Only the admin/);
  store.dispatch(addItem({ userId: 2, product }));
  store.dispatch(addItem({ userId: 2, product }));
  for (const action of [
    addItem({ userId: 3, product }), increaseQuantity({ userId: 3, productId: 1 }),
    decreaseQuantity({ userId: 3, productId: 1 }), removeItem({ userId: 3, productId: 1 }),
  ]) assert.throws(() => store.dispatch(action), /only change your own cart/);
  const ownCart = store.getState().cart;
  store.dispatch(signOut());
  assert.equal(store.getState().cart.byUserId, ownCart.byUserId);
  assert.deepEqual(selectCartItems(store.getState()), []);
  store.dispatch(setAuthenticatedUser({ id: 1, username: 'admin' }));
  store.dispatch(setProductLimit(10));
  assert.deepEqual(selectCartItems(store.getState()), []);
  store.dispatch(addItem({ userId: 1, product: { ...product, price: 0.1 } }));
  store.dispatch(increaseQuantity({ userId: 1, productId: 1 }));
  store.dispatch(increaseQuantity({ userId: 1, productId: 1 }));
  assert.equal(selectCartTotal(store.getState()), 0.3);
  store.dispatch(decreaseQuantity({ userId: 1, productId: 1 }));
  assert.equal(selectCartTotal(store.getState()), 0.2);
  store.dispatch(removeItem({ userId: 1, productId: 1 }));
  assert.deepEqual(selectCartItems(store.getState()), []);
  store.dispatch(addItem({ userId: 1, product }));
  store.dispatch(decreaseQuantity({ userId: 1, productId: 1 }));
  assert.deepEqual(selectCartItems(store.getState()), []);
  store.dispatch(setAuthenticatedUser(user));
  assert.equal(selectCartTotal(store.getState()), 24.68);
  assert.equal(store.getState().cart.byUserId[2], ownCart.byUserId[2]);
});
