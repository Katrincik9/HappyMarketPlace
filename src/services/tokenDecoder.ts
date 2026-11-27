import { jwtDecode, InvalidTokenError } from 'jwt-decode';
import type { UserIdentity } from '../types/authTypes.ts';
import { isPositiveInteger, isObject, ResponseError } from './validation.ts';

export function getUserFromToken(token: string): UserIdentity {
  try {
    const decodedPayload: unknown = jwtDecode(token);

    if (!isObject(decodedPayload) || !isPositiveInteger(decodedPayload.sub) ||
      typeof decodedPayload.user !== 'string' || !decodedPayload.user.trim()
    ) {
      throw new ResponseError('The token contains invalid user information.');
    }

    return {
      id: decodedPayload.sub,
      username: decodedPayload.user,
    };

  } catch (error) {
    if (error instanceof InvalidTokenError) {
      throw new ResponseError('The token is invalid. Please sign in again.');
    }

    throw error;
  }
}
