import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, LinearTransition, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Sparkline } from '@/components/charts/mini';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { AssetLogo, ChangePill, Row } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { ASSET_MAP } from '@/data/assets';
import { orderBook } from '@/lib/market';
import { useChange, usePrice, usePrices, useSpark } from '@/store/prices';
import { C, R, S, fmt } from '@/theme';

export const AssetRow = memo(function AssetRow({ symbol, index = 0, right }: { symbol: string; index?: number; right?: React.ReactNode }) {
  const a = ASSET_MAP[symbol];
  const p = usePrice(symbol);
  const chg = useChange(symbol);
  const spark = useSpark(symbol);
  if (!a) return null;
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 12) * 45).springify().damping(16)} layout={LinearTransition.springify()}>
      <Press3D onPress={() => router.push(`/asset/${symbol}`)} style={styles.row}>
        <AssetLogo symbol={symbol} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="title">{symbol}</Txt>
          <Txt v="small" numberOfLines={1}>
            {a.name}
          </Txt>
        </View>
        <Sparkline data={spark} width={64} height={28} />
        <View style={{ alignItems: 'flex-end', gap: 4, minWidth: 92 }}>
          <View style={{ alignSelf: 'flex-end' }}>
            <AnimatedNumber value={p} format={fmt.price} />
          </View>
          <ChangePill pct={chg} size="sm" />
        </View>
        {right}
      </Press3D>
    </Animated.View>
  );
});

/** Infinite scrolling ticker of indices / majors. */
export function TickerTape({ symbols }: { symbols: string[] }) {
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    if (!w) return;
    x.value = 0;
    x.value = withRepeat(withTiming(-w, { duration: w * 28, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(x);
  }, [w, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const items = (k: string) =>
    symbols.map((s) => {
      const chg = ((prices[s] - open[s]) / open[s]) * 100;
      return (
        <Press3D key={k + s} onPress={() => router.push(`/asset/${s}`)} style={styles.tick}>
          <Txt v="label" color={C.text}>
            {ASSET_MAP[s]?.name.split(' ')[0] === 'S&P' ? 'S&P 500' : s}
          </Txt>
          <Txt v="label" style={{ fontVariant: ['tabular-nums'] }}>
            {fmt.price(prices[s])}
          </Txt>
          <Txt v="label" color={chg >= 0 ? C.up : C.down} style={{ fontWeight: '800' }}>
            {fmt.pct(chg)}
          </Txt>
        </Press3D>
      );
    });
  return (
    <View style={styles.tape}>
      <Animated.View style={[{ flexDirection: 'row' }, a]}>
        <View style={{ flexDirection: 'row' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {items('a')}
        </View>
        <View style={{ flexDirection: 'row' }}>{items('b')}</View>
      </Animated.View>
    </View>
  );
}

export function OrderBookView({ symbol, levels = 8 }: { symbol: string; levels?: number }) {
  const p = usePrice(symbol);
  const tick = usePrices((s) => s.lastTick);
  const ob = useMemo(() => orderBook(p, levels, tick), [p, levels, tick]);
  const max = Math.max(ob.bids.at(-1)?.total ?? 1, ob.asks.at(-1)?.total ?? 1);
  return (
    <View style={{ gap: 3 }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
        <Txt v="tiny">BID SIZE</Txt>
        <Txt v="tiny">PRICE</Txt>
        <Txt v="tiny">ASK SIZE</Txt>
      </Row>
      {ob.bids.map((b, i) => {
        const ask = ob.asks[i];
        return (
          <View key={i} style={{ flexDirection: 'row', gap: 4, height: 22 }}>
            <View style={styles.obSide}>
              <Animated.View layout={LinearTransition} style={[styles.obBar, { right: 0, width: `${(b.total / max) * 100}%`, backgroundColor: C.upDim }]} />
              <Txt v="small" style={styles.obQty}>
                {b.qty.toFixed(3)}
              </Txt>
              <Txt v="small" color={C.up} style={styles.obPx}>
                {fmt.price(b.price)}
              </Txt>
            </View>
            <View style={styles.obSide}>
              <Animated.View layout={LinearTransition} style={[styles.obBar, { left: 0, width: `${(ask.total / max) * 100}%`, backgroundColor: C.downDim }]} />
              <Txt v="small" color={C.down} style={styles.obPx}>
                {fmt.price(ask.price)}
              </Txt>
              <Txt v="small" style={[styles.obQty, { textAlign: 'right' }]}>
                {ask.qty.toFixed(3)}
              </Txt>
            </View>
          </View>
        );
      })}
      <Row style={{ justifyContent: 'center', marginTop: 4 }}>
        <Ionicons name="swap-horizontal" size={12} color={C.text3} />
        <Txt v="tiny">SPREAD {fmt.price(ob.spread)}</Txt>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, paddingHorizontal: S.md, backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.border },
  tape: { height: 40, overflow: 'hidden', backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.border, justifyContent: 'center' },
  tick: { flexDirection: 'row', gap: 6, paddingHorizontal: 14, alignItems: 'center' },
  obSide: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, overflow: 'hidden', borderRadius: 4 },
  obBar: { position: 'absolute', top: 0, bottom: 0 },
  obQty: { fontVariant: ['tabular-nums'], flex: 1 },
  obPx: { fontVariant: ['tabular-nums'], fontWeight: '700' },
});
