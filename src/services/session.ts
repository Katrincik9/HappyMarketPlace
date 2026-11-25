import type { AppUser } from '../types/authTypes.ts';
import { getUser as getUserFromApi } from './api/authApi.ts';
import { isPositiveInteger, isRecord, ResponseError } from './validation.ts';

export function readTokenIdentity(token: string): AppUser {
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some(part => part.length === 0)) {
    throw new ResponseError('The session token is invalid. Please sign in again.');
  }
  let payload: unknown;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    payload = JSON.parse(json);
  } catch (error) {
    if (!(error instanceof SyntaxError) && !(error instanceof TypeError)
      && !(error instanceof DOMException)) throw error;
    throw new ResponseError('The session token is invalid. Please sign in again.');
  }
  if (!isRecord(payload) || !isPositiveInteger(payload.sub)
    || typeof payload.user !== 'string' || !payload.user.trim()) {
    throw new ResponseError('The session identity is invalid. Please sign in again.');
  }
  return { id: payload.sub, username: payload.user };
}

export async function resolveSession(token: string, signal?: AbortSignal): Promise<AppUser> {
  const identity = readTokenIdentity(token);
  const user = await getUserFromApi(identity.id, signal);
  if (user.id !== identity.id || user.username !== identity.username) {
    throw new ResponseError('The returned user does not match the token. Please sign in again.');
  }
  return user;
}
