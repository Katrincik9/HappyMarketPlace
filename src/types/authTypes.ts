export type AppUser = {
  id: number;
  username: string;
};

export type LoginCredentials = {
  username: string;
  password: string;
};

export type AuthState = AppUser | null;
