import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthState, AppUser } from '../types/authTypes.ts';

export const initialAuthState = null as AuthState;

const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuthState,
  reducers: {
    setAuthenticatedUser(_state, { payload }: PayloadAction<AppUser>) {
      return payload;
    },
    signOut() {
      return null;
    },
  },
});

export const { setAuthenticatedUser, signOut } = authSlice.actions;
export default authSlice.reducer;

export const selectIsAdmin = (state: { auth: AuthState }) => state.auth?.id === 1;
