import { createContext, useCallback, useContext, useState } from 'react';

interface RegisterState {
  email: string;
  password: string;
  username: string;
  avatarUri: string | null;
  favoriteFilmIds: number[];
}

export interface RegisterContextType extends RegisterState {
  setEmail: (v: string) => void;
  setPassword: (v: string) => void;
  setUsername: (v: string) => void;
  setAvatarUri: (v: string | null) => void;
  toggleFavorite: (filmId: number) => void;
  reset: () => void;
}

const initialState: RegisterState = {
  email: '',
  password: '',
  username: '',
  avatarUri: null,
  favoriteFilmIds: [],
};

const RegisterContext = createContext<RegisterContextType | null>(null);

export function useRegister(): RegisterContextType {
  const ctx = useContext(RegisterContext);
  if (!ctx) {
    throw new Error('useRegister must be used within a RegisterProvider');
  }
  return ctx;
}

export function RegisterProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [state, setState] = useState<RegisterState>(initialState);

  const setEmail = useCallback((v: string): void => {
    setState((prev) => ({ ...prev, email: v }));
  }, []);

  const setPassword = useCallback((v: string): void => {
    setState((prev) => ({ ...prev, password: v }));
  }, []);

  const setUsername = useCallback((v: string): void => {
    setState((prev) => ({ ...prev, username: v }));
  }, []);

  const setAvatarUri = useCallback((v: string | null): void => {
    setState((prev) => ({ ...prev, avatarUri: v }));
  }, []);

  const toggleFavorite = useCallback((filmId: number): void => {
    setState((prev) => {
      const exists = prev.favoriteFilmIds.includes(filmId);
      if (exists) {
        return {
          ...prev,
          favoriteFilmIds: prev.favoriteFilmIds.filter((id) => id !== filmId),
        };
      }
      if (prev.favoriteFilmIds.length >= 4) {
        return prev;
      }
      return { ...prev, favoriteFilmIds: [...prev.favoriteFilmIds, filmId] };
    });
  }, []);

  const reset = useCallback((): void => {
    setState(initialState);
  }, []);

  const value: RegisterContextType = {
    ...state,
    setEmail,
    setPassword,
    setUsername,
    setAvatarUri,
    toggleFavorite,
    reset,
  };

  return <RegisterContext.Provider value={value}>{children}</RegisterContext.Provider>;
}
