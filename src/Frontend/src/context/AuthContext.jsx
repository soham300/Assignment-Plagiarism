import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getStoredToken, setStoredToken } from "../services/api";
import { useNotification } from "./NotificationContext";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showCustomAlert } = useNotification();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const [authModal, setAuthModal] = useState({
    open: false,
    panel: "login", // "login" | "signup" | "reset"
  });

  const openAuthModal = useCallback((panel = "login") => {
    setAuthModal({ open: true, panel });
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }));
  }, []);

  const switchAuthPanel = useCallback((panel) => {
    setAuthModal({ open: true, panel });
  }, []);

  const refreshUser = useCallback(
    async ({ silent = true } = {}) => {
      const currentToken = getStoredToken();
      if (!currentToken) {
        setUser(null);
        setToken(null);
        setLoading(false);
        return null;
      }

      try {
        const profile = await api.getProfile();
        setUser(profile);
        setToken(currentToken);
        setLoading(false);
        return profile;
      } catch (err) {
        if (err.status === 401) {
          setStoredToken(null);
          setToken(null);
          setUser(null);
          if (!silent) {
            await showCustomAlert("Your session has expired. Please log in again.", "warning");
          }
        }
        setLoading(false);
        return null;
      }
    },
    [showCustomAlert]
  );

  useEffect(() => {
    refreshUser({ silent: true });
  }, [refreshUser]);

  const login = useCallback(
    async (email, password) => {
      const res = await api.login(email.trim().toLowerCase(), password);
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      closeAuthModal();
      await showCustomAlert("Login successful!", "success");
      return res;
    },
    [closeAuthModal, showCustomAlert]
  );

  const signup = useCallback(
    async ({ username, email, password }) => {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await api.signup({
        username: username.trim(),
        email: normalizedEmail,
        password,
      });
      setStoredToken(null);
      setToken(null);
      setUser(null);
      await showCustomAlert("Account created successfully! Please login.", "success");
      setAuthModal({ open: true, panel: "login" });
      return res;
    },
    [showCustomAlert]
  );

  const logout = useCallback(
    async ({ silent = false } = {}) => {
      setStoredToken(null);
      setToken(null);
      setUser(null);
      sessionStorage.removeItem("assignCheckReport");
      sessionStorage.removeItem("selectedReport");
      sessionStorage.removeItem("selectedReportId");
      sessionStorage.removeItem("viewReport");
      sessionStorage.removeItem("showsthedisplayornot");
      sessionStorage.removeItem("lastSessionMode");
      sessionStorage.removeItem("lastSessionResult");
      sessionStorage.removeItem("reportData");
      if (!silent) {
        await showCustomAlert("You have been logged out.", "info");
      }
    },
    [showCustomAlert]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        authModal,
        openAuthModal,
        closeAuthModal,
        switchAuthPanel,
        login,
        signup,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
