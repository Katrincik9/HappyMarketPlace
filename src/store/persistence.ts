import { createTransform, getStoredState, PAUSE, REHYDRATE, type PersistConfig, type PersistedState } from 'redux-persist';
import type { SettingsState } from './settingsSlice.ts';
import { DEFAULT_PRODUCT_LIMIT, isValidProductLimit } from '../constants/productLimit.ts';
import { isAction, type Middleware } from '@reduxjs/toolkit';
import type { AppState } from './store.ts';
import { isObject } from '../services/validation.ts';

export async function getSavedSettings(config: PersistConfig<AppState>): Promise<PersistedState> {
  const saved = await getStoredState({
    ...config,
    storage: {
      ...config.storage,
      async getItem(key: string) {
        const raw: unknown = await config.storage.getItem(key);
        if (raw === null || raw === undefined || raw === '') return null;
        if (typeof raw !== 'string') throw new TypeError('Invalid saved marketplace settings.');
        const root: unknown = JSON.parse(raw);
        if (!isObject(root)) throw new Error('Invalid saved marketplace settings.');
        return JSON.stringify(Object.hasOwn(root, 'settings') ? { settings: root.settings } : {});
      },
    },
  });
  if (!saved || !('settings' in saved)) return undefined;
  const settings = { _persist: { version: -1, rehydrated: true }, settings: saved.settings };
  return settings;
}

export const pauseOnSettingsReadFailure: Middleware<object, AppState> = api => next => action => {
  if (isAction(action) && action.type === REHYDRATE && 'key' in action
    && action.key === 'happy-marketplace' && 'err' in action && action.err) {
    api.dispatch({ type: PAUSE });
    console.error('Cannot restore saved marketplace settings. Settings saving is paused.');
  }
  return next(action);
};

export function restoreSettings(value: unknown): SettingsState {
  if (typeof value === 'number' && isValidProductLimit(value)) return value;
  console.warn('Invalid saved product limit; restoring the default of 20.');
  return DEFAULT_PRODUCT_LIMIT;
}

export const settingsTransform = createTransform<SettingsState, unknown>(
  settings => settings,
  restoreSettings,
  { whitelist: ['settings'] },
);
