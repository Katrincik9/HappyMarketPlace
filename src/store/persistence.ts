import { createTransform } from 'redux-persist';
import type { AuthState } from '../types/authTypes.ts';
import type { CartItem, CartState } from '../types/productTypes.ts';
import { initialAuthState } from './authSlice.ts';
import { readTokenIdentity } from '../services/session.ts';
import type { SettingsState } from './settingsSlice.ts';
import { isPositiveInteger, isRecord, ResponseError } from '../services/validation.ts';
import { DEFAULT_PRODUCT_LIMIT, isValidProductLimit } from '../constants/productLimit.ts';
import type { RootState } from './store.ts';
import { readToken, saveToken } from '../services/tokenStorage.ts';

type SavedCart = { userId: number; items: CartItem[] };

export function createSessionPersistence() {
  const legacyAuthTransform = createTransform<AuthState, unknown, RootState, Record<string, unknown>>(
    () => undefined,
    (value, _key, rawState) => {
      if (!Object.hasOwn(rawState, 'cart')) restoreLegacyToken(legacyToken(value));
      return initialAuthState;
    },
    { whitelist: ['auth'] },
  );
  const cartTransform = createTransform<CartState, unknown, RootState, Record<string, unknown>>(
    (cart, _key, state): SavedCart | null => {
      const token = readToken();
      const userId = state.auth?.id ?? savedUserId(token);
      if (typeof token !== 'string' || userId === null) return null;
      return { userId, items: cart.byUserId[userId] ?? [] };
    },
    (value, _key, rawState) => {
      if (isRecord(value) && Object.hasOwn(value, 'token')) {
        restoreLegacyToken(value.token);
      } else {
        const legacyAuth: unknown = typeof rawState.auth === 'string' ? JSON.parse(rawState.auth) : null;
        restoreLegacyToken(legacyToken(legacyAuth));
      }
      const userId = savedUserId(readToken());
      if (userId === null) return { byUserId: {} };
      if (isRecord(value) && Object.hasOwn(value, 'userId')) {
        if (value.userId !== userId) {
          console.warn('Saved cart owner does not match the token; discarding this cart.');
          return { byUserId: {} };
        }
        return restoreCart({ byUserId: { [userId]: value.items } });
      }
      const cart = restoreCart(value);
      const items = cart.byUserId[userId];
      return { byUserId: items === undefined ? {} : { [userId]: items } };
    },
    { whitelist: ['cart'] },
  );
  return {
    transforms: [legacyAuthTransform, cartTransform],
    cartTransform,
  };
}

function restoreLegacyToken(value: unknown): void {
  if (readToken() !== null || value === null) return;
  if (typeof value !== 'string') {
    console.warn('Invalid previous saved token; discarding its saved session.');
    return;
  }
  saveToken(value);
}

function legacyToken(value: unknown): unknown {
  if (isRecord(value) && value.session === null) return null;
  return isRecord(value) && isRecord(value.session) ? value.session.token : value;
}

function savedUserId(token: unknown): number | null {
  if (token === null) return null;
  if (typeof token !== 'string') {
    console.warn('Invalid saved token; discarding its saved cart.');
    return null;
  }
  try {
    return readTokenIdentity(token).id;
  } catch (error) {
    if (!(error instanceof ResponseError)) throw error;
    console.warn('Invalid saved token; discarding its saved cart.');
    return null;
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
  };
  if (!isRecord(value) || !isRecord(value.byUserId)) {
    console.warn('Invalid saved cart structure; discarding saved carts.');
    return cart;
  }

  for (const [owner, items] of Object.entries(value.byUserId)) {
    const userId = Number(owner);

    if (!isPositiveInteger(userId) || String(userId) !== owner) {
      console.warn('Invalid saved cart user ID; discarding this entry.');
      continue;
    }

    const validItems = Array.isArray(items) && items.every(isCartItem) && new Set(items.map(item => item.id)).size === items.length;
    if (!validItems) {
      console.warn('Invalid saved cart items; discarding this user cart.');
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

export const settingsTransform = createTransform<SettingsState, unknown>(
  settings => settings,
  restoreSettings,
  { whitelist: ['settings'] },
);
