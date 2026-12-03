/* API service for authentication - replaces store-based auth */

import type { Res } from "./index";

/** Attempt login using the backend Auth API. On success, resolves with user id. */
export async function loginAPI(email: string, password: string): Promise<Res> {
  const response = await fetch("/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    return { ok: false, error: data.detail || "Login falhou" };
  }

  // Store tokens in secure localStorage (httpOnly cookie preferred in production)
  if (data.access_token) {
    localStorage.setItem("estoca_access_token", data.access_token);
    localStorage.setItem("estoca_refresh_token", data.refresh_token);
  }

  return { ok: true, id: String(data.user.id) };
}

/** Register a new user via the backend Auth API. */
export async function registerAPI(
  email: string,
  password: string,
  fullName: string,
  role: string = "cliente"
): Promise<Res> {
  const response = await fetch("/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, full_name: fullName, role }),
  });

  const data = await response.json();

  if (!response.ok) {
    return { ok: false, error: data.detail || "Registro falhou" };
  }

  if (data.access_token) {
    localStorage.setItem("estoca_access_token", data.access_token);
    localStorage.setItem("estoca_refresh_token", data.refresh_token);
  }

  return { ok: true, id: String(data.user.id) };
}

/** Log out: remove tokens from storage. */
export function logoutAPI(): Res {
  localStorage.removeItem("estoca_access_token");
  localStorage.removeItem("estoca_refresh_token");
  return { ok: true, id: undefined };
}

/** Get the current access token. */
export function getAccessToken(): string | null {
  return localStorage.getItem("estoca_access_token");
}

/** Get the current refresh token. */
export function getRefreshToken(): string | null {
  return localStorage.getItem("estoca_refresh_token");
}

/** Verify if user is authenticated. */
export function isAuthenticated(): boolean {
  return !!getAccessToken();
}

/** Refresh the access token using the refresh token. */
export async function refreshTokenAPI(): Promise<{ ok: boolean; error?: string }> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return { ok: false, error: "Nenhum refresh token disponível" };

  const response = await fetch("/api/v1/auth/refresh", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${refreshToken}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    // Token invalid/revoked -> logout
    localStorage.removeItem("estoca_access_token");
    localStorage.removeItem("estoca_refresh_token");
    return { ok: false, error: data.detail || "Falha ao renovar token" };
  }

  if (data.access_token) {
    localStorage.setItem("estoca_access_token", data.access_token);
    localStorage.setItem("estoca_refresh_token", data.refresh_token);
  }

  return { ok: true };
}