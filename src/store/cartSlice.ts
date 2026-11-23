import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CartState, Product } from '../types/productTypes';
import { calculateTotal } from '../services/currency.ts';
import type { RootState } from './store.ts';

const initialState: CartState = {
  byUserId: {},
  recovery: {
    unavailableByUserId: {},
    invalidSavedCart: null,
  },
};

type CartProduct = { 
  userId: number; 
  productId: number 
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem(state, { payload: { userId, product } }: PayloadAction<{ userId: number; product: Product }>) {
      const items = state.byUserId[userId] ??= [];
      const item = items.find(({ id }) => id === product.id);
      if (item) {
        item.quantity += 1;
      } else {
        items.push({
          id: product.id,
          title: product.title,
          category: product.category,
          image: product.image,
          price: product.price,
          quantity: 1,
        });
      }
    },

    increaseQuantity(state, { payload: { userId, productId } }: PayloadAction<CartProduct>) {
      const item = state.byUserId[userId]?.find(item => item.id === productId);
      if (item) {
        item.quantity += 1;
      }
    },

    decreaseQuantity(state, { payload: { userId, productId } }: PayloadAction<CartProduct>) {
      const items = state.byUserId[userId];
      if (!items) return;

      const item = items.find(item => item.id === productId);
      if (!item) return;
      
      if (item.quantity > 1) {
        item.quantity -= 1;
      } else {
        state.byUserId[userId] = items.filter(item => item.id !== productId);
      }
    },
    
    removeItem(state, { payload: { userId, productId } }: PayloadAction<CartProduct>) {
      const items = state.byUserId[userId];
      if (items) state.byUserId[userId] = items.filter(item => item.id !== productId);
    },
  },
});

export const { addItem, increaseQuantity, decreaseQuantity, removeItem } = cartSlice.actions;
export default cartSlice.reducer;

export const selectCartItems = (state: RootState) => {
  const userId = state.auth.session?.user.id;
  return userId === undefined || selectCartUnavailable(state)
    ? [] 
    : state.cart.byUserId[userId] ?? [];
};

export const selectCartTotal = (state: RootState) =>
  calculateTotal(selectCartItems(state));

export const selectCartUnavailable = (state: RootState) => {
  const userId = state.auth.session?.user.id;
  return state.cart.recovery.invalidSavedCart !== null
    || (userId !== undefined && Object.hasOwn(state.cart.recovery.unavailableByUserId, userId));
};
