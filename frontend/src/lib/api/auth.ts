/* API service for authentication - replaces store-based auth */

import type { Res } from "./index";
import { isRole } from "../roles";
import type { Role, User } from "../types";

function authHeaders(): HeadersInit {
  const token = getAccessToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function responseError(data: { detail?: unknown }, fallback: string): string {
  return typeof data.detail === "string" ? data.detail : fallback;
}

function toUser(data: { id: number | string; email: string; full_name: string; role: string }): User | null {
  if (!isRole(data.role)) return null;
  return {
    id: String(data.id),
    email: data.email,
    name: data.full_name,
    role: data.role,
  };
}

/** Attempt login using the backend Auth API. */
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

  if (!data.user || typeof data.user.email !== "string" || typeof data.user.full_name !== "string") {
    return { ok: false, error: "O servidor retornou dados de usuário inválidos." };
  }

  const user = toUser(data.user);
  if (!user) {
    return { ok: false, error: "O servidor retornou dados de usuário inválidos." };
  }

  // Store tokens in secure localStorage (httpOnly cookie preferred in production)
  if (data.access_token) {
    localStorage.setItem("estoca_access_token", data.access_token);
    localStorage.setItem("estoca_refresh_token", data.refresh_token);
  }

  return { ok: true, id: user.id, user };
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

/** Create a user account using the administrator-only backend endpoint. */
export async function createUserAPI(
  email: string,
  password: string,
  fullName: string,
  role: Role,
): Promise<Res> {
  const token = getAccessToken();
  const response = await fetch("/api/v1/auth/users", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ email, password, full_name: fullName, role }),
  });
  const data = await response.json();

  if (!response.ok) {
    return { ok: false, error: responseError(data, "Confira os dados informados e tente novamente.") };
  }

  return { ok: true, id: String(data.id) };
}

export async function listUsersAPI(): Promise<Res> {
  const response = await fetch("/api/v1/auth/users", { headers: authHeaders() });
  const data = await response.json();
  if (!response.ok) return { ok: false, error: responseError(data, "Não foi possível carregar os usuários.") };
  if (!Array.isArray(data)) return { ok: false, error: "O servidor retornou uma lista de usuários inválida." };

  const users: User[] = [];
  for (const item of data) {
    if (
      !item ||
      typeof item.id !== "number" ||
      typeof item.email !== "string" ||
      typeof item.full_name !== "string" ||
      typeof item.role !== "string"
    ) {
      return { ok: false, error: "O servidor retornou dados de usuário inválidos." };
    }
    const user = toUser(item);
    if (!user) return { ok: false, error: "O servidor retornou um perfil de usuário inválido." };
    users.push(user);
  }

  return { ok: true, users };
}

export async function updateUserAPI(
  id: string,
  input: { email: string; fullName: string; role: Role; password?: string },
): Promise<Res> {
  const response = await fetch(`/api/v1/auth/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify({
      email: input.email,
      full_name: input.fullName,
      role: input.role,
      ...(input.password ? { password: input.password } : {}),
    }),
  });
  const data = await response.json();
  if (!response.ok) return { ok: false, error: responseError(data, "Não foi possível atualizar o usuário.") };
  return { ok: true, id: String(data.id) };
}

export async function deleteUserAPI(id: string): Promise<Res> {
  const response = await fetch(`/api/v1/auth/users/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!response.ok) {
    const data = await response.json();
    return { ok: false, error: responseError(data, "Não foi possível excluir o usuário.") };
  }
  return { ok: true, id };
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