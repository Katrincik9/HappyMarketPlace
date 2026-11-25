import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider as StoreProvider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { BrowserRouter } from 'react-router';
import GlobalStyles from '@mui/material/GlobalStyles';
import CssBaseline from '@mui/material/CssBaseline';
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import './index.css';
import App from './App.tsx';
import theme from './theme';
import { persistor, store } from './store/store';
import { AuthVerificationProvider } from './authentication/AuthProvider.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StyledEngineProvider enableCssLayer>
      <GlobalStyles styles="@layer mui, app;" />
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <StoreProvider store={store}>
          <PersistGate loading={null} persistor={persistor}>
            <AuthVerificationProvider>
              <BrowserRouter useTransitions={false}>
                <App />
              </BrowserRouter>
            </AuthVerificationProvider>
          </PersistGate>
        </StoreProvider>
      </ThemeProvider>
    </StyledEngineProvider>
  </StrictMode>,
);
