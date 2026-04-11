const AUTH_SESSION_KEY = "authSessionActive";
const AUTH_TOKEN_KEY = "token";
const AUTH_EVENT = "auth-changed";

export const isAuthenticated = () => localStorage.getItem(AUTH_SESSION_KEY) === "true";

export const setAuthenticated = (token?: string | null) => {
  localStorage.setItem(AUTH_SESSION_KEY, "true");
  if (token && token.trim()) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
};

export const clearAuthenticated = () => {
  localStorage.removeItem(AUTH_SESSION_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem("isLoggedIn");
  window.dispatchEvent(new Event(AUTH_EVENT));
};

export const authEventName = AUTH_EVENT;
