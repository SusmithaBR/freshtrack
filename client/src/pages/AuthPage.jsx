import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client.js';
import { Field } from '../components/Field.jsx';
import { Logo } from '../components/Logo.jsx';
import { useAuth } from '../context/auth-context.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(mode, values) {
  const errors = {};
  if (mode === 'register' && !values.name.trim()) errors.name = 'Tell us your name';
  if (!EMAIL.test(values.email.trim())) errors.email = 'Enter a valid email address';
  if (mode === 'register' && values.password.length < 8) errors.password = 'Use at least 8 characters';
  if (mode === 'login' && !values.password) errors.password = 'Enter your password';
  return errors;
}

export function AuthPage({ mode }) {
  const { login, register, sessionExpired } = useAuth();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === 'register';

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(mode, values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      if (isRegister) await register(values);
      else await login({ email: values.email, password: values.password });
      // Routing redirects to the dashboard once the user is set.
    } catch (err) {
      if (err instanceof ApiError && err.details.length) setErrors(err.fieldErrors());
      else setFormError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <section className="auth__intro">
        <Logo />
        <h1>Eat it before it goes off.</h1>
        <p>
          Log what's in your fridge and cupboards with its expiry date. FreshTrack shows what to use first and keeps
          count of what you end up throwing away.
        </p>
        <ul className="auth__points">
          <li>
            <span className="dot dot--soon" /> See what expires in the next few days
          </li>
          <li>
            <span className="dot dot--fresh" /> Mark items as used or tossed in one tap
          </li>
          <li>
            <span className="dot dot--expired" /> Track your waste rate over time
          </li>
        </ul>
      </section>

      <section className="auth__card">
        <h2>{isRegister ? 'Create your account' : 'Welcome back'}</h2>
        {sessionExpired && !isRegister && <p className="notice">Your session ended. Please log in again.</p>}

        <form onSubmit={handleSubmit} noValidate className="auth__form">
          {isRegister && (
            <Field label="Name" error={errors.name}>
              {(p) => <input {...p} className="input" value={values.name} onChange={set('name')} autoComplete="name" />}
            </Field>
          )}
          <Field label="Email" error={errors.email}>
            {(p) => (
              <input
                {...p}
                className="input"
                type="email"
                value={values.email}
                onChange={set('email')}
                autoComplete="email"
              />
            )}
          </Field>
          <Field label="Password" error={errors.password} hint={isRegister ? 'At least 8 characters' : undefined}>
            {(p) => (
              <input
                {...p}
                className="input"
                type="password"
                value={values.password}
                onChange={set('password')}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
            )}
          </Field>

          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}

          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? 'One moment…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>

        <p className="auth__switch">
          {isRegister ? (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          ) : (
            <>
              New here? <Link to="/register">Create an account</Link>
            </>
          )}
        </p>
      </section>
    </main>
  );
}
