import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ResponseError } from '../services/validation';
import { setAuthenticatedUser, signOut } from '../store/authSlice';
import { verifyToken } from '../store/authThunks';
import { TokenStorageError } from '../services/tokenStorage';
import { useAppDispatch } from '../hooks/useStore';
import { AuthVerificationContext, type AuthVerificationState } from './authVerificationContext';

function useTokenVerification() {
  const dispatch = useAppDispatch();
  const [verification, setVerification] = useState<Omit<AuthVerificationState, 'reset'>>({
    status: 'checking',
    error: null,
  });
  const activeAbortRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const abortRequest = new AbortController();
    activeAbortRequest.current = abortRequest;

    async function checkSavedLogin() {
      try {
        const user = await dispatch(verifyToken(abortRequest.signal));

        if (abortRequest.signal.aborted) return;

        if (user) dispatch(setAuthenticatedUser(user));

        setVerification({ status: 'idle', error: null });
      } catch (error) {
        if (abortRequest.signal.aborted) return;

        if (error instanceof ResponseError) {
          try {
            dispatch(signOut());
            setVerification({ status: 'idle', error: null });
          } catch (storageError) {
            setVerification({
              status: 'failed',
              error: storageError instanceof TokenStorageError
                ? storageError.message
                : 'Cannot clear your saved login.',
            });
          }
          return;
        }

        setVerification({
          status: 'failed',
          error: error instanceof TokenStorageError
            ? error.message
            : 'Cannot verify your saved login.',
        });
      }
    }

    void checkSavedLogin();

    return () => abortRequest.abort();
  }, [dispatch]);

  const reset = () => {
    activeAbortRequest.current?.abort();

    try {
      dispatch(signOut());
      setVerification({ status: 'idle', error: null});
    } catch (error) {
      if (!(error instanceof TokenStorageError)) throw error;
      setVerification({ status: 'failed', error: error.message});
    }
  };

  return { ...verification, reset };
}

export function AuthVerificationProvider({ children }: { children: ReactNode }) {
  const verification = useTokenVerification();
  return <AuthVerificationContext value={verification}>{children}</AuthVerificationContext>;
}
