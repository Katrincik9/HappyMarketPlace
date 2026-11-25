import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Product } from '../types/productTypes.ts';

const initialState: Product[] = [];

const productsSlice = createSlice({
  name: 'products',
  initialState,
  reducers: {
    setProducts(_state, { payload }: PayloadAction<Product[]>) {
      return payload;
    },
  },
});

export const { setProducts } = productsSlice.actions;
export const selectProducts = (state: { products: Product[] }) => state.products;
export default productsSlice.reducer;
