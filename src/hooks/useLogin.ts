import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { ResponseError } from '../services/validation';
import { TokenStorageError } from '../services/tokenStorage';
import { signIn } from '../store/authThunks';
import type { LoginCredentials } from '../types/authTypes';
import { useAppDispatch } from './useStore';

function errorMessage(error: unknown): string {
  if (error instanceof ResponseError || error instanceof TokenStorageError) return error.message;
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) return 'Incorrect username or password.';
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    if (!error.response) return 'Cannot reach the login service. Please try again.';
    return 'The login service is unavailable. Please try again.';
  }
  return 'An unexpected login error occurred. Please try again.';
}

export function useLogin() {
  const dispatch = useAppDispatch();
  const activeLoginAbort = useRef<AbortController | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      activeLoginAbort.current?.abort();
    };
  }, []);

  const submit = async (credentials: LoginCredentials) => {
    if (activeLoginAbort.current) return;

    const loginAbort = new AbortController();
    activeLoginAbort.current = loginAbort;
  
    setIsLoading(true);
    setError(null);

    try {
      await dispatch(signIn(credentials, loginAbort.signal));
    } catch (error) {
      if (!loginAbort.signal.aborted) setError(errorMessage(error));
    } finally {
      activeLoginAbort.current = null;

      if (!loginAbort.signal.aborted) {
        setIsLoading(false);
      }
    }
  };

  return { isLoading, error, submit };
}
