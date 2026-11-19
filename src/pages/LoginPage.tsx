import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { Navigate } from 'react-router';
import { useAppDispatch, useAppSelector } from '../hooks/useStore';
import { clearLoginError, signIn } from '../store/authSlice';
import './Pages.css';
import './LoginPage.css';

function LoginPage() {
  const dispatch = useAppDispatch();
  const { session, status, error } = useAppSelector(state => state.auth);
  const loading = status === 'loading';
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
      <form className="login-form" onSubmit={onSubmit} noValidate>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          {...register("username", {
            required: "Enter your username",
            validate: value => value.trim().length > 0 || 'Enter your username',
          })}
          value={username}
          label="Username"
          disabled={loading}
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
          disabled={loading}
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
        <Button type="submit" variant="contained" disabled={loading}>
          Submit
        </Button>
      </form>
    </section>
  );
}

export default LoginPage;
