import { createSlice, nanoid, type PayloadAction, type ThunkAction, type UnknownAction } from '@reduxjs/toolkit';
import axios from 'axios';
import type { AuthState, LoginCredentials, Session } from '../types/authTypes.ts';
import { login } from '../services/api/authApi.ts';
import { resolveSession } from '../services/session.ts';
import { ResponseError } from '../services/validation.ts';
import type { RootState } from './store.ts';

const initialState: AuthState = {
  session: null,
  status: 'idle',
  error: null,
  requestId: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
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
      return initialState;
    },
  },
});

const { loginStarted, loginSucceeded, loginFailed } = authSlice.actions;
export const { clearLoginError, signOut } = authSlice.actions;
export default authSlice.reducer;

export const selectIsAdmin = (state: { auth: AuthState }) =>
  state.auth.session?.user.id === 1;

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

type SignInThunk = ThunkAction<Promise<void>, RootState, unknown, UnknownAction>;

export function signIn(credentials: LoginCredentials): SignInThunk {
  return async (dispatch, getState) => {
    const { status, session: currentSession } = getState().auth;
    if (status === 'loading' || currentSession) return;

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
      dispatch(loginFailed({ requestId, message}));
    }
  };
}
