import { createContext, useContext } from 'react';
import type { LoginCredentials } from '../types/authTypes';

export type AuthContextValue = {
  status: 'idle' | 'checkingSavedLogin' | 'loggingIn' | 'savedLoginCheckFailed' | 'loginFailed' | 'logoutFailed';
  error: string | null;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => boolean;
  cancelLogin: () => void;
  dismissLogoutError: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider is required for authentication.');
  return value;
}
