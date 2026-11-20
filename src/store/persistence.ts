import { createTransform } from 'redux-persist';
import type { AuthState, Session } from '../types/authTypes.ts';
import type { CartItem, CartState } from '../types/productTypes.ts';
import { initialAuthState } from './authSlice.ts';
import type { SettingsState } from './settingsSlice.ts';
import { readTokenIdentity } from '../services/session.ts';
import { isPositiveInteger, isRecord, ResponseError } from '../services/validation.ts';
import { DEFAULT_PRODUCT_LIMIT, isValidProductLimit } from '../constants/productLimit.ts';

function readSavedSession(value: unknown): Session {
  if (!isRecord(value) || typeof value.token !== 'string'
    || !isRecord(value.user) || !isPositiveInteger(value.user.id)
    || typeof value.user.username !== 'string' || !value.user.username.trim()) {
    throw new ResponseError('Your saved session is invalid. Please sign in again.');
  }
  const identity = readTokenIdentity(value.token);
  if (identity.id !== value.user.id || identity.username !== value.user.username) {
    throw new ResponseError('Your saved identity does not match the token. Please sign in again.');
  }
  return { token: value.token, user: identity };
}

export function restoreAuth(value: unknown): AuthState {
  if (isRecord(value) && value.session === null) return initialAuthState;
  try {
    const candidate = readSavedSession(isRecord(value) ? value.session : undefined);
    return {
      ...initialAuthState,
      restoration: { candidate, status: 'pending', error: null, requestId: null },
    };
  } catch (error) {
    if (!(error instanceof ResponseError)) throw error;
    return {
      ...initialAuthState,
      restoration: { candidate: null, status: 'failed', error: error.message, requestId: null },
    };
  }
}

function isCartItem(value: unknown): value is CartItem {
  return isRecord(value) && isPositiveInteger(value.id) && isPositiveInteger(value.quantity)
    && typeof value.price === 'number' && Number.isFinite(value.price) && value.price >= 0
    && typeof value.title === 'string' && value.title.trim().length > 0
    && typeof value.category === 'string' && value.category.trim().length > 0
    && typeof value.image === 'string' && value.image.trim().length > 0;
}

export function restoreCart(value: unknown): CartState {
  const cart: CartState = {
    byUserId: {},
    recovery: { unavailableByUserId: {}, invalidSavedCart: null },
  };
  if (!isRecord(value) || !isRecord(value.byUserId)) {
    cart.recovery.invalidSavedCart = { value };
    return cart;
  }

  for (const [owner, items] of Object.entries(value.byUserId)) {
    const userId = Number(owner);

    if (!isPositiveInteger(userId) || String(userId) !== owner) {
      cart.recovery.invalidSavedCart = { value };
      return cart;
    }

    const validItems = Array.isArray(items) && items.every(isCartItem) && new Set(items.map(item => item.id)).size === items.length;
    if (!validItems) {
      cart.recovery.unavailableByUserId[owner] = items;
      continue;
    }

    cart.byUserId[userId] = items.map(({ id, title, category, image, price, quantity }) => ({
        id, title, category, image, price, quantity,
      }),
    );
  }
  return cart;
}

export function restoreSettings(value: unknown): SettingsState {
  if (typeof value === 'number' && isValidProductLimit(value)) return value;
  console.warn('Invalid saved product limit; restoring the default of 20.');
  return  DEFAULT_PRODUCT_LIMIT;
}

export const authTransform = createTransform<AuthState, unknown>(
  auth => ({ session: auth.session ?? auth.restoration.candidate }),
  restoreAuth,
  { whitelist: ['auth'] },
);

export const cartTransform = createTransform<CartState, unknown>(
  cart => cart.recovery.invalidSavedCart !== null ? cart.recovery.invalidSavedCart.value : {
    byUserId: { ...cart.byUserId, ...cart.recovery.unavailableByUserId },
  },
  restoreCart,
  { whitelist: ['cart'] },
);

export const settingsTransform = createTransform<SettingsState, unknown>(
  settings => settings,
  restoreSettings,
  { whitelist: ['settings'] },
);
