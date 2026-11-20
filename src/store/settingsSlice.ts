import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_PRODUCT_LIMIT, isValidProductLimit } from '../constants/productLimit.ts';

export type SettingsState = number;

const initialState: SettingsState = DEFAULT_PRODUCT_LIMIT;

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setProductLimit: (_state, action: PayloadAction<number>) => {
      if (!isValidProductLimit(action.payload)) {
        throw new RangeError('Invalid product limit.');
      }

      return action.payload;
    },
  },
});

export const { setProductLimit } = settingsSlice.actions;
export default settingsSlice.reducer;