export type ApiProduct = {
  id: number;
  title: string;
  price: number;
  description: string;
  category: string;
  image: string;
  rating: {
    rate: number;
    count: number;
  };
};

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
