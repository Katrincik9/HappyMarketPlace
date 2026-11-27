import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Header from './components/header/Header';
import { Navigate, Outlet, Route, Routes, useNavigate } from 'react-router';
import { useAppSelector } from './hooks/useStore';
import { selectIsAdmin } from './store/authSlice';
import { useAuth } from './context/authContext';
import ProductsPage from './pages/ProductsPage';
import CartPage from './pages/CartPage';
import LoginPage from './pages/LoginPage';
import AdminPage from './pages/AdminPage';
import './App.css';

function ProtectedRoute({ adminOnly = false }: { adminOnly?: boolean }) {
  const authenticatedUser = useAppSelector(state => state.auth);
  const isAdmin = useAppSelector(selectIsAdmin);
  const { status: verificationStatus } = useAuth();

  if (verificationStatus === 'checkingSavedLogin') return null;
  
  if (!authenticatedUser) return <Navigate to="/account" replace />;

  if (adminOnly && !isAdmin) {
    return <Alert severity="error">Access denied. Only the admin can open this page.</Alert>;
  }
  return <Outlet />;
}

function App() {
  const authenticatedUser = useAppSelector(state => state.auth);
  const auth = useAuth();
  const navigate = useNavigate();
  return (
    <div className="app-layout">
      <Header />
      <Container component="main" maxWidth="lg" disableGutters className="main-content">
        {authenticatedUser && auth.status === 'logoutFailed' && (
          <Alert severity="error" action={<Button color="inherit" onClick={() => {
            if (auth.logout()) navigate('/products', { replace: true });
          }}>Retry logout</Button>}>
            {auth.error}
          </Alert>
        )}
        <Routes>
          <Route path="/" element={<Navigate to="/products" replace />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/cart" element={<CartPage />} />
          </Route>
          <Route element={<ProtectedRoute adminOnly />}>
            <Route path="/admin" element={<AdminPage />} />
          </Route>
          <Route path="/account" element={<LoginPage />} />
          <Route path="*" element={<h1>404 Not Found</h1>} />
        </Routes>
      </Container>
      <footer className="app-footer">
        <Container maxWidth="lg" disableGutters className="footer-content">
          <Typography variant="body2">© {new Date().getFullYear()} Happy Marketplace. All rights reserved.</Typography>        
        </Container>
      </footer>
    </div>
  );
}

export default App;
