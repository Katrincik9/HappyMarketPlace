import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError } from 'axios';
import authReducer, { clearLoginError, initialAuthState, selectIsAdmin, signIn, signOut } from '../src/store/authSlice.ts';
import { apiClient } from '../src/services/api/apiClient.ts';
import cartReducer, { addItem, decreaseQuantity, increaseQuantity, removeItem, selectCartItems, selectCartTotal } from '../src/store/cartSlice.ts';
import settingsReducer, { setProductLimit } from '../src/store/settingsSlice.ts';
import { accessMiddleware } from '../src/store/accessMiddleware.ts';

const user = { id: 2, username: 'demo-user' };
const token = `header.${Buffer.from(JSON.stringify({
  sub: user.id, user: user.username,
})).toString('base64url')}.signature`;
const credentials = { username: ' demo-user ', password: 'synthetic-password' };

function setup(t, respond) {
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

test('sign-in resolves one mapped user and keeps credentials out of Redux', async t => {
  const { store, requests, actions } = setup(t, config => config.url === '/auth/login'
    ? { token }
    : { ...user, password: 'discarded-password', address: {} });
  const pending = store.dispatch(signIn(credentials));
  assert.equal(store.getState().auth.status, 'loading');
  await pending;
  assert.deepEqual(store.getState().auth, {
    ...initialAuthState,
    session: { token, user }, status: 'idle', error: null, requestId: null,
  });
  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['post', '/auth/login'], ['get', '/users/2'],
  ]);
  assert.deepEqual(JSON.parse(requests[0].data), {
    username: user.username, password: credentials.password,
  });
  assert.equal(JSON.stringify(actions).includes(credentials.password), false);
  assert.equal(JSON.stringify(store.getState()).includes('discarded-password'), false);
  await store.dispatch(signIn(credentials));
  assert.equal(requests.length, 2);
  store.dispatch(signOut());
  assert.deepEqual(store.getState().auth, {
    ...initialAuthState,
    session: null, status: 'idle', error: null, requestId: null,
  });
});

test('clearing an old login error allows retry without cancelling a pending login or session', async t => {
  let fail = true;
  let finish;
  const { store } = setup(t, config => {
    if (fail) throw new AxiosError('Synthetic failure', undefined, undefined, undefined, { status: 401 });
    if (config.url === '/auth/login') return new Promise(resolve => { finish = resolve; });
    return user;
  });
  await store.dispatch(signIn(credentials));
  assert.equal(store.getState().auth.status, 'failed');
  assert.ok(store.getState().auth.error);

  store.dispatch(clearLoginError());
  assert.deepEqual(store.getState().auth, {
    ...initialAuthState,
    session: null, status: 'idle', error: null, requestId: null,
  });

  fail = false;
  const pending = store.dispatch(signIn(credentials));
  const loadingState = store.getState().auth;
  store.dispatch(clearLoginError());
  assert.deepEqual(store.getState().auth, loadingState);
  assert.equal(store.getState().auth.status, 'loading');
  finish({ token });
  await pending;

  store.dispatch(clearLoginError());
  assert.deepEqual(store.getState().auth.session, { token, user });
});

test('only user ID 1 is admin and logout or user switching removes that role', async t => {
  let currentUser = { id: 1, username: 'admin-user' };
  const { store } = setup(t, config => config.url === '/auth/login'
    ? { token: `header.${Buffer.from(JSON.stringify({
      sub: currentUser.id, user: currentUser.username,
    })).toString('base64url')}.signature` }
    : currentUser);

  assert.equal(selectIsAdmin(store.getState()), false);
  await store.dispatch(signIn({ username: currentUser.username, password: 'synthetic-password' }));
  assert.equal(selectIsAdmin(store.getState()), true);

  store.dispatch(signOut());
  assert.equal(selectIsAdmin(store.getState()), false);

  currentUser = user;
  await store.dispatch(signIn(credentials));
  assert.equal(selectIsAdmin(store.getState()), false);
  assert.equal(store.getState().auth.session.user.id, 2);
});

test('safe errors leave the session empty and a failed login can be retried', async t => {
  let failure;
  const { store, actions } = setup(t, config => {
    if (failure) throw failure;
    return config.url === '/auth/login' ? { token } : user;
  });
  for (const [error, message] of [
    [new AxiosError('private request details', undefined, undefined, undefined, { status: 401 }),
      'Incorrect username or password.'],
    [new AxiosError('private request details', 'ERR_NETWORK'),
      'Cannot reach the login service. Please try again.'],
    [new AxiosError('private request details', 'ECONNABORTED'),
      'The request timed out. Please try again.'],
    [new AxiosError('private request details', undefined, undefined, undefined, { status: 500 }),
      'The login service is unavailable. Please try again.'],
    [new Error('private request details'), 'An unexpected login error occurred. Please try again.'],
  ]) {
    failure = error;
    await store.dispatch(signIn(credentials));
    assert.deepEqual(store.getState().auth, {
      ...initialAuthState,
      session: null, status: 'failed', error: message, requestId: null,
    });
  }
  assert.equal(JSON.stringify(actions).includes('private request details'), false);
  failure = null;
  await store.dispatch(signIn(credentials));
  assert.deepEqual(store.getState().auth.session, { token, user });
  assert.equal(store.getState().auth.error, null);
});

test('invalid responses and mismatched users cannot establish a session', async t => {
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
    await store.dispatch(signIn(credentials));
    assert.equal(store.getState().auth.session, null);
    assert.equal(store.getState().auth.status, 'failed');
    assert.ok(store.getState().auth.error);
  }
});

test('duplicate submissions and late login responses cannot undo logout', async t => {
  let finish;
  const { store, requests } = setup(t, () => new Promise(resolve => { finish = resolve; }));
  const pending = store.dispatch(signIn(credentials));
  await store.dispatch(signIn(credentials));
  assert.equal(requests.length, 1);
  store.dispatch(signOut());
  finish({ token });
  await pending;
  assert.equal(requests.length, 1);
  assert.equal(store.getState().auth.session, null);
  assert.equal(store.getState().auth.status, 'idle');
});

test('an old user lookup cannot replace a newer login or its error', async t => {
  let finishUser;
  let lookupStarted;
  const started = new Promise(resolve => { lookupStarted = resolve; });
  let failNewLogin = false;
  const { store } = setup(t, config => {
    if (config.url === '/auth/login') {
      if (failNewLogin) throw new AxiosError('Synthetic failure', undefined, undefined, undefined, { status: 401 });
      return { token };
    }
    lookupStarted();
    return new Promise(resolve => { finishUser = resolve; });
  });
  const oldLogin = store.dispatch(signIn(credentials));
  await started;
  store.dispatch(signOut());
  failNewLogin = true;
  await store.dispatch(signIn(credentials));
  finishUser(user);
  await oldLogin;
  assert.equal(store.getState().auth.session, null);
  assert.equal(store.getState().auth.error, 'Incorrect username or password.');
});

test('protected actions reject guests and non-admin settings changes, including after logout', () => {
  const product = { id: 1, title: 'Sample', category: 'Sample', image: 'sample.svg', price: 12.34 };
  const signedInAuth = id => ({
    ...initialAuthState,
    session: { token: 'synthetic-token', user: { id, username: `user-${id}` } },
    status: 'idle', error: null, requestId: null,
  });
  const createStore = auth => configureStore({
    reducer: { auth: authReducer, cart: cartReducer, settings: settingsReducer },
    preloadedState: { auth },
    middleware: defaults => defaults().concat(accessMiddleware),
  });
  const mutations = [
    addItem({ userId: 2, product }),
    increaseQuantity({ userId: 2, productId: 1 }),
    decreaseQuantity({ userId: 2, productId: 1 }),
    removeItem({ userId: 2, productId: 1 }),
  ];
  const normalUser = createStore(signedInAuth(2));
  assert.throws(() => normalUser.dispatch(setProductLimit(10)), /Only the admin/);
  assert.equal(normalUser.getState().settings, 20);
  normalUser.dispatch(mutations[0]);
  normalUser.dispatch(mutations[0]);
  normalUser.dispatch(mutations[1]);
  normalUser.dispatch(mutations[2]);
  assert.equal(selectCartItems(normalUser.getState())[0].quantity, 2);
  const ownCart = normalUser.getState().cart;
  for (const action of mutations) {
    assert.throws(() => normalUser.dispatch({
      ...action, payload: { ...action.payload, userId: 1 },
    }), /only change your own cart/);
    assert.equal(normalUser.getState().cart, ownCart);
  }

  normalUser.dispatch(signOut());
  const before = normalUser.getState();
  for (const action of mutations) {
    assert.throws(() => normalUser.dispatch(action), /Log in/);
    assert.equal(normalUser.getState(), before);
  }
  assert.throws(() => normalUser.dispatch(setProductLimit(10)), /Only the admin/);
  assert.equal(normalUser.getState().cart.byUserId[2][0].quantity, 2);
  assert.deepEqual(selectCartItems(normalUser.getState()), []);
  assert.equal(selectCartTotal(normalUser.getState()), 0);

  const admin = createStore(signedInAuth(1));
  admin.dispatch(setProductLimit(10));
  admin.dispatch(addItem({ userId: 1, product }));
  admin.dispatch(removeItem({ userId: 1, productId: 1 }));
  assert.equal(admin.getState().settings, 10);
  assert.deepEqual(selectCartItems(admin.getState()), []);
  assert.throws(() => admin.dispatch(addItem({ userId: 2, product })), /only change your own cart/);
  admin.dispatch(signOut());
  assert.throws(() => admin.dispatch(setProductLimit(20)), /Only the admin/);
  assert.equal(admin.getState().settings, 10);
});

test('user carts keep independent snapshots, quantities and totals across account selection', () => {
  const product = {
    id: 1, title: 'Sample', category: 'Sample', image: 'sample.svg',
    price: 12.34, description: 'Not saved', rating: { rate: 4, count: 10 },
  };
  const authFor = id => ({
    ...initialAuthState,
    session: { token: 'synthetic-token', user: { id, username: `user-${id}` } },
    status: 'idle', error: null, requestId: null,
  });
  let state = { auth: authFor(1), cart: cartReducer(undefined, { type: 'init' }) };
  const dispatch = action => { state = { ...state, cart: cartReducer(state.cart, action) }; };
  assert.deepEqual(selectCartItems(state), []);
  dispatch(addItem({ userId: 1, product }));
  dispatch(addItem({ userId: 1, product }));
  assert.equal(selectCartTotal(state), 24.68);
  assert.deepEqual(selectCartItems(state)[0], {
    id: 1, title: 'Sample', category: 'Sample', image: 'sample.svg', price: 12.34, quantity: 2,
  });
  const firstUserCart = selectCartItems(state);

  state.auth = authFor(2);
  assert.deepEqual(selectCartItems(state), []);
  dispatch(addItem({ userId: 2, product: { ...product, price: 0.1 } }));
  dispatch(increaseQuantity({ userId: 2, productId: 1 }));
  dispatch(increaseQuantity({ userId: 2, productId: 1 }));
  assert.equal(selectCartTotal(state), 0.3);
  dispatch(decreaseQuantity({ userId: 2, productId: 1 }));
  assert.equal(selectCartTotal(state), 0.2);
  dispatch(removeItem({ userId: 2, productId: 1 }));
  assert.deepEqual(selectCartItems(state), []);
  dispatch(addItem({ userId: 2, product }));
  dispatch(decreaseQuantity({ userId: 2, productId: 1 }));
  assert.deepEqual(selectCartItems(state), []);
  assert.equal(state.cart.byUserId[1], firstUserCart);

  state.auth = authReducer(state.auth, signOut());
  assert.deepEqual(selectCartItems(state), []);
  assert.equal(selectCartTotal(state), 0);
  state.auth = authFor(1);
  assert.equal(selectCartItems(state), firstUserCart);
  assert.equal(selectCartTotal(state), 24.68);
});
