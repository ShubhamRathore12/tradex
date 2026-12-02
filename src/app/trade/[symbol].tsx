import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, ZoomIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { SuccessBurst, SwipeToConfirm } from '@/components/ui/fx';
import { AssetLogo, ChangePill, Field, GradientButton, Row } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { ASSETS, ASSET_MAP } from '@/data/assets';
import { haptic } from '@/lib/haptics';
import { computePortfolio, FEE_RATE, useApp, type OrderType, type Side } from '@/store/app';
import { useChange, usePrice, usePrices } from '@/store/prices';
import { useProducts } from '@/store/products';
import { toast } from '@/store/toast';
import { C, G, R, S, fmt } from '@/theme';

export default function Trade() {
  const params = useLocalSearchParams<{ symbol: string; side?: Side }>();
  const ins = useSafeAreaInsets();
  const [symbol, setSymbol] = useState(String(params.symbol ?? 'BTC').toUpperCase());
  const a = ASSET_MAP[symbol] ?? ASSETS[0];
  const price = usePrice(a.symbol);
  const chg = useChange(a.symbol);
  const cash = useApp((s) => s.cash);
  const products = useProducts();
  const holdings = useApp((s) => s.holdings);
  const holding = holdings[a.symbol];
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const confirmOrders = useApp((s) => s.settings.confirmOrders);
  const placeOrder = useApp((s) => s.placeOrder);

  const [side, setSide] = useState<Side>(params.side === 'sell' ? 'sell' : 'buy');
  const [type, setType] = useState<OrderType>('market');
  const [mode, setMode] = useState<'qty' | 'usd'>('usd');
  const [amount, setAmount] = useState('');
  const [trigger, setTrigger] = useState('');
  const [protect, setProtect] = useState(false);
  const [sl, setSl] = useState('');
  const [tp, setTp] = useState('');
  const [picker, setPicker] = useState(false);
  const [done, setDone] = useState<{ msg: string; pending: boolean } | null>(null);

  const execPx = type === 'market' ? price : parseFloat(trigger) || price;
  const num = parseFloat(amount) || 0;
  const qty = mode === 'qty' ? num : num / execPx;
  const notional = qty * execPx;
  const fee = notional * FEE_RATE;
  const held = holding?.qty ?? 0;
  const maxQty = side === 'buy' ? cash / (execPx * (1 + FEE_RATE)) : held;
  const over = qty > maxQty + 1e-9;
  const slN = parseFloat(sl);
  const tpN = parseFloat(tp);
  const equity = computePortfolio(holdings, prices, open, cash, products.total).equity;
  const risk = protect && slN > 0 && side === 'buy' ? (execPx - slN) * qty : 0;
  const reward = protect && tpN > 0 && side === 'buy' ? (tpN - execPx) * qty : 0;
  const tint = side === 'buy' ? G.up : G.down;

  const bg = useAnimatedStyle(() => ({ backgroundColor: withTiming(side === 'buy' ? 'rgba(22,224,138,0.07)' : 'rgba(255,77,106,0.07)', { duration: 400 }) }));

  const setPct = (p: number) => {
    haptic.tap();
    const q = maxQty * p * (p === 1 ? 0.9999 : 1);
    setAmount(mode === 'qty' ? fmt.qty(q) : (q * execPx).toFixed(2));
  };

  const submit = () => {
    const r = placeOrder(
      {
        symbol: a.symbol,
        side,
        type,
        qty: Number(qty.toFixed(8)),
        limitPrice: type === 'limit' ? parseFloat(trigger) : undefined,
        stopPrice: type === 'stop' ? parseFloat(trigger) : undefined,
        sl: protect && slN > 0 ? slN : undefined,
        tp: protect && tpN > 0 ? tpN : undefined,
      },
      price,
    );
    if (!r.ok) {
      haptic.error();
      setDone(null);
      toast({ kind: 'error', title: 'Order rejected', body: r.msg });
      return;
    }
    haptic.success();
    setDone({ msg: r.msg, pending: type !== 'market' });
  };

  const validationError =
    qty <= 0
      ? 'Enter an amount'
      : over
        ? side === 'buy'
          ? 'Insufficient buying power'
          : `You hold ${fmt.qty(held)} ${a.symbol}`
        : type !== 'market' && !(parseFloat(trigger) > 0)
          ? `Set a ${type} price`
          : protect && slN > 0 && slN >= execPx
            ? 'Stop-loss must be below entry'
            : protect && tpN > 0 && tpN <= execPx
              ? 'Take-profit must be above entry'
              : null;

  if (done) {
    return (
      <View style={[styles.doneWrap, { paddingTop: ins.top + 60 }]}>
        <SuccessBurst color={done.pending ? C.accent2 : side === 'buy' ? C.up : C.down} />
        <Animated.View entering={FadeInDown.delay(250).springify()} style={{ alignItems: 'center', gap: S.sm }}>
          <Txt v="h2">{done.pending ? 'Order placed' : 'Order filled'}</Txt>
          <Txt v="body" color={C.text2} style={{ textAlign: 'center' }}>
            {done.msg}
          </Txt>
          {done.pending && (
            <Txt v="small" style={{ textAlign: 'center' }}>
              It will execute automatically when the price reaches your level.
            </Txt>
          )}
        </Animated.View>
        <Animated.View entering={ZoomIn.delay(450)} style={{ width: '100%', gap: S.md, marginTop: S.xl }}>
          <GradientButton title="View portfolio" icon="pie-chart" onPress={() => router.replace('/portfolio')} />
          <Press3D onPress={() => router.back()} style={styles.ghost}>
            <Txt v="title">Done</Txt>
          </Press3D>
        </Animated.View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <Animated.View style={[StyleSheet.absoluteFill, bg]} />
      <ScrollView contentContainerStyle={{ padding: S.lg, paddingTop: Platform.OS === 'ios' ? S.lg : ins.top + S.md, gap: S.lg, paddingBottom: ins.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={styles.grab} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Press3D onPress={() => setPicker((p) => !p)}>
            <Row gap={S.md}>
              <AssetLogo symbol={a.symbol} size={44} />
              <View>
                <Row gap={4}>
                  <Txt v="h3">{a.symbol}</Txt>
                  <Ionicons name={picker ? 'chevron-up' : 'chevron-down'} size={16} color={C.text2} />
                </Row>
                <Row gap={6}>
                  <AnimatedNumber value={price} format={fmt.price} v="num" />
                  <ChangePill pct={chg} size="sm" />
                </Row>
              </View>
            </Row>
          </Press3D>
          <Press3D onPress={() => router.back()} style={styles.close}>
            <Ionicons name="close" size={20} color={C.text} />
          </Press3D>
        </Row>

        {picker && (
          <Animated.View entering={FadeIn} layout={LinearTransition}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
              {ASSETS.filter((x) => x.cls !== 'index').map((x) => (
                <Press3D
                  key={x.symbol}
                  onPress={() => {
                    setSymbol(x.symbol);
                    setPicker(false);
                    setAmount('');
                    setTrigger('');
                  }}
                  style={[styles.pick, x.symbol === a.symbol && { borderColor: C.accent }]}>
                  <AssetLogo symbol={x.symbol} size={28} />
                  <Txt v="label" color={C.text}>
                    {x.symbol}
                  </Txt>
                </Press3D>
              ))}
            </ScrollView>
          </Animated.View>
        )}

        <Segmented options={['buy', 'sell'] as const} value={side} onChange={setSide} labels={{ buy: 'Buy', sell: 'Sell' }} tint={side === 'buy' ? C.up : C.down} />
        <Segmented options={['market', 'limit', 'stop'] as const} value={type} onChange={setType} labels={{ market: 'Market', limit: 'Limit', stop: 'Stop' }} small />

        {type !== 'market' && (
          <Animated.View entering={FadeInDown.springify()}>
            <Field
              label={type === 'limit' ? `Limit price (${side === 'buy' ? 'buy at or below' : 'sell at or above'})` : `Stop price (${side === 'buy' ? 'buy when price rises to' : 'sell when price falls to'})`}
              value={trigger}
              onChangeText={setTrigger}
              keyboardType="decimal-pad"
              placeholder={fmt.price(price * (type === 'limit' ? (side === 'buy' ? 0.99 : 1.01) : side === 'buy' ? 1.01 : 0.99))}
              suffix="USD"
            />
          </Animated.View>
        )}

        <View style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="label">{mode === 'usd' ? 'Amount (USD)' : `Quantity (${a.symbol})`}</Txt>
            <Press3D
              onPress={() => {
                setMode((m) => (m === 'usd' ? 'qty' : 'usd'));
                setAmount('');
              }}>
              <Row gap={4}>
                <Ionicons name="swap-vertical" size={14} color={C.accent2} />
                <Txt v="label" color={C.accent2}>
                  {mode === 'usd' ? 'Use quantity' : 'Use USD'}
                </Txt>
              </Row>
            </Press3D>
          </Row>
          <Field value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" style={{ fontSize: 24 }} suffix={mode === 'usd' ? 'USD' : a.symbol} />
          <Txt v="small">
            {mode === 'usd' ? `≈ ${fmt.qty(qty)} ${a.symbol}` : `≈ ${fmt.usd(notional)}`} · {side === 'buy' ? `Buying power ${fmt.usd(cash)}` : `Available ${fmt.qty(held)} ${a.symbol}`}
          </Txt>
        </View>

        <Row>
          {[0.25, 0.5, 0.75, 1].map((p) => (
            <Press3D key={p} onPress={() => setPct(p)} style={styles.pct}>
              <Txt v="label" color={C.text}>
                {p === 1 ? 'MAX' : `${p * 100}%`}
              </Txt>
            </Press3D>
          ))}
        </Row>

        {side === 'buy' && (
          <View style={styles.box}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row>
                <Ionicons name="shield-checkmark" size={18} color={C.up} />
                <Txt v="title">Stop-loss & take-profit</Txt>
              </Row>
              <Switch value={protect} onValueChange={(v) => (haptic.tap(), setProtect(v))} trackColor={{ true: C.up, false: C.card2 }} />
            </Row>
            {protect && (
              <Animated.View entering={FadeInDown} style={{ gap: S.md, marginTop: S.md }}>
                <Row>
                  <View style={{ flex: 1 }}>
                    <Field label="Stop-loss" value={sl} onChangeText={setSl} keyboardType="decimal-pad" placeholder={fmt.price(execPx * 0.95)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Take-profit" value={tp} onChangeText={setTp} keyboardType="decimal-pad" placeholder={fmt.price(execPx * 1.1)} />
                  </View>
                </Row>
                <Row>
                  {[
                    ['-3% / +6%', 0.97, 1.06],
                    ['-5% / +10%', 0.95, 1.1],
                    ['-8% / +20%', 0.92, 1.2],
                  ].map(([l, s, t]) => (
                    <Press3D
                      key={l as string}
                      onPress={() => {
                        setSl(((s as number) * execPx).toFixed(execPx < 10 ? 4 : 2));
                        setTp(((t as number) * execPx).toFixed(execPx < 10 ? 4 : 2));
                      }}
                      style={styles.pct}>
                      <Txt v="small" color={C.text}>
                        {l as string}
                      </Txt>
                    </Press3D>
                  ))}
                </Row>
                {risk > 0 && (
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt v="small">
                      Risk <Txt v="small" color={C.down}>{fmt.usd(risk)}</Txt> ({((risk / equity) * 100).toFixed(2)}% of equity)
                    </Txt>
                    {reward > 0 && (
                      <Txt v="small" color={C.accent2}>
                        R:R 1:{(reward / risk).toFixed(2)}
                      </Txt>
                    )}
                  </Row>
                )}
              </Animated.View>
            )}
          </View>
        )}

        <View style={styles.box}>
          {[
            ['Order', `${type.toUpperCase()} ${side.toUpperCase()}`],
            ['Est. price', fmt.price(execPx)],
            ['Quantity', `${fmt.qty(qty)} ${a.symbol}`],
            ['Fee (0.05%)', fmt.usd(fee)],
            [side === 'buy' ? 'Total cost' : 'You receive', fmt.usd(side === 'buy' ? notional + fee : notional - fee)],
          ].map(([k, v]) => (
            <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
              <Txt v="small">{k}</Txt>
              <Txt v="num">{v}</Txt>
            </Row>
          ))}
        </View>

        {validationError ? (
          <Animated.View entering={FadeIn} style={styles.err}>
            <Ionicons name="information-circle" size={16} color={C.gold} />
            <Txt v="small" color={C.gold}>
              {validationError}
            </Txt>
          </Animated.View>
        ) : null}

        {confirmOrders ? (
          <SwipeToConfirm key={side + type} label={`Swipe to ${side} ${a.symbol}`} colors={[tint[0], tint[1]]} onConfirm={submit} disabled={!!validationError} />
        ) : (
          <GradientButton title={`${side === 'buy' ? 'Buy' : 'Sell'} ${a.symbol}`} colors={tint} disabled={!!validationError} onPress={submit} />
        )}
        <Txt v="tiny" style={{ textAlign: 'center' }}>
          Paper trading · simulated fills at live simulated prices
        </Txt>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.border, marginTop: -S.sm },
  close: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  pct: { flex: 1, height: 38, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  box: { padding: S.lg, borderRadius: R.lg, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  err: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center' },
  doneWrap: { flex: 1, backgroundColor: C.bg, alignItems: 'center', paddingHorizontal: S.xl, gap: S.lg },
  ghost: { height: 52, borderRadius: R.md, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
});
