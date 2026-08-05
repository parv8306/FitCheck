import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [hasProfile, setHasProfile] = useState(false);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const token = localStorage.getItem("fc_token");
    if (!token) {
      setUser(null);
      setHasProfile(false);
      setLoading(false);
      return;
    }
    try {
      const data = await api.me();
      setUser(data.user);
      setHasProfile(data.hasProfile);
    } catch {
      localStorage.removeItem("fc_token");
      setUser(null);
      setHasProfile(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function login(email, password) {
    const data = await api.login({ email, password });
    localStorage.setItem("fc_token", data.token);
    setUser(data.user);
    await refresh();
    return data.user;
  }

  async function register(name, email, password) {
    const data = await api.register({ name, email, password });
    localStorage.setItem("fc_token", data.token);
    setUser(data.user);
    setHasProfile(false);
    return data.user;
  }

  async function loginWithGoogle(credential) {
    const data = await api.googleAuth(credential);
    localStorage.setItem("fc_token", data.token);
    setUser(data.user);
    await refresh();
    return data.user;
  }

  function logout() {
    localStorage.removeItem("fc_token");
    setUser(null);
    setHasProfile(false);
  }

  return (
    <AuthContext.Provider
      value={{ user, hasProfile, loading, login, register, loginWithGoogle, logout, refresh, setHasProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
