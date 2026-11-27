export type UserIdentity = {
  id: number;
  username: string;
};

export type AppUser = UserIdentity & {
  fullName?: string;
};

export type LoginCredentials = {
  username: string;
  password: string;
};

export type AuthState = AppUser | null;
