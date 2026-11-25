const TOKEN_KEY = 'happy-marketplace-token';

export class TokenStorageError extends Error {}

function storageError(error: unknown, message: string): never {
  if (!(error instanceof DOMException)) throw error;
  console.error(message);
  throw new TokenStorageError(message);
}

export function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch (error) {
    return storageError(error, 'Cannot read your saved session. Please try again.');
  }
}

export function saveToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch (error) {
    storageError(error, 'Cannot save your session. Please try again.');
  }
}

export function removeToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch (error) {
    storageError(error, 'Cannot remove your saved session. Please try again.');
  }
}
