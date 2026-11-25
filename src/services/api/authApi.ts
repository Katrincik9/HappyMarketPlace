import type { ApiLoginRequest, ApiLoginResponse, ApiUser } from '../../types/apiTypes.ts';
import type { AppUser, LoginCredentials } from '../../types/authTypes.ts';
import { isPositiveInteger, isRecord, ResponseError } from '../validation.ts';
import { apiClient } from './apiClient.ts';

function isApiUser(value: unknown): value is ApiUser {
  return isRecord(value) && isPositiveInteger(value.id)
    && typeof value.username === 'string' && value.username.trim().length > 0;
}

function isApiLoginResponse(value: unknown): value is ApiLoginResponse {
  return isRecord(value) && typeof value.token === 'string' && value.token.trim().length > 0;
}

function mapApiUser(value: unknown): AppUser {
  if (!isApiUser(value)) {
    throw new ResponseError('The user response is invalid. Please try again.');
  }
  return { id: value.id, username: value.username };
}

export async function login(credentials: LoginCredentials, signal?: AbortSignal) {
  const request: ApiLoginRequest = {
    username: credentials.username,
    password: credentials.password,
  };
  const { data } = await apiClient.post<unknown>('/auth/login', request, { signal });
  if (!isApiLoginResponse(data)) {
    throw new ResponseError('The login response is invalid. Please try again.');
  }
  return { token: data.token };
}

export async function getUser(id: number, signal?: AbortSignal): Promise<AppUser> {
  if (!isPositiveInteger(id)) {
    throw new ResponseError('The user ID is invalid.');
  }
  const { data } = await apiClient.get<unknown>(`/users/${id}`, { signal });
  return mapApiUser(data);
}
