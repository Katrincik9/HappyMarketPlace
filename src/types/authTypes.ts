export type AppUser = {
  id: number;
  username: string;
};

export type LoginCredentials = {
  username: string;
  password: string;
};

export type Session = {
  token: string;
  user: AppUser;
};

export type AuthState = {
  session: Session | null;
  status: 'idle' | 'loading' | 'failed';
  error: string | null;
  requestId: string | null;
  restoration: {
    candidate: Session | null;
    status: 'idle' | 'pending' | 'checking' | 'failed';
    error: string | null;
    requestId: string | null;
  };
};
