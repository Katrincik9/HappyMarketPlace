import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import axios from 'axios';
import { useAppDispatch, useAppStore } from '../hooks/useStore';
import { CartStorageError } from '../services/cartStorage';
import { ResponseError } from '../services/validation';
import { signIn, signOut, restoreSavedLogin } from '../store/authThunks';
import type { LoginCredentials } from '../types/authTypes';
import { AuthContext, type AuthContextValue } from './authContext';

function loginError(error: unknown): string {
  if (error instanceof ResponseError || error instanceof CartStorageError) {
    return error.message;
  }

  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) return 'Incorrect username or password.';
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    if (!error.response) return 'Cannot reach the login service. Please try again.';
    return 'The login service is unavailable. Please try again.';
  }
  return 'An unexpected login error occurred. Please try again.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const store = useAppStore();

  const [state, setState] = useState<Pick<AuthContextValue, 'status' | 'error'>>({
    status: 'checkingSavedLogin',
    error: null,
  });

  const verificationRequest = useRef<AbortController | null>(null);
  const loginRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const request = new AbortController();
    verificationRequest.current = request;

    async function checkSavedLogin() {
      try {
        const result = await dispatch(restoreSavedLogin(request.signal));

        if (request.signal.aborted) return;

        setState(result && 'storageError' in result
          ? { status: 'savedLoginCheckFailed', error: result.storageError }
          : { status: 'idle', error: null }
        );
      } catch (error) {
        if (request.signal.aborted) return;

        setState({
          status: 'savedLoginCheckFailed',
          error: error instanceof CartStorageError
            ? error.message
            : 'Cannot verify your saved login.',
        });
      } finally {
        if (verificationRequest.current === request) verificationRequest.current = null;
      }
    }

    void checkSavedLogin();
    
    return () => {
      request.abort();
      if (verificationRequest.current === request) verificationRequest.current = null;
    };
  }, [dispatch, store]);

  const login = useCallback(async (credentials: LoginCredentials) => {
    if (loginRequest.current) return;

    verificationRequest.current?.abort();
    verificationRequest.current = null;

    const request = new AbortController();
    loginRequest.current = request;

    setState({ status: 'loggingIn', error: null });

    try {
      const result = await dispatch(signIn(credentials, request.signal));

      if (!request.signal.aborted) return;

      setState('storageError' in result
        ? { status: 'loginFailed', error: result.storageError }
        : { status: 'idle', error: null }
      );
    } catch (error) {
      if (!request.signal.aborted) setState({ status: 'loginFailed', error: loginError(error) });
    } finally {
      if (loginRequest.current === request) loginRequest.current = null;
    }
  }, [dispatch]);

  const cancelLogin = useCallback(() => {
    loginRequest.current?.abort();
    loginRequest.current = null;
    
    setState(current => current.status === 'loggingIn' || current.status === 'loginFailed'
      ? { status: 'idle', error: null }
      : current
    );
  }, []);

  const logout = useCallback(() => {
    verificationRequest.current?.abort();
    verificationRequest.current = null;

    loginRequest.current?.abort();
    loginRequest.current = null;

    const result = dispatch(signOut());

    if (result) {
      setState({ status: store.getState().auth ? 'logoutFailed' : 'savedLoginCheckFailed', error: result.storageError });
      return false;
    }

    setState({ status: 'idle', error: null });
    return true;
  }, [dispatch, store]);

  const dismissLogoutError = useCallback(() => {
    setState(current => current.status === 'logoutFailed'
      ? { status: 'idle', error: null }
      : current
    );
  }, []);

  useEffect(() => () => {
    loginRequest.current?.abort();
  }, []);

  return (
    <AuthContext value={{ ...state, login, logout, cancelLogin, dismissLogoutError }}>
      {children}
    </AuthContext>
  );
}
