import Alert from '@mui/material/Alert';
import { Navigate, Outlet, Route, Routes } from 'react-router';
import { useAppSelector } from '../hooks/useStore';
import { useAuth } from '../context/authContext';
import { selectIsAdmin } from '../store/authSlice';
import AdminPage from '../pages/AdminPage';
import CartPage from '../pages/CartPage';
import LoginPage from '../pages/LoginPage';
import ProductsPage from '../pages/ProductsPage';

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

export function AppRoutes() {
  return (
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
  );
}
