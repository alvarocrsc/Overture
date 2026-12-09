import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { router } from 'expo-router';
import CookieManager from '@react-native-cookies/cookies';
import api from '../lib/api';
import { clearToken, getToken, setToken } from '../lib/token';
import type { RatingFormat } from '../types/profile.types';

export interface User {
  id: number;
  username: string;
  email: string;
  avatar_url: string | null;
  accent_color: string;
  film_rating_format: RatingFormat;
  series_rating_format: RatingFormat;
}

export interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    username: string,
    email: string,
    password: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (partial: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

interface LoginResponseData {
  data: {
    accessToken: string;
    user: User;
  };
}

interface MeResponseData {
  data: User;
}

// Never call this after a login: the login response stores the httpOnly
// refresh-token cookie, and clearing it then breaks silent token refresh.
async function clearWebSessionCookies(): Promise<void> {
  await CookieManager.clearAll().catch((): void => {});
  await CookieManager.clearAll(true).catch((): void => {});
}

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect((): void => {
    const hydrate = async (): Promise<void> => {
      const token = await getToken();
      if (token) {
        await api
          .get<MeResponseData>('/users/me')
          .then((res) => {
            setUser(res.data.data);
          })
          .catch(async (): Promise<void> => {
            await clearToken();
          });
      }
      setIsLoading(false);
    };

    void hydrate();
  }, []);

  const applyCredentials = useCallback(
    async (accessToken: string, userData: User): Promise<void> => {
      await setToken(accessToken);
      setUser(userData);
    },
    [],
  );

  const login = useCallback(
    async (email: string, password: string): Promise<void> => {
      await clearWebSessionCookies();
      const res = await api.post<LoginResponseData>('/auth/login', {
        email,
        password,
      });
      await applyCredentials(res.data.data.accessToken, res.data.data.user);
      router.replace('/home');
    },
    [applyCredentials],
  );

  const register = useCallback(
    async (
      username: string,
      email: string,
      password: string,
    ): Promise<void> => {
      await clearWebSessionCookies();
      await api.post('/auth/register', { username, email, password });
      const res = await api.post<LoginResponseData>('/auth/login', {
        email,
        password,
      });
      await applyCredentials(res.data.data.accessToken, res.data.data.user);
    },
    [applyCredentials],
  );

  const logout = useCallback(async (): Promise<void> => {
    await api.post('/auth/logout').catch((): void => {});
    await clearToken();
    await clearWebSessionCookies();
    setUser(null);
    router.replace('/login');
  }, []);

  const updateUser = useCallback((partial: Partial<User>): void => {
    setUser((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated: user !== null,
    login,
    register,
    logout,
    updateUser,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}
