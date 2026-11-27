import { useState } from 'react';
import MenuIcon from '@mui/icons-material/Menu';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import CloseIcon from '@mui/icons-material/Close';
import Avatar from '@mui/material/Avatar';
import Typography from '@mui/material/Typography';
import { useNavigation } from '../../hooks/useNavigation';
import { NavLink, useLocation } from 'react-router';
import './MobileNavigation.css';

function MobileNavigation() {
  const { items, user, onLogout } = useNavigation();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <>
      <IconButton className="mobile-menu-button" onClick={() => setMenuOpen(true)}>
        <MenuIcon />
      </IconButton>
      <Drawer anchor="top" open={menuOpen} onClose={() => setMenuOpen(false)} className="mobile-drawer">
        <div className="drawer-heading">
          {user ? (
            <div className="drawer-profile">
              <Avatar>{user.username.charAt(0).toUpperCase()}</Avatar>
              <div className="drawer-profile-details">
                {user.fullName && (
                  <Typography className="drawer-profile-name" variant="subtitle1">
                    {user.fullName}
                  </Typography>
                )}
                <Typography
                  className="drawer-profile-username"
                  variant={user.fullName ? 'body2' : 'subtitle1'}
                >
                  {user.username}
                </Typography>
              </div>
            </div>
          ) : (
            <Typography component="h2" variant="h6">Guest</Typography>
          )}
          <IconButton onClick={() => setMenuOpen(false)}>
            <CloseIcon />
          </IconButton>
        </div>
        <Divider />
        <List component="nav">
          {items.map(({ path, label }) => (
            <ListItemButton
              key={path}
              component={NavLink}
              to={path}
              end
              selected={pathname === path}
              onClick={() => setMenuOpen(false)}
            >
              <ListItemText primary={label} />
            </ListItemButton>
          ))}
          {user && (
            <ListItemButton
              component="button"
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onLogout();
              }}
            >
              <ListItemText primary="Logout" />
            </ListItemButton>
          )}
        </List>
      </Drawer>
    </>
  );
}

export default MobileNavigation;
