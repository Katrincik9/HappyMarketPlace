import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { persistReducer, persistStore, type PersistConfig } from 'redux-persist';
import storage from 'redux-persist/es/storage';
import cartReducer from './cartSlice';
import settingsReducer from './settingsSlice';
import authReducer from './authSlice';
import { accessMiddleware } from './accessMiddleware';

const rootReducer = combineReducers({
  auth: authReducer,
  cart: cartReducer,
  settings: settingsReducer,
});

type AppState = ReturnType<typeof rootReducer>;

const persistConfig: PersistConfig<AppState> = {
  key: 'happy-marketplace',
  storage,
};

export const store = configureStore({
  reducer: persistReducer<AppState>(persistConfig, rootReducer),
  middleware: defaults => defaults().concat(accessMiddleware),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
