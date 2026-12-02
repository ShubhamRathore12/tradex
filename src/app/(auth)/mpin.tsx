import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { AuthShell, PinPad } from '@/components/auth';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/store/auth';
import { S } from '@/theme';

const WEAK = ['0000', '1111', '1234', '4321', '2222', '9999', '1212', '0123'];

export default function MpinSetup() {
  const setMpin = useAuth((s) => s.setMpin);
  const bio = useAuth((s) => s.biometricAvailable);
  const updatePrefs = useAuth((s) => s.updatePrefs);
  const status = useAuth((s) => s.status);
  const [first, setFirst] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (status !== 'setupMpin') return <Redirect href="/welcome" />;

  const done = async (pin: string) => {
    if (!first) {
      if (WEAK.includes(pin) || /^(\d)\1{3}$/.test(pin)) return setErr('Too easy to guess. Pick another MPIN.');
      setErr('');
      setFirst(pin);
      return;
    }
    if (pin !== first) {
      setFirst('');
      return setErr('MPINs did not match. Start again.');
    }
    setBusy(true);
    const finish = () => setMpin(pin);
    if (bio && Platform.OS !== 'web') {
      Alert.alert('Enable biometric unlock?', 'Use Face ID / fingerprint instead of typing your MPIN.', [
        { text: 'Not now', style: 'cancel', onPress: finish },
        {
          text: 'Enable',
          onPress: async () => {
            await finish();
            await updatePrefs({ biometric: true });
          },
        },
      ]);
    } else await finish();
  };

  return (
    <AuthShell title={first ? 'Confirm MPIN' : 'Set a 4-digit MPIN'} subtitle="You’ll use it to unlock the app and authorise orders" coin={false}>
      <View style={{ marginTop: S.xl }}>
        <PinPad key={first ? 'confirm' : 'new'} onComplete={done} error={err} busy={busy} />
      </View>
      <Txt v="tiny" style={{ textAlign: 'center' }}>
        Avoid birthdays and repeated digits. Your MPIN is stored only as a salted hash.
      </Txt>
    </AuthShell>
  );
}
