import { useNavigate } from 'react-router';
import { navigationItems } from '../constants/navigationItems';
import { selectIsAdmin } from '../store/authSlice';
import { useAuthVerification } from '../authentication/authVerificationContext';
import { useAppSelector } from './useStore';

export function useNavigation() {
  const { reset } = useAuthVerification();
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
    navigate('/products', { replace: true });
    reset();
  };

  return { items, username: authenticatedUser?.username, onLogout };
}
