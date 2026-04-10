import { createContext, useContext, useMemo, useState } from "react";
import { api, setAccessToken } from "../services/api";

const AuthContext = createContext(null);

const storageKey = "office_portal_auth";

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return { token: "", user: null };
    const parsed = JSON.parse(saved);
    setAccessToken(parsed.token);
    return parsed;
  });

  const login = async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    const next = response.data.data;
    setAccessToken(next.token);
    setAuth(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  };

  const logout = () => {
    setAccessToken("");
    setAuth({ token: "", user: null });
    localStorage.removeItem(storageKey);
  };

  const can = (permission) => auth.user?.permissions?.includes(permission) ?? false;

  const value = useMemo(() => ({ auth, login, logout, can }), [auth]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
