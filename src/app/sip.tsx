import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInDown, FadeOutLeft, LinearTransition } from 'react-native-reanimated';

import { AssetLogo, Card, Chip, Empty, Field, GradientButton, Header, Row, Screen, Stat } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { ASSETS } from '@/data/assets';
import { useApp, type Sip } from '@/store/app';
import { toast } from '@/store/toast';
import { C, R, S, fmt } from '@/theme';

const EVERY: Sip['every'][] = ['minute', 'daily', 'weekly', 'monthly'];

export default function SipScreen() {
  const sips = useApp((s) => s.sips);
  const addSip = useApp((s) => s.addSip);
  const toggleSip = useApp((s) => s.toggleSip);
  const removeSip = useApp((s) => s.removeSip);
  const [sym, setSym] = useState('BTC');
  const [amt, setAmt] = useState('100');
  const [every, setEvery] = useState<Sip['every']>('weekly');

  // Projection: monthly-equivalent contribution compounded at 12%/yr for 5 years.
  const perMonth = (parseFloat(amt) || 0) * { minute: 43200, daily: 30, weekly: 4.33, monthly: 1 }[every];
  const r = 0.12 / 12;
  const fv = perMonth * ((Math.pow(1 + r, 60) - 1) / r);
  const invested = perMonth * 60;

  return (
    <Screen>
      <Header back title="SIP / Recurring buys" subtitle="Dollar-cost average automatically" />
      <Card>
        <Txt v="title" style={{ marginBottom: S.sm }}>
          Asset
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {ASSETS.filter((a) => a.cls !== 'index' && a.cls !== 'forex').map((a) => (
            <Chip key={a.symbol} label={a.symbol} active={sym === a.symbol} onPress={() => setSym(a.symbol)} />
          ))}
        </ScrollView>
        <View style={{ height: S.md }} />
        <Field label="Amount per run" value={amt} onChangeText={setAmt} keyboardType="decimal-pad" suffix="USD" />
        <View style={{ height: S.md }} />
        <Segmented options={EVERY} value={every} onChange={setEvery} labels={{ minute: '1 min (demo)', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }} small />
        <Row style={{ marginTop: S.lg }}>
          <Stat label="5Y invested" value={fmt.usd(invested, 0)} />
          <Stat label="Projected @12%" value={fmt.usd(fv, 0)} color={C.up} />
        </Row>
        <GradientButton
          title="Start SIP"
          icon="repeat"
          style={{ marginTop: S.lg }}
          onPress={() => {
            const v = parseFloat(amt);
            if (!(v >= 1)) return toast({ kind: 'error', title: 'Minimum $1 per run' });
            addSip(sym, v, every);
            toast({ kind: 'success', title: 'SIP started', body: `${fmt.usd(v)} into ${sym} ${every}. First run in 5s.` });
          }}
        />
      </Card>

      {sips.length === 0 ? (
        <Empty icon="repeat" title="No recurring buys" body="Pick '1 min (demo)' to watch SIP executions happen live." />
      ) : (
        sips.map((x, i) => (
          <Animated.View key={x.id} entering={FadeInDown.delay(i * 40)} exiting={FadeOutLeft} layout={LinearTransition} style={styles.row}>
            <AssetLogo symbol={x.symbol} size={38} />
            <View style={{ flex: 1 }}>
              <Txt v="title">
                {fmt.usd(x.amount)} · {x.symbol}
              </Txt>
              <Txt v="small">
                {x.every} · {x.runs} runs · next {x.active ? fmt.time(x.nextRun) : 'paused'}
              </Txt>
            </View>
            <Switch value={x.active} onValueChange={() => toggleSip(x.id)} trackColor={{ true: C.accent, false: C.card2 }} />
            <Press3D onPress={() => removeSip(x.id)} hitSlop={8}>
              <Ionicons name="trash-outline" size={18} color={C.down} />
            </Press3D>
          </Animated.View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
});
