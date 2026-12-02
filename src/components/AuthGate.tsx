import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as ScreenCapture from 'expo-screen-capture';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PinPad } from '@/components/auth';
import { Coin3D } from '@/components/ui/fx';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { vault } from '@/lib/secure';
import { API_KEY_VAULT, useApp } from '@/store/app';
import { setOtpListener, useAuth } from '@/store/auth';
import { toast } from '@/store/toast';
import { C, S } from '@/theme';

/**
 * Session security that runs for the whole app:
 * - loads the encrypted account record
 * - auto-locks after the chosen time in background
 * - blurs the UI in the app switcher and blocks screenshots when enabled
 * - shows the MPIN / biometric lock screen over everything while locked
 */
export function AuthGate() {
  const status = useAuth((s) => s.status);
  const autoLock = useAuth((s) => s.prefs.autoLock);
  const block = useAuth((s) => s.prefs.blockScreenshots);
  const user = useAuth((s) => s.user);
  const [hidden, setHidden] = useState(false);
  const bgAt = useRef(0);

  useEffect(() => {
    setOtpListener((code, to) => toast({ kind: 'info', title: `OTP sent to ${to}`, body: `Demo code: ${code} · valid for 2 minutes`, ms: 9000 }));
    useAuth.getState().init();
    vault.get(API_KEY_VAULT).then((k) => {
      if (k) useApp.getState().updateSettings({ apiKey: k });
    });
    return () => setOtpListener(null);
  }, []);

  // keep display name in sync with the signed-in user
  useEffect(() => {
    if (user?.name) useApp.getState().updateSettings({ name: user.name.split(' ')[0] });
  }, [user?.name]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        setHidden(false);
        const away = bgAt.current ? (Date.now() - bgAt.current) / 1000 : 0;
        bgAt.current = 0;
        if (away >= autoLock) useAuth.getState().lock();
      } else {
        if (!bgAt.current) bgAt.current = Date.now();
        setHidden(true); // privacy cover for the app switcher snapshot
      }
    });
    return () => sub.remove();
  }, [autoLock]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (block) {
      ScreenCapture.preventScreenCaptureAsync('tradex').catch(() => {});
      if (Platform.OS === 'ios') ScreenCapture.enableAppSwitcherProtectionAsync(0.9).catch(() => {});
    } else {
      ScreenCapture.allowScreenCaptureAsync('tradex').catch(() => {});
      if (Platform.OS === 'ios') ScreenCapture.disableAppSwitcherProtectionAsync().catch(() => {});
    }
  }, [block]);

  return (
    <>
      {status === 'locked' ? <LockScreen /> : null}
      {hidden && status !== 'signedOut' && Platform.OS !== 'web' ? (
        <BlurView intensity={60} tint="dark" style={[StyleSheet.absoluteFill, { zIndex: 2000, alignItems: 'center', justifyContent: 'center' }]}>
          <Ionicons name="shield-checkmark" size={48} color={C.accent} />
        </BlurView>
      ) : null}
    </>
  );
}

function LockScreen() {
  const ins = useSafeAreaInsets();
  const user = useAuth((s) => s.user);
  const bio = useAuth((s) => s.prefs.biometric && s.biometricAvailable);
  const unlock = useAuth((s) => s.unlockWithMpin);
  const unlockBio = useAuth((s) => s.unlockWithBiometric);
  const logout = useAuth((s) => s.logout);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (bio) unlockBio();
  }, [bio, unlockBio]);

  const [hour] = useState(() => new Date().getHours());
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(250)} style={[StyleSheet.absoluteFill, { zIndex: 1500, backgroundColor: C.bg }]}>
      <LinearGradient colors={['#24135E', '#0B0A1F', C.bg]} style={StyleSheet.absoluteFill} />
      <View style={{ flex: 1, paddingTop: ins.top + S.xl, paddingBottom: ins.bottom + S.lg, alignItems: 'center', gap: S.lg }}>
        <Coin3D size={64} speed={2600} />
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Txt v="label">{greet},</Txt>
          <Txt v="h2">{user?.name ?? 'Trader'}</Txt>
          <Txt v="small">Enter your MPIN to unlock</Txt>
        </View>
        <PinPad
          error={err}
          busy={busy}
          onComplete={async (pin) => {
            setBusy(true);
            const r = await unlock(pin);
            setBusy(false);
            setErr(r.ok ? '' : (r.msg ?? 'Wrong MPIN'));
          }}
          extra={
            bio ? (
              <Press3D onPress={unlockBio} accessibilityLabel="Unlock with biometrics">
                <Ionicons name={Platform.OS === 'ios' ? 'scan' : 'finger-print'} size={30} color={C.accent2} />
              </Press3D>
            ) : null
          }
        />
        <Press3D onPress={logout} style={{ marginTop: 'auto' }}>
          <Txt v="label" color={C.accent2}>
            Forgot MPIN? Log in with password
          </Txt>
        </Press3D>
      </View>
    </Animated.View>
  );
}
