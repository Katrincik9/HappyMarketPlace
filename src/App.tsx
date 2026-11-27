import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import { Header } from './components/header/Header';
import { AppRoutes } from './routes/AppRoutes';
import './App.css';

export function App() {
  return (
    <div className="app-layout">
      <Header />
      <Container component="main" maxWidth="lg" disableGutters className="main-content">
        <AppRoutes />
      </Container>
      <footer className="app-footer">
        <Container maxWidth="lg" disableGutters className="footer-content">
          <Typography variant="body2">© {new Date().getFullYear()} Happy Marketplace. All rights reserved.</Typography>        
        </Container>
      </footer>
    </div>
  );
}
