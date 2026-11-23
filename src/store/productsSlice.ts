import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import axios from 'axios';
import { getProducts } from '../services/api/productsApi.ts';
import { ResponseError } from '../services/validation.ts';
import type { Product, ProductsState } from '../types/productTypes.ts';

const initialState: ProductsState = {
  items: [],
  status: 'idle',
  error: null,
  requestId: null,
  requestedLimit: null,
};

function productsErrorMessage(error: unknown): string {
  if (error instanceof ResponseError) return error.message;
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    if (!error.response) return 'Cannot reach the products service. Please try again.';
    return 'The products service is unavailable. Please try again.';
  }
  return 'An unexpected products error occurred. Please try again.';
}

export const loadProducts = createAsyncThunk<Product[], number, { rejectValue: string }>(
  'products/loadProducts',
  async (limit, { signal, rejectWithValue }) => {
    try {
      return await getProducts(limit, signal);
    } catch (error) {
      if (signal.aborted) throw error;
      return rejectWithValue(productsErrorMessage(error));
    }
  },
);

const productsSlice = createSlice({
  name: 'products',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(loadProducts.pending, (state, { meta }) => {
        state.items = [];
        state.status = 'loading';
        state.error = null;
        state.requestId = meta.requestId;
        state.requestedLimit = meta.arg;
      })

      .addCase(loadProducts.fulfilled, (state, { payload, meta }) => {
        if (state.requestId !== meta.requestId) return;
        state.items = payload;
        state.status = 'succeeded';
        state.error = null;
        state.requestId = null;
      })
      
      .addCase(loadProducts.rejected, (state, { payload, meta }) => {
        if (state.requestId !== meta.requestId) return;
        state.requestId = null;
        if (meta.aborted) {
          state.status = 'idle';
          state.error = null;
          state.requestedLimit = null;
        } else {
          state.status = 'failed';
          state.error = payload ?? 'An unexpected products error occurred. Please try again.';
        }
      });
  },
});

export const selectProductsState = (state: { products: ProductsState }) => state.products;
export const selectProducts = (state: { products: ProductsState }) => state.products.items;
export default productsSlice.reducer;
