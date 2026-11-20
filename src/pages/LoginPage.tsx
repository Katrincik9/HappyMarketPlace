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
import { useAppDispatch, useAppSelector } from '../hooks/useStore';
import { clearLoginError, restoreSession, signIn, signOut } from '../store/authSlice';
import './Pages.css';
import './LoginPage.css';

function LoginPage() {
  const dispatch = useAppDispatch();
  const { session, status, error, restoration } = useAppSelector(state => state.auth);
  const isLoggingIn = status === 'loading';
  const isRestoringSession = restoration.status === 'pending' || restoration.status === 'checking';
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

  useEffect(() => {
    dispatch(clearLoginError());
  }, [dispatch]);

  const onSubmit = handleSubmit(async credentials => {
    await dispatch(signIn(credentials));
    reset();
  });

  if (session) return <Navigate to="/products" replace />;

  return (
    <section className="login-panel">
      <Typography component="h1" variant="h5" className="section-heading">
        Your account
      </Typography>
      {isRestoringSession && <CircularProgress />}
      {restoration.status === 'failed' && (
        <Alert
          severity="error"
          action={
            <>
              {restoration.candidate && (
                <Button color="inherit" onClick={() => dispatch(restoreSession())}>Retry</Button>
              )}
              <Button color="inherit" onClick={() => dispatch(signOut())}>Sign in</Button>
            </>
          }
        >
          {restoration.error}
        </Alert>
      )}
      {restoration.status === 'idle' && (
      <form className="login-form" onSubmit={onSubmit} noValidate>
        {error && <Alert severity="error">{error}</Alert>}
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
