export type Product = {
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

export type ProductsState = {
  items: Product[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  requestId: string | null;
  requestedLimit: number | null;
};

export type CartItem = Pick<Product, 'id' | 'title' | 'category' | 'image' | 'price'> & {
  quantity: number;
};

export type CartState = {
  byUserId: Partial<Record<number, CartItem[]>>;
  recovery: {
    unavailableByUserId: Record<string, unknown>;
    invalidSavedCart: { value: unknown } | null;
  };
};
