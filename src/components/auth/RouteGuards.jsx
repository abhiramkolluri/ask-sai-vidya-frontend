import React, { useEffect, useRef } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { clearReturnTo, getReturnTo, rememberReturnTo } from "../../helpers/returnTo";

// Pages that need an account. A signed-out visitor goes to sign-in, and the link
// they followed is remembered so signing in brings them back to it.
export const PrivateRoute = () => {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const wasSignedIn = useRef(false);

  useEffect(() => {
    if (user) {
      wasSignedIn.current = true;
      clearReturnTo();
    }
  }, [user]);

  if (user) return <Outlet />;
  // Not after signing out here: the next person to sign in may be someone else.
  if (!wasSignedIn.current) rememberReturnTo(pathname + search);
  return <Navigate to="/signin" />;
};

// Sign-in pages: someone already signed in goes to the app.
export const ProtectedRoute = () => {
  const { user } = useAuth();
  return !user ? <Outlet /> : <Navigate to={getReturnTo()} />;
};
