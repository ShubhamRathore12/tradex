import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AuthField, AuthShell } from '@/components/auth';
import { GradientButton } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { DEMO, useAuth } from '@/store/auth';
import { C, R, S } from '@/theme';

export default function Login() {
  const login = useAuth((s) => s.login);
  const user = useAuth((s) => s.user);
  const [id, setId] = useState(user?.email ?? '');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!id.trim() || !pw) return setErr('Enter your email / mobile / client ID and password');
    setBusy(true);
    setErr('');
    const r = await login(id, pw);
    setBusy(false);
    if (!r.ok) {
      haptic.error();
      setErr(r.msg ?? 'Login failed');
      return;
    }
    setPw('');
    if (r.otp) router.push('/otp');
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to your TradeX account" back={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}>
      <Animated.View entering={FadeInDown.delay(80).springify()} style={{ gap: S.lg }}>
        <AuthField icon="person" label="Email, mobile or client ID" value={id} onChangeText={setId} autoCapitalize="none" keyboardType="email-address" autoComplete="username" textContentType="username" placeholder="you@example.com" />
        <AuthField icon="lock-closed" label="Password" value={pw} onChangeText={setPw} secure autoCapitalize="none" autoComplete="password" textContentType="password" placeholder="••••••••" onSubmitEditing={submit} returnKeyType="go" error={err} />
        <Press3D onPress={() => router.push('/forgot')} style={{ alignSelf: 'flex-end' }}>
          <Txt v="label" color={C.accent2}>
            Forgot password?
          </Txt>
        </Press3D>
        <GradientButton title={busy ? 'Verifying…' : 'Log in'} icon="log-in" onPress={submit} disabled={busy} />
      </Animated.View>
      <View style={{ padding: S.md, borderRadius: R.md, backgroundColor: C.accentDim, gap: 6 }}>
        <Txt v="title">Demo account</Txt>
        <Txt v="small" color={C.text}>
          Email {DEMO.email} · Password {DEMO.password} · MPIN {DEMO.mpin}
        </Txt>
        <Press3D
          onPress={() => {
            setId(DEMO.email);
            setPw(DEMO.password);
            setErr('');
          }}>
          <Txt v="label" color={C.accent2}>
            Fill demo login
          </Txt>
        </Press3D>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 'auto' }}>
        <Txt v="label">New to TradeX?</Txt>
        <Press3D onPress={() => router.replace('/register')}>
          <Txt v="label" color={C.accent2}>
            Create an account
          </Txt>
        </Press3D>
      </View>
      <Txt v="tiny" style={{ textAlign: 'center' }}>
        5 wrong attempts lock login for 5 minutes. Never share your password, OTP or MPIN with anyone.
      </Txt>
    </AuthShell>
  );
}
