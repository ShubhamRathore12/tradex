import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AuthField, AuthShell, PwMeter } from '@/components/auth';
import { GradientButton } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { checkPassword, isEmail, isPan, isPhone } from '@/lib/validate';
import { useAuth } from '@/store/auth';
import { C, S } from '@/theme';

export default function Register() {
  const startRegister = useAuth((s) => s.startRegister);
  const hasAccount = useAuth((s) => s.hasAccount);
  const [f, setF] = useState({ name: '', email: '', phone: '', pan: '', password: '', confirm: '' });
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const pw = checkPassword(f.password, [f.name, f.email.split('@')[0]]);
  const errors = {
    name: f.name.trim().length < 3 ? 'Enter your full name as per PAN' : '',
    email: !isEmail(f.email) ? 'Enter a valid email' : '',
    phone: !isPhone(f.phone) ? 'Enter a valid 10-digit Indian mobile number' : '',
    pan: !isPan(f.pan) ? 'PAN format: ABCDE1234F' : '',
    password: !pw.valid ? 'Password does not meet all rules' : '',
    confirm: f.confirm !== f.password || !f.confirm ? 'Passwords do not match' : '',
  };
  const show = (k: keyof typeof errors) => (touched ? errors[k] : '');

  const submit = async () => {
    setTouched(true);
    if (Object.values(errors).some(Boolean)) return haptic.error();
    if (!agree) {
      haptic.error();
      return setErr('Please accept the terms and risk disclosure');
    }
    setBusy(true);
    const r = await startRegister({ name: f.name, email: f.email, phone: f.phone, pan: f.pan, password: f.password });
    setBusy(false);
    if (!r.ok) return setErr(r.msg ?? 'Could not register');
    router.push('/otp');
  };

  return (
    <AuthShell title="Open your account" subtitle="Takes 2 minutes · Free forever on paper" back={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))} coin={false}>
      <Animated.View entering={FadeInDown.delay(60).springify()} style={{ gap: S.md }}>
        <AuthField icon="person" label="Full name (as per PAN)" value={f.name} onChangeText={set('name')} autoCapitalize="words" autoComplete="name" textContentType="name" error={show('name')} />
        <AuthField icon="mail" label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" error={show('email')} />
        <AuthField icon="call" label="Mobile number" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" placeholder="98XXXXXXXX" maxLength={14} error={show('phone')} />
        <AuthField icon="card" label="PAN" value={f.pan} onChangeText={(v) => set('pan')(v.toUpperCase())} autoCapitalize="characters" maxLength={10} placeholder="ABCDE1234F" error={show('pan')} />
        <AuthField icon="lock-closed" label="Password" value={f.password} onChangeText={set('password')} secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" error={show('password')} />
        {f.password ? <PwMeter check={pw} /> : null}
        <AuthField icon="lock-closed" label="Confirm password" value={f.confirm} onChangeText={set('confirm')} secure autoCapitalize="none" error={show('confirm')} />

        <Press3D onPress={() => (setAgree((a) => !a), setErr(''))} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }} feedback="light">
          <Ionicons name={agree ? 'checkbox' : 'square-outline'} size={22} color={agree ? C.accent : C.text3} />
          <Txt v="small" style={{ flex: 1 }}>
            I agree to the Terms, Privacy Policy and Risk Disclosure. I understand that trading involves risk and that 9 out of 10 individual F&O traders incur losses.
          </Txt>
        </Press3D>
        {hasAccount ? (
          <View style={{ flexDirection: 'row', gap: 8, padding: S.md, borderRadius: 12, backgroundColor: C.downDim }}>
            <Ionicons name="warning" size={16} color={C.down} />
            <Txt v="small" color={C.text} style={{ flex: 1 }}>
              This device already holds a TradeX account. Registering a new one replaces it on this device.
            </Txt>
          </View>
        ) : null}
        {err ? (
          <Txt v="small" color={C.down}>
            {err}
          </Txt>
        ) : null}
        <GradientButton title={busy ? 'Sending OTP…' : 'Verify mobile & continue'} icon="shield-checkmark" onPress={submit} disabled={busy} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <Txt v="label">Already registered?</Txt>
          <Press3D onPress={() => router.replace('/login')}>
            <Txt v="label" color={C.accent2}>
              Log in
            </Txt>
          </Press3D>
        </View>
      </Animated.View>
    </AuthShell>
  );
}
