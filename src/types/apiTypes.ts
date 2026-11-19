export type ApiUser = {
  id: number;
  username: string;
};

export type ApiLoginRequest = {
  username: string;
  password: string;
};

export type ApiLoginResponse = {
  token: string;
};
