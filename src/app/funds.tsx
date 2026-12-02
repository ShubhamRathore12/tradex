import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Card, Chip, Field, GradientButton, Header, Row, Screen } from '@/components/ui/kit';
import { Segmented } from '@/components/ui/Segmented';
import { TiltCard } from '@/components/ui/TiltCard';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { useApp } from '@/store/app';
import { toast } from '@/store/toast';
import { C, G, S, fmt } from '@/theme';

export default function Funds() {
  const cash = useApp((s) => s.cash);
  const deposit = useApp((s) => s.deposit);
  const withdraw = useApp((s) => s.withdraw);
  const allTxns = useApp((s) => s.txns);
  const txns = allTxns.filter((t) => t.kind === 'deposit' || t.kind === 'withdraw');
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [amt, setAmt] = useState('');

  const go = () => {
    const v = parseFloat(amt);
    if (!(v > 0)) return toast({ kind: 'error', title: 'Enter a valid amount' });
    if (mode === 'deposit') {
      if (v > 1_000_000) return toast({ kind: 'error', title: 'Max $1,000,000 per deposit' });
      deposit(v);
    } else if (!withdraw(v)) {
      haptic.error();
      return toast({ kind: 'error', title: 'Insufficient cash', body: `Available ${fmt.usd(cash)}` });
    }
    haptic.success();
    toast({ kind: 'success', title: mode === 'deposit' ? 'Funds added' : 'Withdrawal complete', body: fmt.usd(v) });
    setAmt('');
  };

  return (
    <Screen>
      <Header back title="Funds" subtitle="Virtual cash for paper trading" />
      <TiltCard colors={['#0F5132', '#0B2E22', '#05060A']} height={150}>
        <View style={{ flex: 1, padding: S.xl, justifyContent: 'center', gap: 6 }}>
          <Txt v="label" color="rgba(255,255,255,0.75)">
            Available cash
          </Txt>
          <AnimatedNumber value={cash} format={(n) => fmt.usd(n, 2)} v="numXl" />
        </View>
      </TiltCard>
      <Card>
        <Segmented options={['deposit', 'withdraw'] as const} value={mode} onChange={setMode} labels={{ deposit: 'Deposit', withdraw: 'Withdraw' }} tint={mode === 'deposit' ? C.up : C.down} />
        <View style={{ height: S.lg }} />
        <Field value={amt} onChangeText={setAmt} keyboardType="decimal-pad" placeholder="0.00" suffix="USD" style={{ fontSize: 24 }} />
        <Row style={{ marginTop: S.md, flexWrap: 'wrap' }}>
          {[1000, 5000, 10000, 50000].map((v) => (
            <Chip key={v} label={`$${fmt.compact(v)}`} onPress={() => setAmt(String(v))} />
          ))}
        </Row>
        <GradientButton title={mode === 'deposit' ? 'Add funds' : 'Withdraw'} icon={mode === 'deposit' ? 'add-circle' : 'arrow-up-circle'} colors={mode === 'deposit' ? G.up : G.down} style={{ marginTop: S.lg }} onPress={go} />
      </Card>
      <Txt v="h3">Recent transfers</Txt>
      {txns.slice(0, 20).map((t, i) => (
        <Animated.View key={t.id} entering={FadeInDown.delay(i * 40)}>
          <Row style={{ justifyContent: 'space-between', paddingVertical: S.sm, borderBottomWidth: 1, borderBottomColor: C.border }}>
            <View>
              <Txt v="title">{t.kind === 'deposit' ? 'Deposit' : 'Withdrawal'}</Txt>
              <Txt v="small">{fmt.time(t.t)}</Txt>
            </View>
            <Txt v="num" color={t.amount >= 0 ? C.up : C.down}>
              {fmt.signedUsd(t.amount)}
            </Txt>
          </Row>
        </Animated.View>
      ))}
    </Screen>
  );
}
