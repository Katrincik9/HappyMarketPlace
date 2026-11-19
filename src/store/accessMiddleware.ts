import { isAnyOf, type Middleware } from '@reduxjs/toolkit';
import { selectIsAdmin } from './authSlice.ts';
import { addItem, decreaseQuantity, increaseQuantity, removeItem } from './cartSlice.ts';
import { setProductLimit } from './settingsSlice.ts';
import type { AuthState } from '../types/authTypes.ts';

const isCartAction = isAnyOf(addItem, increaseQuantity, decreaseQuantity, removeItem);

export const accessMiddleware: Middleware<object, { auth: AuthState }> = store => next => action => {
  const state = store.getState();
  if (setProductLimit.match(action) && !selectIsAdmin(state)) {
    throw new Error('Only the admin can change the product limit.');
  }
  if (isCartAction(action) && !state.auth.session) {
    throw new Error('Log in to change the cart.');
  }
  return next(action);
};
