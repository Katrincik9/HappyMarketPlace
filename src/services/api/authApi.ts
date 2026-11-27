import type { ApiLoginRequest } from './apiTypes.ts';
import type { AppUser, LoginCredentials, UserIdentity } from '../../types/authTypes.ts';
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

export async function fetchUser(userIdentity: UserIdentity, signal?: AbortSignal): Promise<AppUser> {
  const { data } = await apiClient.get<unknown>(`/users/${userIdentity.id}`, { signal });

  if (!isObject(data) || !isPositiveInteger(data.id) || typeof data.username !== 'string' 
    || !data.username.trim()) {
    throw new ResponseError('The user response is invalid. Please try again.');
  }

  if (data.id !== userIdentity.id || data.username !== userIdentity.username) {
    throw new ResponseError('The returned user does not match the token. Please sign in again.');
  }

  const apiName = isObject(data.name) ? data.name : null;
  const firstName = typeof apiName?.firstname === 'string' && apiName.firstname.trim()
    ? apiName.firstname.trim()
    : null;
  const lastName = typeof apiName?.lastname === 'string' && apiName.lastname.trim()
    ? apiName.lastname.trim()
    : null;

  const fullName = firstName && lastName
    ? `${firstName.charAt(0).toUpperCase()}${firstName.slice(1)} ${lastName.charAt(0).toUpperCase()}${lastName.slice(1)}`
    : null;

  return {
    id: data.id,
    username: data.username,
    ...(fullName ? { fullName } : {}),
  };
}
