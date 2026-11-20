import { isAnyOf, type Middleware } from '@reduxjs/toolkit';
import { selectIsAdmin } from './authSlice.ts';
import { addItem, decreaseQuantity, increaseQuantity, removeItem, selectCartUnavailable } from './cartSlice.ts';
import { setProductLimit } from './settingsSlice.ts';
import type { RootState } from './store.ts';

const isCartAction = isAnyOf(addItem, increaseQuantity, decreaseQuantity, removeItem);

export const accessMiddleware: Middleware<object, RootState> = store => next => action => {
  const state = store.getState();
  if (setProductLimit.match(action) && !selectIsAdmin(state)) {
    throw new Error('Only the admin can change the product limit.');
  }
  if (isCartAction(action)) {
    if (!state.auth.session) throw new Error('Log in to change the cart.');
    if (action.payload.userId !== state.auth.session.user.id) {
      throw new Error('You can only change your own cart.');
    }
    if (selectCartUnavailable(state)) {
      throw new Error('Your saved cart is invalid and cannot be changed.');
    }
  }
  return next(action);
};
