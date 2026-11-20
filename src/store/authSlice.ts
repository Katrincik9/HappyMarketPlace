import { createSlice, nanoid, type PayloadAction, type ThunkAction, type UnknownAction } from '@reduxjs/toolkit';
import axios from 'axios';
import type { AuthState, LoginCredentials, Session } from '../types/authTypes.ts';
import { login } from '../services/api/authApi.ts';
import { resolveSession } from '../services/session.ts';
import { ResponseError } from '../services/validation.ts';
import type { RootState } from './store.ts';

export const initialAuthState: AuthState = {
  session: null,
  status: 'idle',
  error: null,
  requestId: null,
  restoration: { 
    candidate: null, 
    status: 'idle', 
    error: null, 
    requestId: null 
  },
};

const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuthState,
  reducers: {
    loginStarted(state, { payload }: PayloadAction<string>) {
      state.status = 'loading';
      state.error = null;
      state.requestId = payload;
    },

    loginSucceeded(state, { payload }: PayloadAction<{ requestId: string; session: Session }>) {
      if (state.requestId !== payload.requestId) return;
      state.session = payload.session;
      state.status = 'idle';
      state.error = null;
      state.requestId = null;
    },

    loginFailed(state, { payload }: PayloadAction<{ requestId: string; message: string }>) {
      if (state.requestId !== payload.requestId) return;
      state.session = null;
      state.status = 'failed';
      state.error = payload.message;
      state.requestId = null;
    },
    
    clearLoginError(state) {
      state.error = null;
      if (state.status === 'failed') state.status = 'idle';
    },

    signOut() {
      return initialAuthState;
    },

    restorationStarted(state, { payload }: PayloadAction<string>) {
      state.restoration.status = 'checking';
      state.restoration.error = null;
      state.restoration.requestId = payload;
    },

    restorationSucceeded(state, { payload }: PayloadAction<{ requestId: string; session: Session }>) {
      if (state.restoration.requestId !== payload.requestId) return;
      state.session = payload.session;
      state.restoration = initialAuthState.restoration;
    },

    restorationFailed(state, { payload }: PayloadAction<{ requestId: string; message: string; invalid: boolean }>) {
      if (state.restoration.requestId !== payload.requestId) return;
      state.restoration.status = 'failed';
      state.restoration.error = payload.message;
      state.restoration.requestId = null;
      if (payload.invalid) state.restoration.candidate = null;
    },
  },
});

const { loginStarted, loginSucceeded, loginFailed, restorationStarted, restorationSucceeded, restorationFailed, clearLoginError, signOut } = authSlice.actions;
export { clearLoginError, signOut };
export default authSlice.reducer;

export const selectIsAdmin = (state: { auth: AuthState }) => state.auth.session?.user.id === 1;

function loginErrorMessage(error: unknown): string {
  if (error instanceof ResponseError) return error.message;
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) return 'Incorrect username or password.';
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    if (!error.response) return 'Cannot reach the login service. Please try again.';
    return 'The login service is unavailable. Please try again.';
  }
  return 'An unexpected login error occurred. Please try again.';
}

type AuthThunk = ThunkAction<Promise<void>, RootState, unknown, UnknownAction>;

export function signIn(credentials: LoginCredentials): AuthThunk {
  return async (dispatch, getState) => {
    const { status, session, restoration } = getState().auth;
    if (status === 'loading' || session || restoration.status !== 'idle') return;

    const requestId = nanoid();
    dispatch(loginStarted(requestId));

    try {
      const { token } = await login({
        username: credentials.username.trim(),
        password: credentials.password,
      });

      if (getState().auth.requestId !== requestId) return;

      const session = await resolveSession(token);
      dispatch(loginSucceeded({ requestId, session }));
    } catch (error) {
      const message = loginErrorMessage(error);
      dispatch(loginFailed({ requestId, message }));
    }
  };
}

export function restoreSession(): AuthThunk {
  return async (dispatch, getState) => {
    const { candidate, status } = getState().auth.restoration;
    if (!candidate || (status !== 'pending' && status !== 'failed')) return;
    const requestId = nanoid();
    dispatch(restorationStarted(requestId));
    try {
      const session = await resolveSession(candidate.token);
      dispatch(restorationSucceeded({ requestId, session }));
    } catch (error) {
      const invalid = error instanceof ResponseError;

      dispatch(restorationFailed({
        requestId,
        message: invalid
          ? error.message
          : 'Cannot verify your saved session. Please retry or sign in again.',
        invalid,
      }));
    }
  };
}
