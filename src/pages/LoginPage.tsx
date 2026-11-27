import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { Navigate } from 'react-router';
import { useAppSelector } from '../hooks/useStore';
import { useAuth } from '../context/authContext';
import './Pages.css';
import './LoginPage.css';

function LoginPage() {
  const authenticatedUser = useAppSelector(state => state.auth);
  const { status, error, login, logout, cancelLogin } = useAuth();
  const isCheckingSavedLogin = status === 'checkingSavedLogin';
  const isLoggingIn = status === 'loggingIn';
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm({
    defaultValues: {
      username: '',
      password: '',
    },
  });
  const [username, password] = useWatch({
    control,
    name: ['username', 'password'],
  });

  const onSubmit = handleSubmit(async credentials => {
    await login(credentials);
    reset();
  });

  useEffect(() => {
    return cancelLogin;
  }, [cancelLogin]);

  if (authenticatedUser) return <Navigate to="/products" replace />;

  return (
    <section className="login-panel">
      <Typography component="h1" variant="h5" className="section-heading">
        Your account
      </Typography>
      {isCheckingSavedLogin && <CircularProgress />}
      {status === 'savedLoginCheckFailed' && (
        <Alert
          severity="error"
          action={<Button color="inherit" onClick={logout}>Sign in</Button>}
        >
          {error}
        </Alert>
      )}
      {(status === 'idle' || status === 'loggingIn' || status === 'loginFailed') && (
      <form className="login-form" onSubmit={onSubmit} noValidate>
        {status === 'loginFailed' && <Alert severity="error">{error}</Alert>}
        <TextField
          {...register("username", {
            required: "Enter your username",
            validate: value => value.trim().length > 0 || 'Enter your username',
          })}
          value={username}
          label="Username"
          disabled={isLoggingIn}
          required
          error={!!errors.username}
          helperText={errors.username?.message}
        />
        <TextField
          {...register("password", {
            required: "Enter your password",
            validate: value => value.trim().length > 0 || 'Enter your password',
          })}
          value={password}
          label="Password"
          disabled={isLoggingIn}
          type={showPassword ? 'text' : 'password'}
          required
          error={!!errors.password}
          helperText={errors.password?.message}
          slotProps={{
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
        <Button type="submit" variant="contained" disabled={isLoggingIn}>
          Submit
        </Button>
      </form>
      )}
    </section>
  );
}

export default LoginPage;
