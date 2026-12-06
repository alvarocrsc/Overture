import {
  type AxiosResponse,
  type InternalAxiosRequestConfig,
  create,
  isAxiosError,
} from 'axios';
import { router } from 'expo-router';
import { clearToken, getToken, setToken } from './token';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retry?: boolean;
  }
}

/**
 * A plain axios instance used exclusively for the token-refresh call.
 * It has no interceptors, preventing infinite retry loops when the
 * refresh endpoint itself returns a 401.
 */
const refreshAxios = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

let refreshPromise: Promise<string | null> | null = null;

/**
 * The configured axios instance used by every screen and service in the app.
 * Automatically attaches the JWT access token to outgoing requests and
 * handles silent token refresh on 401 responses.
 */
const api = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Request interceptor — attaches the JWT access token as a Bearer header
 * before every outgoing request, if a token is present in SecureStore.
 */
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig): Promise<InternalAxiosRequestConfig> => {
    const token = await getToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
);

/**
 * Response interceptor — on a 401 response, attempts a silent token refresh
 * using the httpOnly refresh-token cookie. If the refresh succeeds the
 * original request is retried with the new token. If it fails the user is
 * redirected to the login screen.
 */
api.interceptors.response.use(
  (response: AxiosResponse): AxiosResponse => response,
  async (error: unknown): Promise<AxiosResponse> => {
    if (!isAxiosError(error)) {
      throw error;
    }

    const config = error.config;

    if (error.response?.status === 401 && config && !config._retry) {
      config._retry = true;

      if (!refreshPromise) {
        // If there's no stored token at all, the user is already signed out.
        // Don't try to refresh and don't navigate — the auth gate (index.tsx)
        // owns the unauthenticated routing. This prevents (tabs) screens
        // mounting at launch from hijacking navigation to /login when the
        // user should land on /welcome.
        const existingToken = await getToken();
        if (!existingToken) {
          throw error;
        }

        refreshPromise = refreshAxios
          .post<{ data: { accessToken: string } }>('/auth/refresh-token')
          .then(async (res) => {
            const token = res.data.data.accessToken;
            await setToken(token);
            return token;
          })
          .catch(async (): Promise<null> => {
            await clearToken();
            router.replace('/(auth)/login');
            return null;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newToken = await refreshPromise;
      if (newToken === null) {
        throw error;
      }

      config.headers['Authorization'] = `Bearer ${newToken}`;
      return api(config);
    }

    throw error;
  },
);

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!isAxiosError<unknown>(error)) return fallback;
  const body = error.response?.data;
  if (typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string') {
    return body.error;
  }
  return fallback;
}

export default api;
