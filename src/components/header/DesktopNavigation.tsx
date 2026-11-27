import { useNavigation } from '../../hooks/useNavigation';
import { NavLink, useLocation } from 'react-router';
import './DesktopNavigation.css';
import { List, ListItemButton, ListItemText } from '@mui/material';
import { ProfileMenu } from './ProfileMenu';

function DesktopNavigation() {
  const { items, user, onLogout } = useNavigation();
  const { pathname } = useLocation();
  const adminItem = items.find(item => item.path === '/admin');

  return (
    <List component="nav" className="desktop-navigation">
      {items.filter(item => item.path !== '/admin').map(({ path, label }) => (
        <ListItemButton
          key={path}
          component={NavLink}
          to={path}
          end
          selected={pathname === path}
        >
          <ListItemText primary={label} />
        </ListItemButton>
      ))}
      {user && <ProfileMenu user={user} adminItem={adminItem} onLogout={onLogout} />}
    </List>
  );
}

export default DesktopNavigation;
