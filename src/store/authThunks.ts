import { login as loginUserViaApi} from '../services/api/authApi.ts';
import { resolveSession } from '../services/session.ts';
import { readToken, saveToken } from '../services/tokenStorage.ts';
import type { LoginCredentials, AppUser } from '../types/authTypes.ts';
import type { AppThunk } from './store.ts';
import { setAuthenticatedUser } from './authSlice.ts';

export function signIn(credentials: LoginCredentials, signal?: AbortSignal): AppThunk<Promise<AppUser>> {
  return async dispatch => {
    const { token } = await loginUserViaApi({
      username: credentials.username.trim(),
      password: credentials.password,
    }, signal);
    const user = await resolveSession(token, signal);
    signal?.throwIfAborted();
    saveToken(token);
    dispatch(setAuthenticatedUser(user));
    return user;
  };
}

export function verifyToken(signal?: AbortSignal): AppThunk<Promise<AppUser | null>> {
  return async () => {
    const token = readToken();
    if (token === null) return null;
    return resolveSession(token, signal);
  };
}
