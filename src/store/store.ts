import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { persistReducer, persistStore, type PersistConfig } from 'redux-persist';
import storage from 'redux-persist/es/storage';
import cartReducer from './cartSlice';
import settingsReducer from './settingsSlice';
import authReducer from './authSlice';
import productsReducer from './productsSlice';
import { accessMiddleware } from './accessMiddleware';
import { authTransform, cartTransform, settingsTransform } from './persistence';

const rootReducer = combineReducers({
  auth: authReducer,
  cart: cartReducer,
  settings: settingsReducer,
  products: productsReducer,
});

type AppState = ReturnType<typeof rootReducer>;

const persistConfig: PersistConfig<AppState> = {
  key: 'happy-marketplace',
  storage,
  whitelist: ['auth', 'cart', 'settings'],
  transforms: [authTransform, cartTransform, settingsTransform],
};

export const store = configureStore({
  reducer: persistReducer<AppState>(persistConfig, rootReducer),
  middleware: defaults => defaults().concat(accessMiddleware),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;
