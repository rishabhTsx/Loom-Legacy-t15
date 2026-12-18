import api from "../api/axiosInstance";

const authApi = {
  registerUser: (body) =>
    api.post("/auth/register", body, { skipAuthRefresh: true }),
  loginUser: (body) => api.post("/auth/login", body, { skipAuthRefresh: true }),
  logoutUser: () => api.post("/auth/logout"),
  refreshSession: () =>
    api.post("/auth/refresh-token", {}, { skipAuthRefresh: true }),
  getCurrentUser: () => api.get("/auth/me", { skipAuthRefresh: true }),
};

export default function useApi() {
  return authApi;
}
