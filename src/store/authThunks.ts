import * as authApi from '../services/api/authApi.ts';
import * as localStorage from '../services/tokenStorage.ts';
import type { LoginCredentials, AppUser, UserIdentity } from '../types/authTypes.ts';
import type { AppThunk } from './store.ts';
import { setAuthenticatedUser, signOutAuthenticatedUser } from './authSlice.ts';
import { getCart } from '../services/cartStorage.ts';
import { getUserFromToken } from '../services/tokenDecoder.ts';
import { ResponseError } from '../services/validation.ts';

type TokenFailure = { storageError: string };

export function signOut(): AppThunk<TokenFailure | null> {
  return dispatch => {
    try {
      localStorage.removeToken();
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      return { storageError: 'Cannot remove your saved session. Please try again.' };
    }
    dispatch(signOutAuthenticatedUser());
    return null;
  };
}

export function signIn(credentials: LoginCredentials, signal?: AbortSignal): AppThunk<Promise<AppUser | TokenFailure>> {
  return async dispatch => {
    const { token } = await authApi.loginAndGetToken({
      username: credentials.username.trim(),
      password: credentials.password,
    }, signal);

    const userFromToken = getUserFromToken(token);
    const userFromApi = await authApi.fetchUser(userFromToken, signal);

    signal?.throwIfAborted();

    const items = getCart(userFromApi.id);

    try {
      localStorage.saveToken(token);
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      return { storageError: 'Cannot save your session. Please try again.' };
    }

    dispatch(setAuthenticatedUser({ user: userFromApi, items }));
    return userFromApi;
  };
}

export function restoreSavedLogin(signal?: AbortSignal): AppThunk<Promise<AppUser | TokenFailure | null>> {
  return async (dispatch, getState) => {
    let token: string | null;

    try {
      token = localStorage.readToken();
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      return { storageError: 'Cannot read your saved session. Please try again.' };
    }

    if (token === null) return null;

    let userFromToken: UserIdentity;

    try {
      userFromToken = getUserFromToken(token);
    } catch (error) {
      if (!(error instanceof ResponseError)) throw error;

      signal?.throwIfAborted();

      const currentUser = getState().auth;
      if (currentUser) return currentUser;

      return dispatch(signOut());
    }

    const userFromApi = await authApi.fetchUser(userFromToken, signal);

    signal?.throwIfAborted();

    const currentUser = getState().auth;
    if (currentUser) return currentUser;

    const items = getCart(userFromApi.id);

    dispatch(setAuthenticatedUser({ user: userFromApi, items }));

    return userFromApi;
  };
}

