// Where to send someone after they sign in, when a link (such as a study-group
// invitation) brought them here signed out. sessionStorage, not router state,
// because Google sign-in leaves the site and comes back.
const KEY = "asv_return_to";
const HOME = "/home";

const isAppPath = (path) => typeof path === "string" && /^\/home(\?|$)/.test(path);

export function rememberReturnTo(path) {
  try {
    if (isAppPath(path) && path !== HOME) sessionStorage.setItem(KEY, path);
  } catch {
    /* sessionStorage unavailable: they land on the home page instead */
  }
}

export function getReturnTo() {
  try {
    const path = sessionStorage.getItem(KEY);
    return isAppPath(path) ? path : HOME;
  } catch {
    return HOME;
  }
}

export function clearReturnTo() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
}
