import { isValidProductLimit } from '../../constants/productLimit.ts';
import type { ApiProduct } from '../../types/apiTypes.ts';
import type { Product } from '../../types/productTypes.ts';
import { isPositiveInteger, isObject, ResponseError } from '../validation.ts';
import { apiClient } from './apiClient.ts';

function isNonblankText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !URL.canParse(value)) return false;

  const protocol = new URL(value).protocol;
  return protocol === 'http:' || protocol === 'https:';
}

function isApiProduct(value: unknown): value is ApiProduct {
  return isObject(value) && isPositiveInteger(value.id)
    && isNonblankText(value.title) && isNonblankText(value.description)
    && isNonblankText(value.category) && isHttpUrl(value.image)
    && typeof value.price === 'number' && Number.isFinite(value.price) && value.price >= 0
    && isObject(value.rating)
    && typeof value.rating.rate === 'number' && Number.isFinite(value.rating.rate)
    && value.rating.rate >= 0 && value.rating.rate <= 5
    && typeof value.rating.count === 'number' && Number.isSafeInteger(value.rating.count)
    && value.rating.count >= 0;
}

export async function getProducts(limit: number, signal?: AbortSignal): Promise<Product[]> {
  if (!isValidProductLimit(limit)) {
    throw new ResponseError('The product limit is invalid.');
  }
  const { data } = await apiClient.get<unknown>('/products', { params: { limit }, signal });

  if (!Array.isArray(data) || data.length > limit || !data.every(isApiProduct)) {
    throw new ResponseError('The products response is invalid. Please try again.');
  }

  const products: Product[] = data.map(product => ({
    id: product.id,
    title: product.title,
    price: product.price,
    description: product.description,
    category: product.category,
    image: product.image,
    rating: {
      rate: product.rating.rate,
      count: product.rating.count,
    },
  }));

  if (new Set(products.map(product => product.id)).size !== products.length) {
    throw new ResponseError('The products response contains duplicate IDs. Please try again.');
  }

  return data;
}
