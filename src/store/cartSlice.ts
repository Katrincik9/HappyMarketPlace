import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CartItem, CartState, Product } from '../types/productTypes';
import { calculateTotal } from '../services/currency.ts';
import type { RootState } from './store.ts';
import { setAuthenticatedUser, signOutAuthenticatedUser } from './authSlice.ts';

const initialState = null as CartState;

type CartProduct = { 
  userId: number; 
  productId: number 
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem(state, { payload: { userId, product } }: PayloadAction<{ userId: number; product: Product }>) {
      if (!state || state.userId !== userId) return;
      const items = state.items;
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
      if (!state || state.userId !== userId) return;
      const item = state.items.find(item => item.id === productId);
      if (item) {
        item.quantity += 1;
      }
    },

    decreaseQuantity(state, { payload: { userId, productId } }: PayloadAction<CartProduct>) {
      if (!state || state.userId !== userId) return;
      const items = state.items;

      const item = items.find(item => item.id === productId);
      if (!item) return;
      
      if (item.quantity > 1) {
        item.quantity -= 1;
      } else {
        state.items = items.filter(item => item.id !== productId);
      }
    },
    
    removeItem(state, { payload: { userId, productId } }: PayloadAction<CartProduct>) {
      if (!state || state.userId !== userId) return;
      state.items = state.items.filter(item => item.id !== productId);
    },
    restoreCart(_state, { payload }: PayloadAction<CartState>) {
      return payload;
    },
  },
  extraReducers: builder => {
    builder.addCase(setAuthenticatedUser, (_state, { payload }) => ({
      userId: payload.user.id,
      items: payload.items,
    }));
    builder.addCase(signOutAuthenticatedUser, () => null);
  },
});

export const { addItem, increaseQuantity, decreaseQuantity, removeItem, restoreCart } = cartSlice.actions;
export default cartSlice.reducer;

const emptyCart: CartItem[] = [];

export const selectCartItems = (state: RootState) =>
  state.auth && state.cart?.userId === state.auth.id ? state.cart.items : emptyCart;

export const selectCartTotal = (state: RootState) =>
  calculateTotal(selectCartItems(state));
