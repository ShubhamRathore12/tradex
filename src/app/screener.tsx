import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { AssetLogo, Chip, Empty, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { ASSETS, ASSET_MAP, CLASS_LABEL, type AssetClass } from '@/data/assets';
import { analyze, generateCandles } from '@/lib/market';
import { usePrices } from '@/store/prices';
import { C, R, S, fmt } from '@/theme';

type Preset = 'all' | 'oversold' | 'overbought' | 'strong' | 'gainers' | 'losers' | 'volatile' | 'uptrend' | 'near_support';

const PRESETS: { key: Preset; label: string; icon: React.ComponentProps<typeof Ionicons>['name']; desc: string }[] = [
  { key: 'all', label: 'All', icon: 'apps', desc: 'Everything, ranked by AI score' },
  { key: 'strong', label: 'AI Strong Buy', icon: 'sparkles', desc: 'AI signal score ≥ 35' },
  { key: 'oversold', label: 'RSI oversold', icon: 'trending-down', desc: 'RSI(14) below 35' },
  { key: 'overbought', label: 'RSI overbought', icon: 'trending-up', desc: 'RSI(14) above 65' },
  { key: 'uptrend', label: 'Uptrend', icon: 'arrow-up-circle', desc: 'Price above 20 & 50 EMA' },
  { key: 'near_support', label: 'Near support', icon: 'magnet', desc: 'Within 2% of support' },
  { key: 'gainers', label: 'Top gainers', icon: 'rocket', desc: 'Up more than 1% today' },
  { key: 'losers', label: 'Top losers', icon: 'flame', desc: 'Down more than 1% today' },
  { key: 'volatile', label: 'High volatility', icon: 'pulse', desc: 'Annualised vol above 40%' },
];

export default function Screener() {
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const tick = usePrices((s) => s.lastTick);
  const [preset, setPreset] = useState<Preset>('all');
  const [cls, setCls] = useState<AssetClass | 'all'>('all');
  const bucket = Math.floor(tick / 15000); // re-run indicators every 15s, not every tick

  const rows = useMemo(() => {
    const ps = usePrices.getState().prices;
    return ASSETS.map((a) => {
      const sig = analyze(generateCandles(a.symbol, '3M', ps[a.symbol], bucket * 15000));
      return { symbol: a.symbol, sig };
    });
  }, [bucket]);

  const filtered = rows
    .map((r) => ({ ...r, chg: ((prices[r.symbol] - open[r.symbol]) / open[r.symbol]) * 100, price: prices[r.symbol] }))
    .filter((r) => cls === 'all' || ASSET_MAP[r.symbol].cls === cls)
    .filter((r) => {
      const s = r.sig;
      switch (preset) {
        case 'strong':
          return s.score >= 35;
        case 'oversold':
          return s.rsi < 35;
        case 'overbought':
          return s.rsi > 65;
        case 'uptrend':
          return s.trend === 'up';
        case 'near_support':
          return Math.abs(r.price - s.support) / r.price < 0.02;
        case 'gainers':
          return r.chg > 1;
        case 'losers':
          return r.chg < -1;
        case 'volatile':
          return s.volatility > 40;
        default:
          return true;
      }
    })
    .sort((a, b) => (preset === 'gainers' ? b.chg - a.chg : preset === 'losers' ? a.chg - b.chg : preset === 'oversold' ? a.sig.rsi - b.sig.rsi : b.sig.score - a.sig.score));

  const desc = PRESETS.find((p) => p.key === preset)?.desc;

  return (
    <Screen>
      <Header back title="Screener" subtitle="Technical & AI filters across 39 markets" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {PRESETS.map((p) => (
          <Chip key={p.key} label={p.label} icon={p.icon} active={p.key === preset} onPress={() => setPreset(p.key)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {(['all', 'stock', 'crypto', 'etf', 'forex', 'commodity', 'index'] as const).map((c) => (
          <Chip key={c} label={CLASS_LABEL[c]} active={c === cls} onPress={() => setCls(c)} />
        ))}
      </ScrollView>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="label">{desc}</Txt>
        <Txt v="label" color={C.accent2}>
          {filtered.length} results
        </Txt>
      </Row>

      <View style={styles.head}>
        <Txt v="tiny" style={{ flex: 1 }}>
          ASSET
        </Txt>
        <Txt v="tiny" style={styles.col}>
          RSI
        </Txt>
        <Txt v="tiny" style={styles.col}>
          AI
        </Txt>
        <Txt v="tiny" style={[styles.col, { width: 70 }]}>
          CHG
        </Txt>
      </View>
      {filtered.length === 0 ? <Empty icon="funnel" title="No matches" body="Try another filter or asset class." /> : null}
      {filtered.map((r, i) => (
        <Animated.View key={r.symbol} entering={FadeInDown.delay(Math.min(i, 12) * 30)} layout={LinearTransition.springify()}>
          <Press3D onPress={() => router.push({ pathname: '/asset/[symbol]', params: { symbol: r.symbol } })} style={styles.row}>
            <AssetLogo symbol={r.symbol} size={36} />
            <View style={{ flex: 1 }}>
              <Txt v="title">{r.symbol}</Txt>
              <Txt v="small" numberOfLines={1}>
                {fmt.price(r.price)} · {r.sig.label}
              </Txt>
            </View>
            <Txt v="num" style={styles.col} color={r.sig.rsi > 70 ? C.down : r.sig.rsi < 30 ? C.up : C.text}>
              {r.sig.rsi.toFixed(0)}
            </Txt>
            <Txt v="num" style={styles.col} color={r.sig.score >= 0 ? C.up : C.down}>
              {r.sig.score > 0 ? '+' : ''}
              {r.sig.score}
            </Txt>
            <Txt v="num" style={[styles.col, { width: 70 }]} color={r.chg >= 0 ? C.up : C.down}>
              {fmt.pct(r.chg)}
            </Txt>
          </Press3D>
        </Animated.View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', paddingHorizontal: S.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  col: { width: 44, textAlign: 'right' },
});
