import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInDown, FadeOutLeft, LinearTransition } from 'react-native-reanimated';

import { AssetLogo, Card, Chip, Empty, Field, GradientButton, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { ASSETS } from '@/data/assets';
import { useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, R, S, fmt } from '@/theme';

export default function Alerts() {
  const alerts = useApp((s) => s.alerts);
  const addAlert = useApp((s) => s.addAlert);
  const removeAlert = useApp((s) => s.removeAlert);
  const toggleAlert = useApp((s) => s.toggleAlert);
  const prices = usePrices((s) => s.prices);
  const [sym, setSym] = useState('BTC');
  const [cond, setCond] = useState<'above' | 'below'>('above');
  const [px, setPx] = useState('');
  const cur = prices[sym];

  const create = () => {
    const v = parseFloat(px);
    if (!(v > 0)) return toast({ kind: 'error', title: 'Enter a valid price' });
    if ((cond === 'above' && v <= cur) || (cond === 'below' && v >= cur)) return toast({ kind: 'error', title: `Target must be ${cond} ${fmt.price(cur)}` });
    addAlert(sym, cond, v);
    setPx('');
    toast({ kind: 'success', title: 'Alert created', body: `${sym} ${cond} ${fmt.price(v)}` });
  };

  return (
    <Screen>
      <Header back title="Price alerts" subtitle={`${alerts.filter((a) => a.active).length} active`} />
      <Card>
        <Txt v="title" style={{ marginBottom: S.sm }}>
          New alert
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {ASSETS.map((a) => (
            <Chip key={a.symbol} label={a.symbol} active={sym === a.symbol} onPress={() => setSym(a.symbol)} />
          ))}
        </ScrollView>
        <Txt v="small" style={{ marginVertical: S.md }}>
          {sym} is trading at <Txt v="small" color={C.text}>{fmt.price(cur)}</Txt>
        </Txt>
        <Segmented options={['above', 'below'] as const} value={cond} onChange={setCond} labels={{ above: 'Price rises above', below: 'Price falls below' }} small />
        <View style={{ height: S.md }} />
        <Field value={px} onChangeText={setPx} keyboardType="decimal-pad" placeholder={fmt.price(cur * (cond === 'above' ? 1.02 : 0.98))} suffix="USD" />
        <Row style={{ marginTop: S.sm }}>
          {[1, 2, 5, 10].map((p) => (
            <Chip key={p} label={`${cond === 'above' ? '+' : '-'}${p}%`} onPress={() => setPx((cur * (1 + ((cond === 'above' ? 1 : -1) * p) / 100)).toFixed(cur < 10 ? 4 : 2))} />
          ))}
        </Row>
        <GradientButton title="Create alert" icon="notifications" style={{ marginTop: S.lg }} onPress={create} />
      </Card>

      {alerts.length === 0 ? (
        <Empty icon="notifications-outline" title="No alerts yet" body="Alerts fire instantly with a notification and haptic buzz when the price crosses your level." />
      ) : (
        alerts.map((a, i) => {
          const dist = ((a.price - prices[a.symbol]) / prices[a.symbol]) * 100;
          return (
            <Animated.View key={a.id} entering={FadeInDown.delay(i * 40)} exiting={FadeOutLeft} layout={LinearTransition} style={styles.row}>
              <AssetLogo symbol={a.symbol} size={38} />
              <View style={{ flex: 1 }}>
                <Txt v="title">
                  {a.symbol} {a.cond} {fmt.price(a.price)}
                </Txt>
                <Txt v="small" color={a.triggeredAt ? C.gold : C.text2}>
                  {a.triggeredAt ? `Triggered ${fmt.time(a.triggeredAt)}` : `${Math.abs(dist).toFixed(2)}% away`}
                </Txt>
              </View>
              <Switch value={a.active} onValueChange={() => toggleAlert(a.id)} trackColor={{ true: C.accent, false: C.card2 }} />
              <Press3D onPress={() => removeAlert(a.id)} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={C.down} />
              </Press3D>
            </Animated.View>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
});
