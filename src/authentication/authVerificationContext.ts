import { createContext, useContext } from 'react';

export type AuthVerificationState = {
  status: 'idle' | 'checking' | 'failed';
  error: string | null;
  reset: () => void;
};

export const AuthVerificationContext = createContext<AuthVerificationState | null>(null);

export function useAuthVerification() {
  const value = useContext(AuthVerificationContext);
  if (!value) throw new Error('AuthProvider is required for session verification.');
  return value;
}
