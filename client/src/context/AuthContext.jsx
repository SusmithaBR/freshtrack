import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth.js';
import { setUnauthorizedHandler, tokenStore } from '../api/client.js';
import { AuthContext } from './auth-context.js';


export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "checking" while a stored token is verified on first load, so we don't flash the login page.
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'checking' : 'ready'));
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setSessionExpired(true);
      logout();
    });
  }, [logout]);

  useEffect(() => {
    if (status !== 'checking') return;
    authApi
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => tokenStore.clear())
      .finally(() => setStatus('ready'));
  }, [status]);

  const handleAuth = useCallback(({ token, user }) => {
    tokenStore.set(token);
    setSessionExpired(false);
    setUser(user);
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      sessionExpired,
      login: async (credentials) => handleAuth(await authApi.login(credentials)),
      register: async (details) => handleAuth(await authApi.register(details)),
      logout,
    }),
    [user, status, sessionExpired, handleAuth, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
