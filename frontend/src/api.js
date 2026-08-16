import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://trade-ethiopia.onrender.com[0m"
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("task_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
