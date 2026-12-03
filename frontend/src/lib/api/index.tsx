/* API context and hooks - integrates backend auth with frontend store */

import { createContext, useContext, type ReactNode } from "react";
import { loginAPI, registerAPI, logoutAPI, getAccessToken, getRefreshToken, isAuthenticated, refreshTokenAPI } from "./auth";
import type { User } from "../types";

export type Res = { ok: true; id?: string; user?: User; users?: User[] } | { ok: false; error: string };

interface ApiContextValue {
  login: (email: string, password: string) => Promise<Res>;
  register: (email: string, password: string, fullName: string, role?: string) => Promise<Res>;
  logout: () => Promise<Res>;
  isAuthenticated: () => boolean;
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  refreshToken: () => Promise<{ ok: boolean; error?: string }>;
}

const ApiContext = createContext<ApiContextValue | null>(null);

export function useApi(): ApiContextValue {
  const v = useContext(ApiContext);
  if (!v) throw new Error("useApi precisa estar dentro de <ApiProvider>");
  return v;
}

export function ApiProvider({ children }: { children: ReactNode }) {
  const register = async (email: string, password: string, fullName: string, role?: string): Promise<Res> => {
    const result = await registerAPI(email, password, fullName, role || "cliente");
    if (!result.ok || !result.id) return result;
    return loginAPI(email, password);
  };

  const value: ApiContextValue = {
    login: loginAPI,
    register,
    logout: async () => logoutAPI(),
    isAuthenticated,
    getAccessToken,
    getRefreshToken,
    refreshToken: refreshTokenAPI,
  };

  return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>;
}