import { combineReducers, configureStore, type ThunkAction, type UnknownAction } from '@reduxjs/toolkit';
import { persistReducer, persistStore, type PersistConfig } from 'redux-persist';
import storage from 'redux-persist/es/storage';
import cartReducer from './cartSlice';
import settingsReducer from './settingsSlice';
import authReducer from './authSlice';
import productsReducer from './productsSlice';
import { accessMiddleware } from './accessMiddleware';
import { getSavedSettings, pauseOnSettingsReadFailure, settingsTransform } from './persistence';

const rootReducer = combineReducers({
  auth: authReducer,
  cart: cartReducer,
  settings: settingsReducer,
  products: productsReducer,
});

export type AppState = ReturnType<typeof rootReducer>;

const persistConfig: PersistConfig<AppState> = {
  key: 'happy-marketplace',
  storage,
  whitelist: ['settings'],
  transforms: [settingsTransform],
  getStoredState: getSavedSettings,
};

export const store = configureStore({
  reducer: persistReducer<AppState>(persistConfig, rootReducer),
  middleware: defaults => defaults().concat(pauseOnSettingsReadFailure, accessMiddleware),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;
export type AppStore = typeof store;
export type AppThunk<Result> = ThunkAction<Result, RootState, unknown, UnknownAction>;
