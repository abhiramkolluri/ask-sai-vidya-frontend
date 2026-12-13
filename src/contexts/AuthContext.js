import React, { createContext, useState, useContext, useEffect, useCallback } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { getTokenExpiry, isTokenExpired, SESSION_EXPIRED_MESSAGE } from "../helpers/session";

const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";

// Every base URL our authenticated calls go to (apiRoute() uses the first,
// the login/register calls here use the second).
const API_BASES = [process.env.REACT_APP_BASE_API_SERVER, process.env.REACT_APP_API_URL]
  .filter(Boolean);

// setTimeout overflows past 2^31-1 ms (~24.8 days); a 30-day session would fire
// immediately without the clamp.
const MAX_TIMEOUT_MS = 2147483647;

const clearStoredSession = () => {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
};

// Safety net for tokens the server rejects before their `exp` (e.g. a rotated
// JWT_SECRET_KEY): any authenticated call to our API that comes back 401 ends
// the session, instead of each call site swallowing the failure. Installed once
// at module load so it is in place before any component's first request.
let unauthorizedHandler = null;
if (typeof window !== 'undefined' && window.fetch && !window.fetch.__asvAuthWrapped) {
  const originalFetch = window.fetch.bind(window);
  const wrappedFetch = async (input, init) => {
    const response = await originalFetch(input, init);
    try {
      if (response.status === 401 && unauthorizedHandler) {
        const url = typeof input === 'string' ? input : input?.url || '';
        const headers = new Headers(init?.headers || (typeof input === 'object' ? input.headers : undefined));
        const auth = headers.get('Authorization') || '';
        if (auth.startsWith('Bearer ') && API_BASES.some((base) => url.startsWith(base))) {
          unauthorizedHandler();
        }
      }
    } catch (e) {
      // Never let the safety net break the request itself.
    }
    return response;
  };
  wrappedFetch.__asvAuthWrapped = true;
  window.fetch = wrappedFetch;
}

// Set when loadStoredUser() throws away an expired session, so the sign-in
// page can say why the user was signed out.
let storedSessionExpired = false;

// Read the persisted session synchronously so the very first render already
// knows the user. Loading it in an effect (the previous approach) left `user`
// null for one render, which bounced /home?tab=...&book=... through /signin
// and back to /home — stripping the query string and breaking deep links.
const loadStoredUser = () => {
  const savedUser = localStorage.getItem('user');
  const savedToken = localStorage.getItem('token');
  if (savedUser && savedToken) {
    // An expired token used to be rehydrated as a signed-in user: the UI
    // looked logged in while every save 401'd and was silently dropped.
    if (isTokenExpired(savedToken)) {
      clearStoredSession();
      storedSessionExpired = true;
      return null;
    }
    try {
      return { ...JSON.parse(savedUser), token: savedToken, isAuth0: false };
    } catch (error) {
      console.error('Error parsing saved user:', error);
      localStorage.removeItem('user');
      localStorage.removeItem('token');
    }
  }
  return null;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(loadStoredUser);
  const [error, setError] = useState(() => (storedSessionExpired ? SESSION_EXPIRED_MESSAGE : undefined));
  const [success, setSuccess] = useState(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [registering, setRegistering] = useState(false);

  // Auth0 integration (keep for backward compatibility)
  const {
    user: auth0User,
    isAuthenticated: auth0IsAuthenticated,
    getAccessTokenSilently,
    loginWithRedirect,
    logout: auth0Logout
  } = useAuth0();

  // Custom login function
  const login = async (credentials) => {
    setLoggingIn(true);
    setError(null);

    // Google OAuth (redirect flow) is ALREADY authenticated by the time we get
    // here: /auth/google/callback verified the code with Google, minted this
    // app's own session JWT (token_type "google") and handed it back on the
    // URL, which Signin.jsx passes in. There is nothing left to authenticate,
    // so adopt it and stop.
    //
    // Falling through to POST /login is what used to happen, and it always
    // failed: that is the PASSWORD endpoint, a Google login has no password,
    // and app.py rejects it with "Email and password are required". The
    // isGoogleLogin flag has been passed from Signin.jsx since 2025-10-24 but
    // was never read here.
    if (credentials?.isGoogleLogin) {
      const googleUser = credentials.user || {};
      const userData = {
        email: credentials.email,
        first_name: googleUser.first_name || '',
        last_name: googleUser.last_name || '',
        token: credentials.token,
        isAuth0: false,
      };
      setUser(userData);
      // Same shape the password path persists, so loadStoredUser() rehydrates
      // identically on refresh.
      localStorage.setItem('user', JSON.stringify({
        email: userData.email,
        first_name: userData.first_name,
        last_name: userData.last_name,
      }));
      localStorage.setItem('token', credentials.token);
      setSuccess('Login successful!');
      setLoggingIn(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(credentials),
      });

      const data = await response.json();

      if (response.ok) {
        const userData = {
          email: data.user.email,
          first_name: data.user.first_name,
          last_name: data.user.last_name,
          token: data.access_token,
          isAuth0: false
        };

        setUser(userData);
        localStorage.setItem('user', JSON.stringify({
          email: data.user.email,
          first_name: data.user.first_name,
          last_name: data.user.last_name
        }));
        localStorage.setItem('token', data.access_token);
        setSuccess('Login successful!');
      } else {
        setError(data.message || 'Login failed');
      }
    } catch (error) {
      console.error('Login error:', error);
      setError('Network error. Please try again.');
    } finally {
      setLoggingIn(false);
    }
  };

  // Custom register function
  const register = async (userData) => {
    setRegistering(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess('Registration successful! Logging you in...');

        // Automatically log in the user after successful registration
        setTimeout(async () => {
          try {
            await login({
              email: userData.email,
              password: userData.password
            });
          } catch (loginError) {
            console.error('Auto-login after registration failed:', loginError);
            setSuccess('Registration successful! Please log in.');
          }
        }, 1000); // Small delay to show success message

      } else {
        setError(data.error || 'Registration failed');
      }
    } catch (error) {
      console.error('Registration error:', error);
      setError('Network error. Please try again.');
    } finally {
      setRegistering(false);
    }
  };

  // Handle Auth0 authentication (keep for backward compatibility)
  const handleAuth0User = async () => {
    if (auth0IsAuthenticated && auth0User) {
      try {
        // Get Auth0 access token
        const auth0Token = await getAccessTokenSilently();

        // Create a unified user object that works with our backend
        const unifiedUser = {
          token: auth0Token,
          email: auth0User.email,
          auth0User: auth0User,
          isAuth0: true
        };

        setUser(unifiedUser);
      } catch (error) {
        console.error("Error getting Auth0 token:", error);
        setUser(null);
      }
    }
  };

  // End a session the server no longer accepts. Unlike logout(), this says why.
  const expireSession = useCallback(() => {
    clearStoredSession();
    setUser((current) => (current && !current.isAuth0 ? null : current));
    setError(SESSION_EXPIRED_MESSAGE);
  }, []);

  // Sign out when the token's own expiry passes, so an open tab doesn't keep
  // showing a signed-in UI whose saves all fail.
  useEffect(() => {
    if (!user || user.isAuth0 || !user.token) return undefined;
    if (isTokenExpired(user.token)) {
      expireSession();
      return undefined;
    }
    const exp = getTokenExpiry(user.token);
    if (!exp) return undefined;
    let timer;
    const schedule = () => {
      const remaining = exp - Date.now();
      if (remaining <= 0) {
        expireSession();
        return;
      }
      timer = setTimeout(schedule, Math.min(remaining, MAX_TIMEOUT_MS));
    };
    schedule();
    return () => clearTimeout(timer);
  }, [user, expireSession]);

  // Point the module-level 401 safety net (below) at this provider. Assigned
  // during render, not in an effect: child effects run before ours, and the
  // first chat/saved-discourse loads would otherwise slip past it.
  unauthorizedHandler = user && !user.isAuth0 ? expireSession : null;

  // Handle Auth0 user changes (only if no custom user is logged in)
  useEffect(() => {
    if (!user || user.isAuth0) {
      handleAuth0User();
    }
  }, [auth0IsAuthenticated, auth0User]);

  // Clear messages after 5 seconds
  useEffect(() => {
    if (error) {
      const clearErrorTimeout = setTimeout(() => {
        setError(null);
      }, 5000);
      return () => clearTimeout(clearErrorTimeout);
    }
  }, [error]);

  useEffect(() => {
    if (success) {
      const clearSuccessTimeout = setTimeout(() => {
        setSuccess(null);
      }, 5000);
      return () => clearTimeout(clearSuccessTimeout);
    }
  }, [success]);

  // Auth0 login function (keep for backward compatibility)
  const loginWithAuth0 = () => {
    loginWithRedirect();
  };

  // Unified logout function
  const logout = () => {
    if (user?.isAuth0) {
      auth0Logout({ returnTo: window.location.origin });
    } else {
      // Custom logout
      setUser(null);
      clearStoredSession();
      setSuccess('Logged out successfully!');
    }
  };

  const value = {
    user,
    login,
    register,
    logout,
    expireSession,
    loginWithAuth0,
    loggingIn,
    registering,
    error,
    success,
    isAuth0User: user?.isAuth0 || false,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
