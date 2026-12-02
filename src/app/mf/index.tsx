import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Sparkline } from '@/components/charts/mini';
import { TiltCard } from '@/components/ui/TiltCard';
import { Card, Chip, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { FUND_MAP, FUNDS, navAt, navSeries, type Fund } from '@/data/funds';
import { useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { C, R, S, fmt } from '@/theme';

const CATS = ['All', 'Large Cap', 'Flexi Cap', 'Mid Cap', 'Small Cap', 'Index', 'ELSS', 'Hybrid', 'Debt', 'Liquid', 'International'] as const;
const SORTS = { r1: '1Y', r3: '3Y', r5: '5Y' } as const;
const RISK_COLOR: Record<Fund['risk'], string> = { Low: C.up, Moderate: C.accent2, 'Moderately High': C.gold, High: '#FF8A3D', 'Very High': C.down };

export default function MutualFunds() {
  const now = usePrices((s) => s.lastTick);
  const fx = usePrices((s) => s.prices.USDINR);
  const mf = useApp((s) => s.mf);
  const sips = useApp((s) => s.mfSips);
  const toggleSip = useApp((s) => s.toggleMfSip);
  const [cat, setCat] = useState<(typeof CATS)[number]>('All');
  const [sort, setSort] = useState<keyof typeof SORTS>('r3');

  const held = Object.entries(mf);
  const current = held.reduce((s, [id, h]) => s + h.units * navAt(FUND_MAP[id], now), 0);
  const invested = held.reduce((s, [, h]) => s + h.investedInr, 0);
  const pnl = current - invested;
  const list = FUNDS.filter((f) => cat === 'All' || f.category === cat).sort((a, b) => b[sort] - a[sort]);

  return (
    <Screen>
      <Header back title="Mutual funds" subtitle="Direct plans · zero commission" />

      <TiltCard colors={['#103A2A', '#0B2A1F', '#081A14']} height={150}>
        <View style={{ flex: 1, padding: S.xl, justifyContent: 'space-between' }}>
          <Txt v="tiny" color="rgba(255,255,255,0.6)">
            MY INVESTMENTS
          </Txt>
          <Txt v="numLg">{fmt.inr(current, 0)}</Txt>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="small" color="rgba(255,255,255,0.7)">
              Invested {fmt.inr(invested, 0)} · ≈ {fmt.usd(current / fx)}
            </Txt>
            <Txt v="num" color={pnl >= 0 ? C.up : C.down}>
              {pnl >= 0 ? '+' : ''}
              {fmt.inr(pnl, 0)} ({invested ? fmt.pct((pnl / invested) * 100) : '0%'})
            </Txt>
          </Row>
        </View>
      </TiltCard>

      {held.length ? (
        <Card delay={60}>
          <Txt v="h3" style={{ marginBottom: S.sm }}>
            Holdings
          </Txt>
          {held.map(([id, h]) => {
            const f = FUND_MAP[id];
            const v = h.units * navAt(f, now);
            const g = v - h.investedInr;
            return (
              <Press3D key={id} onPress={() => router.push({ pathname: '/mf/[id]', params: { id } })} style={styles.hold}>
                <View style={[styles.dot, { backgroundColor: f.color }]} />
                <View style={{ flex: 1 }}>
                  <Txt v="title" numberOfLines={1}>
                    {f.name}
                  </Txt>
                  <Txt v="small">{h.units.toFixed(3)} units</Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt v="num">{fmt.inr(v, 0)}</Txt>
                  <Txt v="small" color={g >= 0 ? C.up : C.down}>
                    {fmt.pct((g / h.investedInr) * 100)}
                  </Txt>
                </View>
              </Press3D>
            );
          })}
        </Card>
      ) : null}

      {sips.length ? (
        <Card delay={80}>
          <Txt v="h3" style={{ marginBottom: S.sm }}>
            Active SIPs
          </Txt>
          {sips.map((x) => (
            <Row key={x.id} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
              <View style={{ flex: 1 }}>
                <Txt v="title" numberOfLines={1}>
                  {FUND_MAP[x.fundId]?.name}
                </Txt>
                <Txt v="small">
                  {fmt.inr(x.amountInr, 0)} {x.every === 'minute' ? 'every minute (demo)' : 'monthly'} · {x.runs} installments
                </Txt>
              </View>
              <Switch value={x.active} onValueChange={() => toggleSip(x.id)} trackColor={{ true: C.accent, false: C.card2 }} />
            </Row>
          ))}
        </Card>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {CATS.map((c) => (
          <Chip key={c} label={c} active={c === cat} onPress={() => setCat(c)} />
        ))}
      </ScrollView>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="label">{list.length} funds</Txt>
        <Row gap={6}>
          <Txt v="small">Returns</Txt>
          {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => (
            <Chip key={k} label={SORTS[k]} active={k === sort} onPress={() => setSort(k)} />
          ))}
        </Row>
      </Row>

      {list.map((f, i) => (
        <Animated.View key={f.id} entering={FadeInDown.delay(i * 40).springify()}>
          <Press3D onPress={() => router.push({ pathname: '/mf/[id]', params: { id: f.id } })} style={styles.fund}>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt v="title">{f.name}</Txt>
              <Row gap={6}>
                <Txt v="small">{f.category}</Txt>
                <Txt v="small" color={RISK_COLOR[f.risk]}>
                  · {f.risk}
                </Txt>
              </Row>
              <Row gap={2}>
                {Array.from({ length: 5 }).map((_, k) => (
                  <Ionicons key={k} name={k < f.rating ? 'star' : 'star-outline'} size={11} color={C.gold} />
                ))}
                <Txt v="tiny" style={{ marginLeft: 6 }}>
                  AUM ₹{fmt.compact(f.aum)} Cr · ER {f.expense}%
                </Txt>
              </Row>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Sparkline data={navSeries(f, now, 365, 30)} width={64} height={26} />
              <Txt v="num" color={f[sort] >= 0 ? C.up : C.down}>
                {fmt.pct(f[sort])}
              </Txt>
              <Txt v="tiny">{SORTS[sort]} CAGR</Txt>
            </View>
          </Press3D>
        </Animated.View>
      ))}
      <Txt v="tiny" style={{ textAlign: 'center' }}>
        Fictional funds for practice. Mutual fund investments are subject to market risks; read all scheme documents carefully.
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hold: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  dot: { width: 8, height: 32, borderRadius: 4 },
  fund: { flexDirection: 'row', gap: S.md, padding: S.lg, borderRadius: R.lg, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
});
