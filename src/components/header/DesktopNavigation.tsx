import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import { useNavigation } from '../../hooks/useNavigation';
import { NavLink, useLocation } from 'react-router';
import './DesktopNavigation.css';
import { Chip, List, ListItemButton, ListItemText } from '@mui/material';

function DesktopNavigation() {
  const { items, username, onLogout } = useNavigation();
  const { pathname } = useLocation();

  return (
    <List component="nav" className="desktop-navigation">
      {items.map(({ path, label }) => (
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
      {username && (
        <>
          <Chip
            className="desktop-identity"
            icon={<PersonOutlineIcon />}
            label={username}
            variant="outlined"
          />
          <ListItemButton component="button" type="button" onClick={onLogout}>
            <ListItemText primary="Logout" />
          </ListItemButton>
        </>
      )}
    </List>
  );
}

export default DesktopNavigation;
