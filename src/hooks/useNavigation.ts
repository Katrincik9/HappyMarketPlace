import { useNavigate } from 'react-router';
import { navigationItems } from '../constants/navigationItems';
import { selectIsAdmin } from '../store/authSlice';
import { useAuth } from '../context/authContext';
import { useAppSelector } from './useStore';

export function useNavigation() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const authenticatedUser = useAppSelector(state => state.auth);
  const isAdmin = useAppSelector(selectIsAdmin);
  const isLoggedIn = authenticatedUser !== null;

  const items = navigationItems.filter(({ path }) => {
    if (path === '/account') return isLoggedIn === false;
    if (path === '/cart') return isLoggedIn;
    if (path === '/admin') return isAdmin;
    return true;
  });

  const onLogout = () => {
    if (logout()) navigate('/products', { replace: true });
  };

  return { items, username: authenticatedUser?.username, onLogout };
}
