import AppBar from '@mui/material/AppBar';
import Alert from '@mui/material/Alert';
import Container from '@mui/material/Container';
import Snackbar from '@mui/material/Snackbar';
import useMediaQuery from '@mui/material/useMediaQuery';
import logo from '../../assets/logo.svg';
import { Link } from 'react-router';
import { useAuth } from '../../context/authContext';
import DesktopNavigation from './DesktopNavigation';
import MobileNavigation from './MobileNavigation';
import './Header.css';

export function Header() {
  const isDesktop = useMediaQuery('(min-width: 900px)');
  const { status, dismissLogoutError } = useAuth();
  return (
    <>
      <AppBar position="sticky" color="inherit" elevation={0} className="app-header">
        <Container maxWidth="lg" disableGutters className="header-toolbar">
          <Link className="brand" to="/products">
            <img className="brand-logo" src={logo} />
            <div className="brand-wordmark">
              <span className="brand-name">happy.</span>
              <span className="brand-caption">MARKETPLACE</span>
            </div>
          </Link>

          {isDesktop
            ? <DesktopNavigation />
            : <MobileNavigation />}
        </Container>
      </AppBar>

      <Snackbar
        open={status === 'logoutFailed'}
        autoHideDuration={6000}
        onClose={(_event, reason) => {
          if (reason !== 'clickaway') dismissLogoutError();
        }}
      >
        <Alert
          severity="error"
          variant="filled"
          onClose={dismissLogoutError}
        >
          Could not sign out. Please try again.
        </Alert>
      </Snackbar>
    </>
  );
}