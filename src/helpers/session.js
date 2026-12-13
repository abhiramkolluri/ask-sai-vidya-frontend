// Session-token expiry helpers.
//
// The backend's session JWTs expire (30 days for Google sign-in, 7 days for
// password sign-in). Before these helpers existed, the frontend kept an expired
// token in localStorage forever: the UI looked signed in, every authenticated
// call returned 401 "Invalid or expired token", and the callers swallowed it.
// New chat threads, highlights and comments then silently failed to save.

const CLOCK_SKEW_MS = 60 * 1000;

// Returns the token's expiry in ms since epoch, null if the token has no `exp`,
// or undefined if the token can't be decoded at all.
export const getTokenExpiry = (token) => {
  if (!token || typeof token !== "string") return undefined;
  const parts = token.split(".");
  if (parts.length !== 3) return undefined;
  try {
    let b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    b64 += "=".repeat((4 - (b64.length % 4)) % 4);
    const payload = JSON.parse(atob(b64));
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch (e) {
    return undefined;
  }
};

// Treat a token as unusable when it's past (or within a minute of) its expiry,
// or isn't a JWT at all. A JWT with no `exp` is left alone.
export const isTokenExpired = (token) => {
  const exp = getTokenExpiry(token);
  if (exp === undefined) return true;
  if (exp === null) return false;
  return exp - CLOCK_SKEW_MS <= Date.now();
};

export const SESSION_EXPIRED_MESSAGE = "Your session expired. Please sign in again.";
