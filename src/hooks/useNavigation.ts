import { useNavigate } from 'react-router';
import { navigationItems } from '../constants/navigationItems';
import { selectIsAdmin, signOut } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from './useStore';

export function useNavigation() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(state => state.auth.session?.user);
  const isAdmin = useAppSelector(selectIsAdmin);
  const isLoggedIn = Boolean(user);
  const items = navigationItems.filter(({ path }) => {
    if (path === '/account') return isLoggedIn === false;
    if (path === '/cart') return isLoggedIn;
    if (path === '/admin') return isAdmin;
    return true;
  });

  const onLogout = () => {
    navigate('/products', { replace: true });
    dispatch(signOut());
  };

  return { items, username: user?.username, onLogout };
}
