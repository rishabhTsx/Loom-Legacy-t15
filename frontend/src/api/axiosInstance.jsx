import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.DEV
    ? "/api"
    : import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  timeout: 30000,
});

export function getErrors(error) {
  const data = error.response?.data;
  return (
    data?.errors || [
      {
        field: "form",
        message:
          data?.message || "Could not reach the store. Please try again.",
      },
    ]
  );
}

export default api;
