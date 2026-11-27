import type { ApiLoginRequest } from '../../types/apiTypes.ts';
import type { AppUser, LoginCredentials } from '../../types/authTypes.ts';
import { isPositiveInteger, isObject, ResponseError } from '../validation.ts';
import { apiClient } from './apiClient.ts';

export async function loginAndGetToken(credentials: LoginCredentials, signal?: AbortSignal) {
  const request: ApiLoginRequest = {
    username: credentials.username,
    password: credentials.password,
  };

  const { data } = await apiClient.post<unknown>('/auth/login', request, { signal });
  
  if (!isObject(data) || typeof data.token !== 'string' || !data.token.trim()) {
    throw new ResponseError('The login response is invalid. Please try again.');
  }

  return { token: data.token };
}

export async function getUserDetails(tokenUser: AppUser, signal?: AbortSignal): Promise<AppUser> {
  const { data } = await apiClient.get<unknown>(`/users/${tokenUser.id}`, { signal });

  if (!isObject(data) || !isPositiveInteger(data.id) || typeof data.username !== 'string' 
    || !data.username.trim()) {
    throw new ResponseError('The user response is invalid. Please try again.');
  }

  if (data.id !== tokenUser.id || data.username !== tokenUser.username) {
    throw new ResponseError('The returned user does not match the token. Please sign in again.');
  }

  return {
    id: data.id,
    username: data.username,
  };
}
