import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || ("http://" + "127.0.0.1:8000/api");
export const WS_URL = import.meta.env.VITE_WS_URL || ("ws://" + "127.0.0.1:8000/ws/city/");


const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("pulsegrid_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const hadToken = localStorage.getItem("pulsegrid_token");
    if (error.response && error.response.status === 401 && hadToken) {
      localStorage.removeItem("pulsegrid_token");
      localStorage.removeItem("pulsegrid_user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export function errorText(err) {
  const data = err && err.response && err.response.data;
  if (!data) {
    if (err && err.message === "Network Error") {
      return "Cannot reach the server. Is Terminal 1 (daphne) running on port 8000?";
    }
    return (err && err.message) || "Something went wrong";
  }
  if (typeof data === "string") return "Server error. Check the backend terminal for details.";
  if (data.detail) return data.detail;
  return Object.entries(data)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(" ") : value}`)
    .join(" | ");
}

export function rupees(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN");
}

export function fmtDateTime(iso) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function fmtTime(iso) {
  if (!iso) return "-";
  return new Date(iso).toLocaleTimeString("en-IN");
}

export function homeFor(role) {
  if (role === "owner") return "/owner";
  if (role === "planner") return "/analytics";
  return "/command";
}

export default api;
