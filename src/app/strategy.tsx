import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { Card, Chip, Empty, GradientButton, Header, Row, Screen, Stat } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { buildStrategy, contractLabel, expiries, fmtExpiry, payoffAt, payoffNow, priceContract, shortMargin, STRATEGIES, strategyStats, UNDER_MAP, UNDERLYINGS, type Leg } from '@/lib/options';
import { useApp } from '@/store/app';
import { useAuth } from '@/store/auth';
import { useBasket } from '@/store/basket';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, G, R, S, fmt } from '@/theme';

const VIEW_COLOR = { Bullish: C.up, Bearish: C.down, Neutral: C.gold, Volatile: C.accent2 } as const;

export default function Strategy() {
  const params = useLocalSearchParams<{ under?: string; expiry?: string }>();
  const prices = usePrices((s) => s.prices);
  const now = usePrices((s) => s.lastTick);
  const legs = useBasket((s) => s.legs);
  const setLegs = useBasket((s) => s.set);
  const update = useBasket((s) => s.update);
  const remove = useBasket((s) => s.remove);
  const trade = useApp((s) => s.tradeOption);
  const fnoOn = useAuth((s) => s.user?.kyc.segments.fno ?? false);
  const [under, setUnder] = useState(UNDER_MAP[params.under ?? ''] ? (params.under as string) : (legs[0]?.contract.under ?? 'NIFTY'));
  const exps = expiries(now);
  const [expiry, setExpiry] = useState(Number(params.expiry) || exps[0]);
  const [w, setW] = useState(0);

  const spot = prices[under];
  const mine = legs.filter((l) => l.contract.under === under);
  const st = strategyStats(mine, spot);
  const fx = prices.USDINR;
  const margin = mine.filter((l) => l.side === 'sell').reduce((s, l) => s + shortMargin(l.contract, spot, l.lots), 0);

  const execute = () => {
    if (!fnoOn) return router.push('/kyc');
    let ok = 0;
    for (const l of mine) {
      const r = trade(l.contract, l.side, l.lots, priceContract(l.contract, spot, now).price, prices); // fill at live premium
      if (r.ok) ok++;
      else {
        toast({ kind: 'error', title: `Leg failed: ${contractLabel(l.contract)}`, body: r.msg });
        break;
      }
    }
    if (ok === mine.length) {
      haptic.success();
      toast({ kind: 'success', title: 'Strategy executed', body: `${ok} leg${ok > 1 ? 's' : ''} filled` });
      setLegs(legs.filter((l) => l.contract.under !== under));
      router.push({ pathname: '/options/[symbol]', params: { symbol: under } });
    }
  };

  return (
    <Screen>
      <Header back title="Strategy builder" subtitle="Payoff at expiry and today (T+0)" />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {UNDERLYINGS.map((x) => (
          <Chip key={x.symbol} label={x.symbol} active={x.symbol === under} onPress={() => setUnder(x.symbol)} />
        ))}
        {exps.map((e) => (
          <Chip key={e} label={fmtExpiry(e)} icon="calendar" active={e === expiry} onPress={() => setExpiry(e)} />
        ))}
      </ScrollView>

      <Txt v="label">Ready-made strategies</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {STRATEGIES.map((s, i) => (
          <Animated.View key={s.key} entering={FadeInDown.delay(i * 40)}>
            <Press3D
              onPress={() => {
                setLegs([...legs.filter((l) => l.contract.under !== under), ...buildStrategy(s.key, under, expiry, spot, now)]);
                haptic.light();
              }}
              style={styles.strat}>
              <Txt v="tiny" color={VIEW_COLOR[s.view]}>
                {s.view.toUpperCase()}
              </Txt>
              <Txt v="title">{s.name}</Txt>
            </Press3D>
          </Animated.View>
        ))}
      </ScrollView>

      {mine.length === 0 ? (
        <Card>
          <Empty icon="git-branch" title="No legs yet" body="Pick a ready-made strategy above, or tap premiums in the option chain and choose “Add to strategy”." action="Open option chain" onAction={() => router.push({ pathname: '/options/[symbol]', params: { symbol: under } })} />
        </Card>
      ) : (
        <>
          <Card glow>
            <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>{w > 0 ? <Payoff legs={mine} spot={spot} width={w} now={now} /> : <View style={{ height: 200 }} />}</View>
            <Row style={{ flexWrap: 'wrap', rowGap: S.md, marginTop: S.md }}>
              <Stat label="Max profit" value={st.unlimitedUp ? 'Unlimited' : fmt.inr(st.maxProfit, 0)} color={C.up} />
              <Stat label="Max loss" value={st.unlimitedDown ? 'Unlimited' : fmt.inr(st.maxLoss, 0)} color={C.down} />
              <Stat label={st.net >= 0 ? 'Net credit' : 'Net debit'} value={fmt.inr(Math.abs(st.net), 0)} />
              <Stat label="Breakeven" value={st.breakevens.length ? st.breakevens.join(' / ') : '-'} color={C.accent2} />
              <Stat label="Margin (est.)" value={fmt.inr(margin, 0)} color={C.gold} />
              <Stat label="In USD" value={fmt.usd((margin + Math.max(0, -st.net)) / fx)} />
            </Row>
          </Card>

          <Txt v="label">Legs</Txt>
          {mine.map((l) => (
            <Animated.View key={l.id} layout={LinearTransition.springify()} entering={FadeInDown} style={styles.leg}>
              <View style={[styles.sideTag, { backgroundColor: l.side === 'buy' ? C.upDim : C.downDim }]}>
                <Txt v="tiny" color={l.side === 'buy' ? C.up : C.down}>
                  {l.side === 'buy' ? 'B' : 'S'}
                </Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="title">{contractLabel(l.contract)}</Txt>
                <Txt v="small">
                  ₹{l.premium.toFixed(2)} × {l.lots} lot · {l.lots * UNDER_MAP[l.contract.under].lot} qty
                </Txt>
              </View>
              <Press3D onPress={() => update(l.id, { lots: Math.max(1, l.lots - 1) })} style={styles.mini} accessibilityLabel="Fewer lots">
                <Ionicons name="remove" size={16} color={C.text} />
              </Press3D>
              <Txt v="num">{l.lots}</Txt>
              <Press3D onPress={() => update(l.id, { lots: l.lots + 1 })} style={styles.mini} accessibilityLabel="More lots">
                <Ionicons name="add" size={16} color={C.text} />
              </Press3D>
              <Press3D onPress={() => update(l.id, { side: l.side === 'buy' ? 'sell' : 'buy' })} style={styles.mini} accessibilityLabel="Flip side">
                <Ionicons name="swap-vertical" size={16} color={C.accent2} />
              </Press3D>
              <Press3D onPress={() => remove(l.id)} style={styles.mini} accessibilityLabel="Remove leg">
                <Ionicons name="trash" size={15} color={C.down} />
              </Press3D>
            </Animated.View>
          ))}
          <GradientButton title={fnoOn ? `Execute ${mine.length} leg${mine.length > 1 ? 's' : ''}` : 'Activate F&O to execute'} icon="flash" colors={fnoOn ? G.accent : G.gold} onPress={execute} />
        </>
      )}
    </Screen>
  );
}

function Payoff({ legs, spot, width, now }: { legs: Leg[]; spot: number; width: number; now: number }) {
  const H = 200;
  const lo = spot * 0.93;
  const hi = spot * 1.07;
  const N = 80;
  const xs = Array.from({ length: N + 1 }, (_, i) => lo + ((hi - lo) * i) / N);
  const exp = xs.map((x) => payoffAt(legs, x));
  const t0 = xs.map((x) => payoffNow(legs, x, now));
  const mx = Math.max(...exp.map(Math.abs), ...t0.map(Math.abs), 1);
  const X = (v: number) => ((v - lo) / (hi - lo)) * width;
  const Y = (v: number) => H / 2 - (v / mx) * (H / 2 - 10);
  const line = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const area = `${line(exp)}L${width},${H / 2}L0,${H / 2}Z`;
  return (
    <Svg width={width} height={H}>
      <Defs>
        <LinearGradient id="pf" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.up} stopOpacity={0.35} />
          <Stop offset="0.5" stopColor={C.up} stopOpacity={0.02} />
          <Stop offset="0.5" stopColor={C.down} stopOpacity={0.02} />
          <Stop offset="1" stopColor={C.down} stopOpacity={0.35} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={H} fill="transparent" />
      <Path d={area} fill="url(#pf)" />
      <Line x1={0} x2={width} y1={H / 2} y2={H / 2} stroke={C.border} />
      <Path d={line(t0)} stroke={C.accent2} strokeWidth={1.5} strokeDasharray="4,4" fill="none" />
      <Path d={line(exp)} stroke={C.text} strokeWidth={2} fill="none" />
      <Line x1={X(spot)} x2={X(spot)} y1={0} y2={H} stroke={C.accent} strokeDasharray="3,3" />
      <SvgText x={Math.min(width - 60, X(spot) + 4)} y={12} fill={C.accent} fontSize={10} fontWeight="700">
        {`SPOT ${Math.round(spot)}`}
      </SvgText>
      <SvgText x={4} y={H - 4} fill={C.text3} fontSize={9}>
        {Math.round(lo)}
      </SvgText>
      <SvgText x={width - 40} y={H - 4} fill={C.text3} fontSize={9}>
        {Math.round(hi)}
      </SvgText>
      <SvgText x={4} y={12} fill={C.text3} fontSize={9}>
        — expiry · - - today
      </SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  strat: { width: 150, padding: S.md, gap: 4, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  leg: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  sideTag: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  mini: { width: 30, height: 30, borderRadius: 10, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
});
