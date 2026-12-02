import { router } from 'expo-router';
import { useState } from 'react';

import { AuthField, AuthShell, PwMeter } from '@/components/auth';
import { GradientButton } from '@/components/ui/kit';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { checkPassword, isPan } from '@/lib/validate';
import { useAuth } from '@/store/auth';
import { C, S } from '@/theme';

export default function Forgot() {
  const startReset = useAuth((s) => s.startReset);
  const [id, setId] = useState('');
  const [pan, setPan] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const check = checkPassword(pw, [id.split('@')[0]]);

  const submit = async () => {
    if (!id.trim()) return setErr('Enter your email, mobile or client ID');
    if (!isPan(pan)) return setErr('Enter the PAN linked to your account');
    if (!check.valid) return setErr('Choose a stronger password');
    setBusy(true);
    const r = await startReset(id, pan, pw);
    setBusy(false);
    if (!r.ok) {
      haptic.error();
      return setErr(r.msg ?? 'Could not verify');
    }
    router.push('/otp');
  };

  return (
    <AuthShell title="Reset password" subtitle="Verify with your PAN and an OTP" back={() => router.back()}>
      <AuthField icon="person" label="Email, mobile or client ID" value={id} onChangeText={setId} autoCapitalize="none" keyboardType="email-address" />
      <AuthField icon="card" label="PAN" value={pan} onChangeText={(v) => setPan(v.toUpperCase())} autoCapitalize="characters" maxLength={10} placeholder="ABCDE1234F" />
      <AuthField icon="lock-closed" label="New password" value={pw} onChangeText={setPw} secure autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
      {pw ? <PwMeter check={check} /> : null}
      {err ? (
        <Txt v="small" color={C.down}>
          {err}
        </Txt>
      ) : null}
      <GradientButton title={busy ? 'Checking…' : 'Send OTP'} icon="key" onPress={submit} disabled={busy} style={{ marginTop: S.sm }} />
    </AuthShell>
  );
}
