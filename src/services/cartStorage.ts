import type { CartItem } from '../types/productTypes.ts';
import { isPositiveInteger, isObject } from './validation.ts';

const CART_PREFIX = 'happy-marketplace-cart:';

export class CartStorageError extends Error {}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    console.error('Cannot read saved carts.');
    throw new CartStorageError('Cannot read saved carts. Please try again.');
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    console.error('Cannot save carts.');
    throw new CartStorageError('Cannot save your cart. The change was not applied.');
  }
}

function validItems(value: unknown): value is CartItem[] {
  return Array.isArray(value) && value.every(item =>
    isObject(item) && isPositiveInteger(item.id) && isPositiveInteger(item.quantity)
    && typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0
    && typeof item.title === 'string' && item.title.trim().length > 0
    && typeof item.category === 'string' && item.category.trim().length > 0
    && typeof item.image === 'string' && item.image.trim().length > 0,
  ) && new Set(value.map(item => item.id)).size === value.length;
}

function validatedItems(value: unknown): CartItem[] | null {
  if (!validItems(value)) {
    console.warn('Invalid saved cart items; discarding this user cart.');
    return null;
  }
  return value.map(({ id, title, category, image, price, quantity }) => ({
    id, title, category, image, price, quantity,
  }));
}

export function getCart(userId: number): CartItem[] {
  if (!isPositiveInteger(userId)) throw new Error('Cannot read a cart with an invalid user ID.');
  const saved = read(`${CART_PREFIX}${userId}`);
  if (saved === null) return [];
  let value: unknown;
  try {
    value = JSON.parse(saved);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    console.warn('Invalid saved cart data; discarding this user cart.');
    return [];
  }
  return validatedItems(value) ?? [];
}

export function saveCart(userId: number, items: CartItem[]): void {
  if (!isPositiveInteger(userId) || !validItems(items)) {
    console.error('Cannot save an invalid cart.');
    throw new CartStorageError('Cannot save your cart. The change was not applied.');
  }
  write(`${CART_PREFIX}${userId}`, JSON.stringify(items));
}

