import { createContext, useContext, useState } from "react";
import api from "./api";

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

function readSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("pulsegrid_user"));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSavedUser());

  function saveSession(data) {
    localStorage.setItem("pulsegrid_token", data.access);
    localStorage.setItem("pulsegrid_user", JSON.stringify(data.user));
    setUser(data.user);
  }

  async function login(username, password) {
    const { data } = await api.post("/auth/login/", { username, password });
    saveSession(data);
    return data.user;
  }

  async function register(form) {
    const { data } = await api.post("/auth/register/", form);
    saveSession(data);
    return data.user;
  }

  function logout() {
    localStorage.removeItem("pulsegrid_token");
    localStorage.removeItem("pulsegrid_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>{children}</AuthContext.Provider>
  );
}
