import type React from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Geist_300Light,
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  Geist_800ExtraBold,
  Geist_900Black,
} from '@expo-google-fonts/geist';

import { useColorScheme } from '@/components/use-color-scheme';
import AuthProvider from '@/src/context/AuthContext';
import ImportProvider from '@/src/context/ImportContext';
import { OverlayNavigatorProvider } from '@/src/context/OverlayNavigatorContext';
import OverlayHost from '@/src/components/shared/OverlayHost';
import GlobalTabBar from '@/src/components/shared/GlobalTabBar';
import ImportProgressBanner from '@/src/components/shared/ImportProgressBanner';

const queryClient = new QueryClient();

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout(): React.JSX.Element | null {
  const [loaded, error] = useFonts({
    SpaceMono: require<number>('../assets/fonts/SpaceMono-Regular.ttf'),
    Geist_300Light,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    Geist_800ExtraBold,
    Geist_900Black,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      void SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <KeyboardProvider>
          <AuthProvider>
            <ImportProvider>
              <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
                <OverlayNavigatorProvider>
                  <Stack>
                    <Stack.Screen name="index" options={{ headerShown: false }} />
                    <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                    <Stack.Screen name="film/index" options={{ headerShown: false }} />
                    <Stack.Screen name="film/[tmdbId]" options={{ headerShown: false }} />
                    <Stack.Screen name="series/index" options={{ headerShown: false }} />
                    <Stack.Screen name="series/[tmdbId]" options={{ headerShown: false }} />
                    <Stack.Screen name="list/[id]" options={{ headerShown: false }} />
                    <Stack.Screen name="watchlist" options={{ headerShown: false }} />
                    <Stack.Screen name="user-lists/[userId]" options={{ headerShown: false }} />
                    <Stack.Screen name="lists/me" options={{ headerShown: false }} />
                    <Stack.Screen name="lists/folder/[folderId]" options={{ headerShown: false }} />
                    <Stack.Screen name="log" options={{ headerShown: false }} />
                    <Stack.Screen name="review/[id]" options={{ headerShown: false }} />
                    <Stack.Screen name="settings" options={{ headerShown: false }} />
                    <Stack.Screen name="profile-backdrop" options={{ headerShown: false }} />
                    <Stack.Screen name="import/letterboxd" options={{ headerShown: false }} />
                    <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
                  </Stack>
                  <OverlayHost />
                  <GlobalTabBar />
                  <ImportProgressBanner />
                </OverlayNavigatorProvider>
              </ThemeProvider>
            </ImportProvider>
          </AuthProvider>
        </KeyboardProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
