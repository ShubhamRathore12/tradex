import { DarkTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';

import { AuthGate } from '@/components/AuthGate';
import { MarketEngine } from '@/components/MarketEngine';
import { Coin3D, ToastHost } from '@/components/ui/fx';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/store/auth';
import { C } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, primary: C.accent, text: C.text, border: C.border },
};

function Intro({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1900);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <Animated.View exiting={FadeOut.duration(450)} style={[StyleSheet.absoluteFill, styles.intro]}>
      <Coin3D size={110} speed={1600} />
      <Animated.View entering={ZoomIn.delay(250).springify()} style={{ alignItems: 'center', gap: 6, marginTop: 18 }}>
        <Txt v="h1">TradeX</Txt>
        <Animated.View entering={FadeIn.delay(600)}>
          <Txt v="label">AI-powered trading, beautifully simulated</Txt>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** Any render error in any screen lands here instead of breaking the app. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.intro, { padding: 24, gap: 14 }]}>
      <Txt v="h2">Something went wrong</Txt>
      <Txt v="small" style={{ textAlign: 'center' }} selectable>
        {error.message}
      </Txt>
      <Press3D onPress={retry} style={styles.retry}>
        <Txt v="title" color={C.white}>
          Try again
        </Txt>
      </Press3D>
    </View>
  );
}

const APP_ROUTES = [
  'funds', 'alerts', 'sip', 'notifications', 'news', 'calendar', 'tools', 'settings',
  'security', 'kyc', 'options/[symbol]', 'strategy', 'ipo/index', 'ipo/[id]', 'mf/index', 'mf/[id]',
  'gtt', 'screener', 'reports', 'help', 'refer',
];

export default function RootLayout() {
  const [intro, setIntro] = useState(true);
  const status = useAuth((s) => s.status);
  const signedIn = status === 'ready' || status === 'locked';
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <MarketEngine />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
          {/* Every app screen sits behind the session guard; signed-out users only reach (auth). */}
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="asset/[symbol]" options={{ animation: 'fade_from_bottom' }} />
            <Stack.Screen name="trade/[symbol]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            {APP_ROUTES.map((r) => (
              <Stack.Screen key={r} name={r} />
            ))}
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
          </Stack.Protected>
        </Stack>
        <AuthGate />
        <ToastHost />
        {(intro || status === 'loading') && <Intro onDone={() => setIntro(false)} />}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  intro: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  retry: { paddingHorizontal: 28, height: 48, borderRadius: 16, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});

