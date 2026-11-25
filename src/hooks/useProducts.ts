import { useEffect, useState } from 'react';
import axios from 'axios';
import { getProducts } from '../services/api/productsApi';
import { ResponseError } from '../services/validation';
import { setProducts, selectProducts } from '../store/productsSlice';
import { useAppDispatch, useAppSelector } from './useStore';
import type { Product } from '../types/productTypes';
import type { AppDispatch } from '../store/store';

type ProductsResult = { 
  limit: number; 
  items: Product[]; 
  dispatch: AppDispatch 
};

type ProductsRequest = {
  limit: number;
  dispatch: AppDispatch;
  abortRequest: AbortController;
  promise: Promise<Product[]>;
};

let cachedResult: ProductsResult | null = null;
let pendingRequest: ProductsRequest | null = null;

function requestProducts(limit: number, dispatch: AppDispatch): Promise<Product[]> {
  if (pendingRequest?.limit === limit && pendingRequest.dispatch === dispatch) {
    return pendingRequest.promise;
  }

  pendingRequest?.abortRequest.abort();
  pendingRequest = null;

    if (cachedResult?.limit === limit && cachedResult.dispatch === dispatch) {
    return Promise.resolve(cachedResult.items);
  }

  const abortRequest = new AbortController();

  const promise = getProducts(limit, abortRequest.signal)
    .then(products => {
      if (pendingRequest?.abortRequest === abortRequest && !abortRequest.signal.aborted) {
        cachedResult = { limit, items: products, dispatch };
        dispatch(setProducts(products));
      }
      return products;
    })
    .finally(() => {
      if (pendingRequest?.abortRequest === abortRequest) {
        pendingRequest = null;
      }
    });

  pendingRequest = { limit, dispatch, abortRequest, promise };

  return promise;
}

function errorMessage(error: unknown): string {
  if (error instanceof ResponseError) return error.message;
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    if (!error.response) return 'Cannot reach the products service. Please try again.';
    return 'The products service is unavailable. Please try again.';
  }
  return 'An unexpected products error occurred. Please try again.';
}

export function useProducts() {
  const dispatch = useAppDispatch();
  const limit = useAppSelector(state => state.settings);
  const items = useAppSelector(selectProducts);

  const [attempt, setAttempt] = useState(0);
  const [completedRequest, setCompletedRequest] = useState<{
    limit: number;
    dispatch: AppDispatch;
    attempt: number;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let isActive = true;

    void requestProducts(limit, dispatch).then(
      () => {
        if (isActive) {
          setCompletedRequest({ limit, dispatch, attempt, error: null });
        }
      },
      error => {
        if (isActive) {
          setCompletedRequest({
            limit,
            dispatch,
            attempt,
            error: errorMessage(error),
          });
        }
      },
    );

    return () => {
      isActive = false;
    };
  }, [limit, dispatch, attempt]);

  const alreadyLoaded =
    cachedResult?.limit === limit &&
    cachedResult.dispatch === dispatch;

  const requestFinished =
    completedRequest?.limit === limit &&
    completedRequest.dispatch === dispatch &&
    completedRequest.attempt === attempt;

  const isLoading = !alreadyLoaded && !requestFinished;
  const error = requestFinished ? completedRequest.error : null;

  const retry = () => {
    setAttempt(value => value + 1);
  };

  return { items, limit, isLoading, error, retry };
}