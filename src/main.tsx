import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider as StoreProvider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import GlobalStyles from '@mui/material/GlobalStyles';
import CssBaseline from '@mui/material/CssBaseline';
import { StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import './index.css';
import theme from './theme';
import { persistor, store } from './store/store';
import { AuthProvider } from './context/AuthProvider';
import { BrowserRouter } from 'react-router';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StyledEngineProvider enableCssLayer>
      <GlobalStyles styles="@layer mui, app;" />
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <StoreProvider store={store}>
          <PersistGate loading={null} persistor={persistor}>
            <AuthProvider>
              <BrowserRouter useTransitions={false}>
                <App />
              </BrowserRouter>
            </AuthProvider>
          </PersistGate>
        </StoreProvider>
      </ThemeProvider>
    </StyledEngineProvider>
  </StrictMode>,
);
