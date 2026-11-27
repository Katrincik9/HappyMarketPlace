import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthState, AppUser } from '../types/authTypes.ts';
import type { CartItem } from '../types/productTypes.ts';

export const initialAuthState = null as AuthState;

const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuthState,
  reducers: {
    setAuthenticatedUser(_state, { payload }: PayloadAction<{ user: AppUser; items: CartItem[] }>) {
      return payload.user;
    },
    signOutAuthenticatedUser() {
      return null;
    },
  },
});

export const { setAuthenticatedUser, signOutAuthenticatedUser } = authSlice.actions;
export default authSlice.reducer;

export const selectIsAdmin = (state: { auth: AuthState }) => state.auth?.id === 1;
