import { combineReducers, configureStore, type Middleware, type ThunkAction, type UnknownAction } from '@reduxjs/toolkit';
import { persistReducer, persistStore, type PersistConfig } from 'redux-persist';
import storage from 'redux-persist/es/storage';
import cartReducer from './cartSlice';
import settingsReducer from './settingsSlice';
import authReducer, { signOut } from './authSlice';
import productsReducer from './productsSlice';
import { accessMiddleware } from './accessMiddleware';
import { createSessionPersistence, settingsTransform } from './persistence';
import { removeToken } from '../services/tokenStorage';

const rootReducer = combineReducers({
  auth: authReducer,
  cart: cartReducer,
  settings: settingsReducer,
  products: productsReducer,
});

type AppState = ReturnType<typeof rootReducer>;

export const sessionPersistence = createSessionPersistence();

const clearSavedTokenOnLogout: Middleware<object, AppState> = () => next => action => {
  if (signOut.match(action)) removeToken();
  return next(action);
};

const persistConfig: PersistConfig<AppState> = {
  key: 'happy-marketplace',
  storage,
  whitelist: ['cart', 'settings'],
  transforms: [...sessionPersistence.transforms, settingsTransform],
};

export const store = configureStore({
  reducer: persistReducer<AppState>(persistConfig, rootReducer),
  middleware: defaults => defaults().concat(clearSavedTokenOnLogout, accessMiddleware),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;
export type AppStore = typeof store;
export type AppThunk<Result> = ThunkAction<Result, RootState, unknown, UnknownAction>;
