import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Platform, Switch, View } from 'react-native';

import { Card, Field, GradientButton, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { MODEL } from '@/lib/ai';
import { vault } from '@/lib/secure';
import { API_KEY_VAULT, useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, G, S } from '@/theme';

function Toggle({ label, sub, value, onChange }: { label: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: S.sm }}>
      <View style={{ flex: 1, paddingRight: S.md }}>
        <Txt v="title">{label}</Txt>
        <Txt v="small">{sub}</Txt>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.accent, false: C.card2 }} />
    </Row>
  );
}

export default function Settings() {
  const settings = useApp((s) => s.settings);
  const update = useApp((s) => s.updateSettings);
  const reset = useApp((s) => s.resetAccount);
  const paused = usePrices((s) => s.paused);
  const setPaused = usePrices((s) => s.setPaused);
  const [key, setKey] = useState(settings.apiKey);
  const [name, setName] = useState(settings.name);
  const [show, setShow] = useState(false);

  const doReset = () => {
    const run = () => {
      reset();
      toast({ kind: 'success', title: 'Account reset', body: 'Fresh $100,000 paper account' });
    };
    if (Platform.OS === 'web') return run();
    Alert.alert('Reset account?', 'This clears positions, orders, alerts and history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: run },
    ]);
  };

  return (
    <Screen>
      <Header back title="Settings" />

      <Card>
        <Row style={{ marginBottom: S.md }}>
          <Ionicons name="sparkles" size={18} color={C.accent} />
          <Txt v="h3">AI assistant</Txt>
        </Row>
        <Field
          label="Claude API key"
          value={key}
          onChangeText={setKey}
          placeholder="sk-ant-..."
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          suffix={undefined}
        />
        <Press3D onPress={() => setShow((s) => !s)} style={{ alignSelf: 'flex-end', marginTop: 6 }}>
          <Txt v="small" color={C.accent2}>
            {show ? 'Hide' : 'Show'} key
          </Txt>
        </Press3D>
        <Txt v="small" style={{ marginTop: S.sm }}>
          Model: {MODEL}. {"The key is kept in the device's encrypted keychain/keystore, never in plain storage."} Without a key, TradeX AI uses its built-in offline analyst. For a production app, proxy AI calls through your own server instead of shipping a key.
        </Txt>
        <View style={{ marginTop: S.md, gap: 6 }}>
          <Txt v="label">Response depth</Txt>
          <Segmented options={['low', 'medium', 'high'] as const} value={settings.aiEffort} onChange={(v) => update({ aiEffort: v })} labels={{ low: 'Fast', medium: 'Balanced', high: 'Deep' }} small />
        </View>
        <GradientButton
          title="Save AI settings"
          icon="save"
          style={{ marginTop: S.lg }}
          onPress={() => {
            update({ apiKey: key.trim() });
            if (key.trim()) vault.set(API_KEY_VAULT, key.trim());
            else vault.del(API_KEY_VAULT);
            toast({ kind: 'success', title: key.trim() ? 'Claude connected' : 'Using offline analyst' });
          }}
        />
      </Card>

      <Card>
        <Txt v="h3" style={{ marginBottom: S.sm }}>
          Preferences
        </Txt>
        <Field label="Display name" value={name} onChangeText={setName} onEndEditing={() => update({ name: name.trim() || 'Trader' })} />
        <View style={{ height: S.sm }} />
        <Toggle label="Haptic feedback" sub="Vibrations on taps, fills and alerts" value={settings.haptics} onChange={(v) => update({ haptics: v })} />
        <Toggle label="Hide balances" sub="Mask amounts on the home screen" value={settings.hideBalances} onChange={(v) => update({ hideBalances: v })} />
        <Toggle label="Swipe to confirm orders" sub="Prevents accidental trades" value={settings.confirmOrders} onChange={(v) => update({ confirmOrders: v })} />
        <Toggle label="Pause live market" sub="Freeze the price simulation" value={paused} onChange={setPaused} />
      </Card>

      <Card style={{ borderColor: C.down + '55' }}>
        <Txt v="h3">Danger zone</Txt>
        <Txt v="small" style={{ marginVertical: S.sm }}>
          Start over with a fresh $100,000 paper account.
        </Txt>
        <GradientButton title="Reset paper account" icon="refresh" colors={G.down} onPress={doReset} />
      </Card>
    </Screen>
  );
}

