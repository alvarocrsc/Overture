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

const refreshAxios = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

let refreshPromise: Promise<string | null> | null = null;

const api = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig): Promise<InternalAxiosRequestConfig> => {
    const token = await getToken();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
);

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
