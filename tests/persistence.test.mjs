import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { AxiosError } from 'axios';
import authReducer, { clearLoginError, initialAuthState, restoreSession, signIn, signOut } from '../src/store/authSlice.ts';
import cartReducer, { addItem, selectCartItems } from '../src/store/cartSlice.ts';
import settingsReducer, { setProductLimit } from '../src/store/settingsSlice.ts';
import { accessMiddleware } from '../src/store/accessMiddleware.ts';
import { apiClient } from '../src/services/api/apiClient.ts';
import {
  authTransform, cartTransform, settingsTransform, restoreAuth, restoreCart, restoreSettings,
} from '../src/store/persistence.ts';

const user = { id: 2, username: 'saved-user' };
const token = `header.${Buffer.from(JSON.stringify({ sub: 2, user: user.username })).toString('base64url')}.signature`;
const session = { token, user };
const product = { id: 1, title: 'Saved', category: 'Sample', image: 'sample.svg', price: 12.34, quantity: 2 };

function setup(t, respond, candidate = session) {
  const previous = apiClient.defaults.adapter;
  const requests = [];
  apiClient.defaults.adapter = async config => {
    requests.push(config.url);
    return { data: await respond(config), status: 200, statusText: 'OK', headers: {}, config };
  };
  t.after(() => { apiClient.defaults.adapter = previous; });
  const store = configureStore({
    reducer: { auth: authReducer, cart: cartReducer, settings: settingsReducer },
    preloadedState: {
      auth: restoreAuth({ session: candidate, status: 'loading', error: 'Old', requestId: 'old' }),
      cart: restoreCart({ byUserId: { 2: [product], 3: [{ ...product, quantity: 4 }] } }),
    },
    middleware: defaults => defaults().concat(accessMiddleware),
  });
  return { store, requests };
}

test('auth persistence filters temporary fields and retains only an unverified candidate', () => {
  const restored = restoreAuth({ session, status: 'loading', error: 'Old', requestId: 'old' });
  assert.equal(restored.session, null);
  assert.equal(restored.status, 'idle');
  assert.equal(restored.error, null);
  assert.equal(restored.requestId, null);
  assert.deepEqual(restored.restoration.candidate, session);
  assert.equal(restored.restoration.status, 'pending');
  assert.deepEqual(authTransform.in(restored, 'auth', {}), { session });
  assert.deepEqual(authTransform.in({ ...initialAuthState, session }, 'auth', {}), { session });
  assert.deepEqual(authTransform.in(initialAuthState, 'auth', {}), { session: null });
  assert.deepEqual(restoreAuth({ session: null }), initialAuthState);
  for (const bad of [null, {}, { session: { token: 'bad', user } }, {
    session: { token, user: { ...user, id: 3 } },
  }]) {
    const auth = restoreAuth(bad);
    assert.equal(auth.session, null);
    assert.equal(auth.restoration.status, 'failed');
    assert.ok(auth.restoration.error);
  }
});

test('saved cart validation quarantines only affected owners and preserves their original values on save', () => {
  for (const bad of [
    [{ ...product, quantity: 0 }], [{ ...product, quantity: 1.5 }],
    [{ ...product, price: -1 }], [{ ...product, price: '12' }],
    [{ ...product, image: '' }], [product, product], null,
  ]) {
    const saved = { byUserId: { 2: bad, 3: [product] } };
    const cart = restoreCart(saved);
    assert.ok(Object.hasOwn(cart.recovery.unavailableByUserId, 2));
    assert.deepEqual(cart.byUserId[3], [product]);
    assert.deepEqual(cartTransform.in(cart, 'cart', {}), saved);
    const auth = { ...initialAuthState, session };
    assert.deepEqual(selectCartItems({ auth, cart }), []);
    const store = configureStore({
      reducer: { auth: authReducer, cart: cartReducer },
      preloadedState: { auth, cart },
      middleware: defaults => defaults().concat(accessMiddleware),
    });
    assert.throws(() => store.dispatch(addItem({ userId: 2, product })), /invalid/);
    assert.deepEqual(cartTransform.in(store.getState().cart, 'cart', {}), saved);
  }
  for (const bad of [null, [], { byUserId: { '02': [product] } }, { byUserId: { '-1': [product] } }]) {
    const cart = restoreCart(bad);
    assert.deepEqual(cart.recovery.invalidSavedCart, { value: bad });
    assert.deepEqual(cartTransform.in(cart, 'cart', {}), bad);
  }
});

test('missing limits default to 20, invalid saved limits recover, and updates stay valid', t => {
  t.mock.method(console, 'warn', () => {});
  const initialSettings = settingsReducer(undefined, { type: '@@init' });
  assert.equal(initialSettings, 20);
  for (const bad of [null, '15', 9, 21, 12.5, {}, [], NaN, Infinity]) {
    const state = restoreSettings(bad);
    assert.equal(state, 20);
    const saved = settingsTransform.in(state, 'settings', {});
    assert.equal(saved, 20);
    assert.equal(restoreSettings(saved), 20);
    assert.equal(settingsReducer(state, setProductLimit(12)), 12);
    assert.throws(() => settingsReducer(initialSettings, setProductLimit(bad)), RangeError);
  }
  for (const limit of [10, 15, 20]) {
    const state = restoreSettings(limit);
    assert.equal(state, limit);
    assert.equal(settingsTransform.in(state, 'settings', {}), limit);
    assert.equal(settingsReducer(initialSettings, setProductLimit(limit)), limit);
  }
});

test('restoration verifies once before exposing a cart and ignores old transient fields', async t => {
  let finish;
  const { store, requests } = setup(t, () => new Promise(resolve => { finish = resolve; }));
  assert.deepEqual(selectCartItems(store.getState()), []);
  const pending = store.dispatch(restoreSession());
  await store.dispatch(restoreSession());
  await store.dispatch(signIn({ username: 'other', password: 'synthetic-password' }));
  store.dispatch(clearLoginError());
  assert.equal(store.getState().auth.restoration.status, 'checking');
  assert.deepEqual(authTransform.in(store.getState().auth, 'auth', {}), { session });
  assert.deepEqual(requests, ['/users/2']);
  finish(user);
  await pending;
  assert.deepEqual(store.getState().auth.session, session);
  assert.equal(store.getState().auth.restoration.status, 'idle');
  assert.deepEqual(selectCartItems(store.getState()), [product]);
});

test('network restore failure preserves candidate and carts, survives error clearing, and allows retry', async t => {
  let fail = true;
  const { store } = setup(t, () => {
    if (fail) throw new AxiosError('Private network details', 'ERR_NETWORK');
    return user;
  });
  const carts = store.getState().cart;
  await store.dispatch(restoreSession());
  store.dispatch(clearLoginError());
  assert.equal(store.getState().auth.session, null);
  assert.equal(store.getState().auth.restoration.status, 'failed');
  assert.ok(store.getState().auth.restoration.error);
  assert.deepEqual(authTransform.in(store.getState().auth, 'auth', {}), { session });
  fail = false;
  await store.dispatch(restoreSession());
  assert.deepEqual(store.getState().auth.session, session);
  assert.equal(store.getState().cart, carts);
});

test('logout and a newer login beat late restoration success or failure', async t => {
  for (const failure of [false, true]) {
    let finish;
    let restoring = true;
    const { store } = setup(t, config => {
      if (restoring) return new Promise((resolve, reject) => {
        finish = () => failure ? reject(new AxiosError('Old failure')) : resolve(user);
      });
      return config.url === '/auth/login' ? { token } : user;
    });
    const pending = store.dispatch(restoreSession());
    store.dispatch(signOut());
    assert.deepEqual(authTransform.in(store.getState().auth, 'auth', {}), { session: null });
    restoring = false;
    await store.dispatch(signIn({ username: user.username, password: 'synthetic-password' }));
    const latest = store.getState().auth;
    finish();
    await pending;
    assert.deepEqual(store.getState().auth, latest);
    assert.deepEqual(store.getState().auth.session, session);
  }
});

test('mismatched restored user stays unavailable and requires sign-in again without erasing carts', async t => {
  const { store } = setup(t, () => ({ ...user, username: 'different' }));
  const carts = store.getState().cart;
  await store.dispatch(restoreSession());
  assert.equal(store.getState().auth.session, null);
  assert.equal(store.getState().auth.restoration.status, 'failed');
  assert.equal(store.getState().auth.restoration.candidate, null);
  assert.deepEqual(authTransform.in(store.getState().auth, 'auth', {}), { session: null });
  assert.equal(store.getState().cart, carts);
});
