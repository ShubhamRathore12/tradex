import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { AssetLogo, Card, Chip, Empty, Field, GradientButton, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Sheet } from '@/components/ui/Sheet';
import { Txt } from '@/components/ui/Txt';
import { ASSETS } from '@/data/assets';
import { haptic } from '@/lib/haptics';
import { useApp, type Gtt, type Side } from '@/store/app';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, G, R, S, fmt } from '@/theme';

const STATUS_COLOR: Record<Gtt['status'], string> = { active: C.accent2, triggered: C.up, cancelled: C.text3, failed: C.down };

export default function GttScreen() {
  const gtts = useApp((s) => s.gtts);
  const holdings = useApp((s) => s.holdings);
  const add = useApp((s) => s.addGtt);
  const cancel = useApp((s) => s.cancelGtt);
  const prices = usePrices((s) => s.prices);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Gtt['kind']>('single');
  const [symbol, setSymbol] = useState('AAPL');
  const [side, setSide] = useState<Side>('buy');
  const [qty, setQty] = useState('1');
  const [trigger, setTrigger] = useState('');
  const [target, setTarget] = useState('');
  const [stop, setStop] = useState('');
  const [tab, setTab] = useState<'active' | 'history'>('active');

  const p = prices[symbol];
  const held = holdings[symbol]?.qty ?? 0;
  const list = gtts.filter((g) => (tab === 'active' ? g.status === 'active' : g.status !== 'active'));
  const tradable = ASSETS.filter((a) => a.cls !== 'index');

  const preset = (pct: number, set: (v: string) => void) => set(fmt.price(p * (1 + pct / 100)).replace(/,/g, ''));

  const create = () => {
    const t = Number(trigger);
    const r = add({
      symbol,
      kind,
      side: kind === 'oco' ? 'sell' : side,
      qty: Number(qty),
      trigger: kind === 'single' ? t : 0,
      dir: t >= p ? 'above' : 'below',
      target: kind === 'oco' ? Number(target) : undefined,
      stop: kind === 'oco' ? Number(stop) : undefined,
    });
    if (!r.ok) return (haptic.error(), toast({ kind: 'error', title: 'Cannot create GTT', body: r.msg }));
    haptic.success();
    toast({ kind: 'success', title: 'GTT created', body: r.msg });
    setOpen(false);
    setTab('active');
  };

  return (
    <Screen>
      <Header back title="GTT orders" subtitle="Good-till-triggered · valid for 1 year" />
      <Card glow>
        <Row style={{ alignItems: 'flex-start' }}>
          <Ionicons name="alarm" size={22} color={C.accent2} />
          <Txt v="small" style={{ flex: 1 }}>
            Set a trigger once and forget it. When the price crosses your level, a market order is placed automatically, even weeks later. OCO places a target and a stop-loss together; when one fills the other is cancelled.
          </Txt>
        </Row>
      </Card>
      <Segmented options={['active', 'history'] as const} value={tab} onChange={setTab} labels={{ active: `Active (${gtts.filter((g) => g.status === 'active').length})`, history: 'History' }} />

      {list.length === 0 ? <Empty icon="alarm-outline" title={tab === 'active' ? 'No active GTTs' : 'No history yet'} body="Create a GTT to buy the dip or protect a holding." action="Create GTT" onAction={() => setOpen(true)} /> : null}
      {list.map((g, i) => {
        const lp = prices[g.symbol];
        return (
          <Animated.View key={g.id} entering={FadeInDown.delay(i * 40)} layout={LinearTransition} style={styles.row}>
            <AssetLogo symbol={g.symbol} size={38} />
            <View style={{ flex: 1, gap: 2 }}>
              <Row gap={6}>
                <Txt v="title">{g.symbol}</Txt>
                <View style={[styles.tag, { backgroundColor: g.side === 'buy' ? C.upDim : C.downDim }]}>
                  <Txt v="tiny" color={g.side === 'buy' ? C.up : C.down}>
                    {g.kind === 'oco' ? 'OCO SELL' : g.side.toUpperCase()}
                  </Txt>
                </View>
              </Row>
              <Txt v="small">
                {g.kind === 'oco' ? `Target ${fmt.price(g.target ?? 0)} · SL ${fmt.price(g.stop ?? 0)}` : `Trigger ${g.dir} ${fmt.price(g.trigger)}`} · Qty {fmt.qty(g.qty)}
              </Txt>
              <Txt v="tiny" color={STATUS_COLOR[g.status]}>
                {g.status.toUpperCase()}
                {g.triggeredAt ? ` · ${fmt.time(g.triggeredAt)}` : ''}
                {g.note ? ` · ${g.note}` : ''} · LTP {fmt.price(lp)}
              </Txt>
            </View>
            {g.status === 'active' ? (
              <Press3D onPress={() => (cancel(g.id), toast({ kind: 'info', title: 'GTT cancelled' }))} style={styles.x} accessibilityLabel="Cancel GTT">
                <Ionicons name="close" size={16} color={C.down} />
              </Press3D>
            ) : null}
          </Animated.View>
        );
      })}
      {list.length ? <GradientButton title="Create GTT" icon="add" onPress={() => setOpen(true)} /> : null}

      <Sheet open={open} onClose={() => setOpen(false)} title="New GTT" subtitle={`${symbol} LTP ${fmt.price(p)} · you hold ${fmt.qty(held)}`}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
          {tradable.map((a) => (
            <Chip key={a.symbol} label={a.symbol} active={a.symbol === symbol} onPress={() => (setSymbol(a.symbol), setTrigger(''), setTarget(''), setStop(''))} />
          ))}
        </ScrollView>
        <Segmented options={['single', 'oco'] as const} value={kind} onChange={setKind} labels={{ single: 'Single trigger', oco: 'OCO (target + SL)' }} small />
        {kind === 'single' ? (
          <>
            <Segmented options={['buy', 'sell'] as const} value={side} onChange={setSide} labels={{ buy: 'Buy', sell: 'Sell' }} tint={side === 'buy' ? C.up : C.down} small />
            <Field label="Trigger price" value={trigger} onChangeText={setTrigger} keyboardType="decimal-pad" placeholder={fmt.price(p)} />
            <Row>
              {[-10, -5, 5, 10].map((x) => (
                <Chip key={x} label={`${x > 0 ? '+' : ''}${x}%`} onPress={() => preset(x, setTrigger)} />
              ))}
            </Row>
          </>
        ) : (
          <>
            <Field label="Target (sell above)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder={fmt.price(p * 1.1)} />
            <Field label="Stop-loss (sell below)" value={stop} onChangeText={setStop} keyboardType="decimal-pad" placeholder={fmt.price(p * 0.95)} />
            <Row>
              <Chip label="Target +10%" onPress={() => preset(10, setTarget)} />
              <Chip label="SL -5%" onPress={() => preset(-5, setStop)} />
            </Row>
          </>
        )}
        <Field label="Quantity" value={qty} onChangeText={setQty} keyboardType="decimal-pad" />
        {kind === 'oco' && held > 0 ? <Chip label={`Use full holding (${fmt.qty(held)})`} onPress={() => setQty(String(held))} /> : null}
        <GradientButton title="Create GTT" icon="alarm" colors={G.accent} onPress={create} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  x: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.downDim, alignItems: 'center', justifyContent: 'center' },
});
