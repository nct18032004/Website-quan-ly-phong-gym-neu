import axios, { type AxiosError } from "axios";
import type {
  AccountMePayload,
  ApiErrorBody,
  ApiPaginated,
  ApiSuccess,
  AuthMePayload,
  LoginResponse,
} from "./types";

const baseURL = import.meta.env.VITE_API_BASE ?? "/api/v1";

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

const ACCESS = "gym_access_token";
const REFRESH = "gym_refresh_token";

export function getStoredAccessToken(): string | null {
  return localStorage.getItem(ACCESS);
}

export function getStoredRefreshToken(): string | null {
  return localStorage.getItem(REFRESH);
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(ACCESS, access);
  localStorage.setItem(REFRESH, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
}

api.interceptors.request.use((config) => {
  const t = getStoredAccessToken();
  if (t) {
    config.headers.Authorization = `Bearer ${t}`;
  }
  return config;
});

let refreshing: Promise<string | null> | null = null;

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config;
    const status = error.response?.status;
    if (status === 401 && original && !(original as { _retry?: boolean })._retry) {
      const refresh = getStoredRefreshToken();
      if (!refresh) {
        clearTokens();
        window.location.href = "/login";
        return Promise.reject(error);
      }
      (original as { _retry?: boolean })._retry = true;
      try {
        refreshing =
          refreshing ??
          axios
            .post<{ success: boolean; data: { accessToken: string; refreshToken: string } }>(
              `${baseURL}/auth/refresh`,
              { refreshToken: refresh }
            )
            .then((r) => {
              const d = r.data.data;
              setTokens(d.accessToken, d.refreshToken);
              return d.accessToken;
            })
            .catch(() => {
              clearTokens();
              window.location.href = "/login";
              return null;
            })
            .finally(() => {
              refreshing = null;
            });
        const newAccess = await refreshing;
        if (newAccess && original.headers) {
          original.headers.Authorization = `Bearer ${newAccess}`;
          return api(original);
        }
      } catch {
        clearTokens();
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export async function apiGet<T>(url: string, params?: object): Promise<T> {
  const { data } = await api.get<ApiSuccess<T>>(url, { params });
  return data.data;
}

export async function apiGetPaginated<T>(url: string, params?: object): Promise<ApiPaginated<T>> {
  const { data } = await api.get<ApiPaginated<T>>(url, { params });
  return data;
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  const { data } = await api.post<ApiSuccess<LoginResponse>>("/auth/login", { email, password });
  return data.data;
}

export async function fetchAuthMe(): Promise<AuthMePayload> {
  return apiGet<AuthMePayload>("/auth/me");
}

export async function fetchAccountMe(): Promise<AccountMePayload> {
  return apiGet<AccountMePayload>("/account/me");
}

export async function patchAccountMe(body: Record<string, unknown>): Promise<AccountMePayload> {
  return apiPatch<AccountMePayload>("/account/me", body);
}

export async function registerMemberRequest(body: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}): Promise<{ message: string; otp?: string }> {
  return apiPost("/auth/register", body);
}

export async function verifyEmailRequest(email: string, otp: string): Promise<{ message: string }> {
  return apiPost("/auth/verify-email", { email, otp });
}

export async function forgotPasswordRequest(email: string): Promise<{ message: string; otp?: string }> {
  return apiPost("/auth/forgot-password", { email });
}

export async function resetPasswordRequest(
  email: string,
  otp: string,
  newPassword: string
): Promise<{ message: string }> {
  return apiPost("/auth/reset-password", { email, otp, newPassword });
}

export async function logoutRequest(): Promise<void> {
  const refresh = getStoredRefreshToken();
  await api.post("/auth/logout", { refreshToken: refresh ?? undefined });
}

export async function apiPost<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await api.post<ApiSuccess<T>>(url, body);
  return data.data;
}

export async function apiPatch<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await api.patch<ApiSuccess<T>>(url, body);
  return data.data;
}

export async function apiDelete<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await api.delete<ApiSuccess<T>>(url, { data: body ?? undefined });
  return data.data;
}
