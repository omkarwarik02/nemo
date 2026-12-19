import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/providers/AuthProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { configureNotifications } from "@/lib/notifications";
import { colors, fontAssets } from "@/theme";

// Keep the native splash up until fonts are ready, so there's no flash of system font.
SplashScreen.preventAutoHideAsync();
// The native splash fades into the animated one (same Nemo, same spot).
SplashScreen.setOptions({ duration: 250, fade: true });
configureNotifications();

export default function RootLayout() {
  const [loaded, error] = useFonts(fontAssets);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Restores the session in the background while the animated splash plays. */}
        <AuthProvider>
          <ThemeProvider>
            {(scheme) => (
              <>
                <StatusBar style={scheme === "dark" ? "light" : "dark"} />
                {/* A new key on a theme change remounts the screens with the new colours. */}
                <Stack
                  key={scheme}
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.bg },
                    animation: "slide_from_right",
                  }}
                >
                  <Stack.Screen name="index" options={{ animation: "none" }} />
                  <Stack.Screen
                    name="intro"
                    options={{ animation: "fade", gestureEnabled: false }}
                  />
                  <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
                  <Stack.Screen
                    name="(app)"
                    options={{ animation: "fade", gestureEnabled: false }}
                  />
                </Stack>
              </>
            )}
          </ThemeProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
