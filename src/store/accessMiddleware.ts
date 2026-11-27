import { isAnyOf, type Middleware } from '@reduxjs/toolkit';
import { selectIsAdmin } from './authSlice.ts';
import { addItem, decreaseQuantity, increaseQuantity, removeItem, restoreCart } from './cartSlice.ts';
import { setProductLimit } from './settingsSlice.ts';
import type { RootState } from './store.ts';
import { saveCart } from '../services/cartStorage.ts';

const isCartAction = isAnyOf(addItem, increaseQuantity, decreaseQuantity, removeItem);

export const accessMiddleware: Middleware<object, RootState> = store => next => action => {
  const state = store.getState();
  if (setProductLimit.match(action) && !selectIsAdmin(state)) {
    throw new Error('Only the admin can change the product limit.');
  }
  if (isCartAction(action)) {
    if (!state.auth) throw new Error('Log in to change the cart.');
    if (action.payload.userId !== state.auth.id || state.cart?.userId !== state.auth.id) {
      throw new Error('You can only change your own cart.');
    }
    const previousCart = store.getState().cart;
    const result = next(action);
    const updatedCart = store.getState().cart;

    if (updatedCart !== previousCart && updatedCart) {
      try {
        saveCart(updatedCart.userId, updatedCart.items);
      } catch (error) {
        next(restoreCart(previousCart));
        throw error;
      }
    }

    return result;
  }
  return next(action);
};
