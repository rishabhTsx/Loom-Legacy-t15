import { useEffect, useRef, useState } from "react";
import api from "../api/axiosInstance";
import useApi from "../hooks/api.hook";
import { AuthContext } from "./AuthContext";

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const current = useRef(null);
  const auth = useApi();

  function updateSession(value) {
    current.current = value;
    setSession(value);
  }

  useEffect(() => {
    let active = true;
    let refreshing;
    // A rotating cookie can only be exchanged once. Share that request across retries.
    function refresh() {
      refreshing ??= auth
        .refreshSession()
        .then(({ data }) => data.data)
        .finally(() => {
          refreshing = null;
        });
      return refreshing;
    }

    const request = api.interceptors.request.use((config) => {
      if (current.current) {
        config.headers.Authorization = "Bearer " + current.current.accessToken;
        config.sessionUserId = current.current.user.id;
      }
      return config;
    });
    const response = api.interceptors.response.use(undefined, async (error) => {
      const config = error.config;
      const previous = current.current;
      if (
        error.response?.status !== 401 ||
        !previous ||
        !config ||
        config.skipAuthRefresh ||
        config._retry
      )
        throw error;
      config._retry = true;
      if (config.headers.Authorization === "Bearer " + previous.accessToken) {
        try {
          const next = await refresh();
          if (active && current.current === previous) updateSession(next);
        } catch (failure) {
          if (
            active &&
            current.current === previous &&
            failure.response?.status === 401
          )
            updateSession(null);
          throw failure;
        }
      }
      // Never replay a write under a different signed-in account.
      if (!current.current || current.current.user.id !== config.sessionUserId)
        throw error;
      return api(config);
    });

    async function restoreSession() {
      try {
        const next = await refresh();
        if (!active) return;
        current.current = next;
        const { data } = await auth.getCurrentUser();
        if (active) updateSession({ ...next, user: data.data.user });
      } catch {
        if (active) updateSession(null);
      } finally {
        if (active) setIsAuthLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
      api.interceptors.request.eject(request);
      api.interceptors.response.eject(response);
    };
  }, [auth]);

  const login = async (credentials) => {
    const { data } = await auth.loginUser(credentials);
    updateSession(data.data);
  };
  const logout = async () => {
    await auth.logoutUser();
    updateSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user,
        accessToken: session?.accessToken,
        isAuthenticated: !!session,
        isAuthLoading,
        login,
        logout,
        register: auth.registerUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
