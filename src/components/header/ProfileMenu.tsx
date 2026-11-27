import { useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { NavLink } from 'react-router';
import type { AppUser } from '../../types/authTypes';
import type { NavigationItem } from '../../types/navigationTypes';

type ProfileMenuProps = {
  user: AppUser;
  adminItem?: NavigationItem;
  onLogout: () => void;
};

export function ProfileMenu({ user, adminItem, onLogout }: ProfileMenuProps) {
  const [anchorElement, setAnchorElement] = useState<HTMLElement | null>(null);
  const isOpen = Boolean(anchorElement);
  const closeMenu = () => setAnchorElement(null);

  return (
    <>
      <IconButton onClick={event => setAnchorElement(event.currentTarget)}>
        <Avatar>{user.username.charAt(0).toUpperCase()}</Avatar>
      </IconButton>
      <Menu
        anchorEl={anchorElement}
        open={isOpen}
        onClose={closeMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ list: { sx: { py: 0 } } }}
      >
        <Box sx={{ minWidth: 200, px: 2, pt: 1.5, pb: 2 }}>
          {user.fullName && <Typography variant="subtitle1">{user.fullName}</Typography>}
          <Typography variant={user.fullName ? 'body2' : 'subtitle1'}>
            {user.username}
          </Typography>
        </Box>
        <Divider />
        {adminItem && (
          <>
            <MenuItem
              component={NavLink}
              to={adminItem.path}
              onClick={closeMenu}
              sx={{ py: 1.5 }}
            >
              {adminItem.label}
            </MenuItem>
          </>
        )}
        <MenuItem
          onClick={() => {
            closeMenu();
            onLogout();
          }}
          sx={{ py: 1.5 }}
        >
          Logout
        </MenuItem>
      </Menu>
    </>
  );
}
