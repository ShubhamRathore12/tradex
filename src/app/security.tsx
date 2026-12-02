import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Platform, StyleSheet, Switch, View } from 'react-native';

import { AuthField, PinPad, PwMeter } from '@/components/auth';
import { Card, GradientButton, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Sheet } from '@/components/ui/Sheet';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { checkPassword, maskEmail, maskPhone } from '@/lib/validate';
import { useApp } from '@/store/app';
import { useAuth } from '@/store/auth';
import { toast } from '@/store/toast';
import { C, G, R, S, fmt } from '@/theme';

function Toggle({ icon, label, sub, value, onChange, disabled }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; sub: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Row style={{ paddingVertical: S.sm, opacity: disabled ? 0.5 : 1 }}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={18} color={C.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt v="title">{label}</Txt>
        <Txt v="small">{sub}</Txt>
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: C.accent, false: C.card2 }} />
    </Row>
  );
}

const confirm = (title: string, body: string, cta: string, run: () => void) => {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${body}`) ?? true) run();
    return;
  }
  Alert.alert(title, body, [
    { text: 'Cancel', style: 'cancel' },
    { text: cta, style: 'destructive', onPress: run },
  ]);
};

export default function Security() {
  const user = useAuth((s) => s.user);
  const prefs = useAuth((s) => s.prefs);
  const bioAvail = useAuth((s) => s.biometricAvailable);
  const activity = useAuth((s) => s.activity);
  const updatePrefs = useAuth((s) => s.updatePrefs);
  const checkMpin = useAuth((s) => s.checkMpin);
  const setMpin = useAuth((s) => s.setMpin);
  const changePassword = useAuth((s) => s.changePassword);
  const logout = useAuth((s) => s.logout);
  const deleteAccount = useAuth((s) => s.deleteAccount);
  const resetAccount = useApp((s) => s.resetAccount);
  const [sheet, setSheet] = useState<'mpin' | 'pw' | null>(null);
  const [mpinStep, setMpinStep] = useState<'old' | 'new' | 'confirm'>('old');
  const [newPin, setNewPin] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [pw, setPw] = useState({ cur: '', next: '', confirm: '' });
  const [pwErr, setPwErr] = useState('');
  const [busy, setBusy] = useState(false);
  const check = checkPassword(pw.next, [user?.name ?? '', user?.email.split('@')[0] ?? '']);

  const onPin = async (pin: string) => {
    if (mpinStep === 'old') {
      if (await checkMpin(pin)) {
        setPinErr('');
        setMpinStep('new');
      } else setPinErr('Current MPIN is incorrect');
      return;
    }
    if (mpinStep === 'new') {
      if (/^(\d)\1{3}$/.test(pin) || ['1234', '4321', '0123'].includes(pin)) return setPinErr('Too easy to guess');
      setNewPin(pin);
      setPinErr('');
      return setMpinStep('confirm');
    }
    if (pin !== newPin) {
      setMpinStep('new');
      return setPinErr('MPINs did not match');
    }
    await setMpin(pin);
    haptic.success();
    toast({ kind: 'success', title: 'MPIN changed' });
    setSheet(null);
  };

  const savePw = async () => {
    if (!check.valid) return setPwErr('New password does not meet all rules');
    if (pw.next !== pw.confirm) return setPwErr('Passwords do not match');
    if (pw.next === pw.cur) return setPwErr('New password must be different');
    setBusy(true);
    const r = await changePassword(pw.cur, pw.next);
    setBusy(false);
    if (!r.ok) return (haptic.error(), setPwErr(r.msg ?? 'Failed'));
    haptic.success();
    toast({ kind: 'success', title: 'Password changed' });
    setPw({ cur: '', next: '', confirm: '' });
    setSheet(null);
  };

  if (!user) return null;
  const score = [prefs.twoFA, prefs.biometric, prefs.autoLock <= 60, prefs.blockScreenshots, user.kyc.status === 'verified'].filter(Boolean).length;

  return (
    <Screen>
      <Header back title="Security & privacy" subtitle={`${maskEmail(user.email)} · ${maskPhone(user.phone)}`} />

      <Card glow>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Txt v="tiny">SECURITY SCORE</Txt>
            <Txt v="numLg" color={score >= 4 ? C.up : score >= 3 ? C.gold : C.down}>
              {score}/5
            </Txt>
          </View>
          <Ionicons name="shield-checkmark" size={42} color={score >= 4 ? C.up : C.gold} />
        </Row>
        <Txt v="small" style={{ marginTop: S.sm }}>
          {score >= 4 ? 'Strong protection. Nice.' : 'Turn on more protections below to secure your account.'}
        </Txt>
      </Card>

      <Card>
        <Toggle icon="key" label="2-step login (OTP)" sub="Ask for a one-time code after your password" value={prefs.twoFA} onChange={(v) => updatePrefs({ twoFA: v })} />
        <Toggle
          icon={Platform.OS === 'ios' ? 'scan' : 'finger-print'}
          label="Biometric unlock"
          sub={bioAvail ? 'Face ID / fingerprint instead of MPIN' : Platform.OS === 'web' ? 'Not available on web' : 'No biometrics enrolled on this device'}
          value={prefs.biometric}
          disabled={!bioAvail}
          onChange={(v) => updatePrefs({ biometric: v })}
        />
        <Toggle icon="eye-off" label="Block screenshots & recording" sub="Also blurs the app in the app switcher (iOS/Android)" value={prefs.blockScreenshots} onChange={(v) => updatePrefs({ blockScreenshots: v })} />
        <View style={{ paddingVertical: S.sm, gap: 8 }}>
          <Row>
            <View style={styles.icon}>
              <Ionicons name="timer" size={18} color={C.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="title">Auto-lock</Txt>
              <Txt v="small">Require MPIN after the app is in background</Txt>
            </View>
          </Row>
          <Segmented options={['0', '60', '300'] as const} value={String(prefs.autoLock) as '0' | '60' | '300'} onChange={(v) => updatePrefs({ autoLock: Number(v) as 0 | 60 | 300 })} labels={{ '0': 'Immediately', '60': '1 min', '300': '5 min' }} small />
        </View>
      </Card>

      <Card>
        {(
          [
            ['keypad', 'Change MPIN', () => (setMpinStep('old'), setPinErr(''), setSheet('mpin'))],
            ['lock-closed', 'Change password', () => (setPwErr(''), setSheet('pw'))],
            ['lock-open', 'Lock app now', () => useAuth.getState().lock()],
          ] as const
        ).map(([icon, label, fn]) => (
          <Press3D key={label} onPress={fn} style={styles.item}>
            <View style={styles.icon}>
              <Ionicons name={icon} size={18} color={C.accent} />
            </View>
            <Txt v="title" style={{ flex: 1 }}>
              {label}
            </Txt>
            <Ionicons name="chevron-forward" size={18} color={C.text3} />
          </Press3D>
        ))}
      </Card>

      <Card>
        <Txt v="h3" style={{ marginBottom: S.sm }}>
          Login activity
        </Txt>
        {activity.length === 0 ? <Txt v="small">No activity yet.</Txt> : null}
        {activity.slice(0, 12).map((a) => (
          <Row key={`${a.t}${a.event}`} style={{ paddingVertical: 6 }}>
            <Ionicons name={a.ok ? 'checkmark-circle' : 'warning'} size={16} color={a.ok ? C.up : C.down} />
            <Txt v="small" color={a.ok ? C.text : C.down} style={{ flex: 1 }}>
              {a.event}
            </Txt>
            <Txt v="tiny">{fmt.time(a.t)}</Txt>
          </Row>
        ))}
        <Txt v="tiny" style={{ marginTop: S.sm }}>
          Don’t recognise something? Change your password and MPIN immediately.
        </Txt>
      </Card>

      <GradientButton title="Log out" icon="log-out" colors={G.card} onPress={() => confirm('Log out?', 'You will need your password (and OTP) to log in again.', 'Log out', logout)} />
      <Press3D
        onPress={() =>
          confirm('Delete account?', 'This permanently removes your login, KYC details and paper portfolio from this device.', 'Delete', async () => {
            resetAccount();
            await deleteAccount();
          })
        }
        style={{ alignSelf: 'center' }}>
        <Txt v="label" color={C.down}>
          Delete account from this device
        </Txt>
      </Press3D>

      <Sheet open={sheet === 'mpin'} onClose={() => setSheet(null)} title={mpinStep === 'old' ? 'Enter current MPIN' : mpinStep === 'new' ? 'Enter new MPIN' : 'Confirm new MPIN'}>
        <View style={{ alignItems: 'center', paddingVertical: S.md }}>
          <PinPad key={mpinStep} onComplete={onPin} error={pinErr} />
        </View>
      </Sheet>

      <Sheet open={sheet === 'pw'} onClose={() => setSheet(null)} title="Change password">
        <AuthField icon="lock-closed" label="Current password" value={pw.cur} onChangeText={(v) => setPw((p) => ({ ...p, cur: v }))} secure autoCapitalize="none" />
        <AuthField icon="lock-closed" label="New password" value={pw.next} onChangeText={(v) => setPw((p) => ({ ...p, next: v }))} secure autoCapitalize="none" textContentType="newPassword" />
        {pw.next ? <PwMeter check={check} /> : null}
        <AuthField icon="lock-closed" label="Confirm new password" value={pw.confirm} onChangeText={(v) => setPw((p) => ({ ...p, confirm: v }))} secure autoCapitalize="none" error={pwErr} />
        <GradientButton title={busy ? 'Saving…' : 'Update password'} onPress={savePw} disabled={busy} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.accentDim, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.sm, borderRadius: R.sm },
});
