import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Heatmap } from '@/components/charts/mini';
import { AssetRow } from '@/components/market';
import { Chip, Empty, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { ASSETS, CLASS_LABEL, type AssetClass } from '@/data/assets';
import { analyze, generateCandles } from '@/lib/market';
import { useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { C, R, S } from '@/theme';

type Sort = 'cap' | 'gainers' | 'losers' | 'name' | 'signal';
const SORTS: { k: Sort; label: string }[] = [
  { k: 'cap', label: 'Popular' },
  { k: 'gainers', label: 'Gainers' },
  { k: 'losers', label: 'Losers' },
  { k: 'signal', label: 'AI Signal' },
  { k: 'name', label: 'A-Z' },
];

export default function Markets() {
  const [q, setQ] = useState('');
  const [cls, setCls] = useState<AssetClass | 'all' | 'watch'>('all');
  const [sort, setSort] = useState<Sort>('cap');
  const [view, setView] = useState<'list' | 'heatmap'>('list');
  const watchlist = useApp((s) => s.watchlist);
  const toggleWatch = useApp((s) => s.toggleWatch);
  const lastTick = usePrices((s) => s.lastTick);
  const slow = Math.floor(lastTick / 5000);

  const signals = useMemo(() => {
    if (sort !== 'signal') return {} as Record<string, number>;
    const p = usePrices.getState().prices;
    return Object.fromEntries(ASSETS.map((a) => [a.symbol, analyze(generateCandles(a.symbol, '1M', p[a.symbol]), 3).score]));
  }, [sort]);

  const list = useMemo(() => {
    const { prices, open } = usePrices.getState();
    const chg = (s: string) => (prices[s] - open[s]) / open[s];
    const ql = q.trim().toLowerCase();
    const arr = ASSETS.filter((a) => (cls === 'all' ? true : cls === 'watch' ? watchlist.includes(a.symbol) : a.cls === cls)).filter(
      (a) => !ql || a.symbol.toLowerCase().includes(ql) || a.name.toLowerCase().includes(ql) || a.sector.toLowerCase().includes(ql),
    );
    switch (sort) {
      case 'gainers':
        return arr.sort((a, b) => chg(b.symbol) - chg(a.symbol));
      case 'losers':
        return arr.sort((a, b) => chg(a.symbol) - chg(b.symbol));
      case 'name':
        return arr.sort((a, b) => a.symbol.localeCompare(b.symbol));
      case 'signal':
        return arr.sort((a, b) => (signals[b.symbol] ?? 0) - (signals[a.symbol] ?? 0));
      default:
        return arr.sort((a, b) => b.cap - a.cap);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cls, sort, watchlist, signals, slow]);

  return (
    <Screen>
      <Header title="Markets" subtitle={`${ASSETS.length} instruments · live simulated`} />
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={C.text3} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search stocks, crypto, forex..." placeholderTextColor={C.text3} style={styles.input} autoCapitalize="none" autoCorrect={false} />
        {q ? <Ionicons name="close-circle" size={18} color={C.text3} onPress={() => setQ('')} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }} style={{ marginHorizontal: -S.lg }}>
        <View style={{ width: S.lg - S.sm }} />
        <Chip label="Watchlist" icon="star" active={cls === 'watch'} onPress={() => setCls('watch')} />
        {(['all', 'stock', 'crypto', 'forex', 'index', 'etf', 'commodity'] as const).map((c) => (
          <Chip key={c} label={CLASS_LABEL[c]} active={cls === c} onPress={() => setCls(c)} />
        ))}
        <View style={{ width: S.lg - S.sm }} />
      </ScrollView>
      <Segmented options={['list', 'heatmap'] as const} value={view} onChange={setView} labels={{ list: 'List', heatmap: 'Heatmap' }} />
      {view === 'heatmap' ? (
        <Animated.View entering={FadeIn}>
          <Heatmap cls={cls === 'watch' ? 'all' : cls} height={480} />
          <Txt v="small" style={{ marginTop: S.sm, textAlign: 'center' }}>
            Tile size = market cap · colour = today&apos;s change
          </Txt>
        </Animated.View>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.md }}>
            {SORTS.map((s) => (
              <Press3D key={s.k} onPress={() => setSort(s.k)}>
                <Txt v="label" color={sort === s.k ? C.accent2 : C.text3} style={sort === s.k ? styles.sortOn : undefined}>
                  {s.label}
                </Txt>
              </Press3D>
            ))}
          </ScrollView>
          {list.length === 0 ? (
            <Empty icon="search" title="No matches" body={cls === 'watch' ? 'Tap the star on any asset to add it to your watchlist.' : 'Try a different symbol or name.'} />
          ) : (
            <View style={{ gap: S.sm }}>
              {list.map((a, i) => (
                <AssetRow
                  key={a.symbol}
                  symbol={a.symbol}
                  index={i}
                  right={
                    <Press3D onPress={() => toggleWatch(a.symbol)} hitSlop={10} feedback="light">
                      <Ionicons name={watchlist.includes(a.symbol) ? 'star' : 'star-outline'} size={18} color={watchlist.includes(a.symbol) ? C.gold : C.text3} />
                    </Press3D>
                  }
                />
              ))}
            </View>
          )}
          {sort === 'signal' && (
            <Row style={{ justifyContent: 'center' }}>
              <Ionicons name="sparkles" size={12} color={C.accent} />
              <Txt v="tiny">Ranked by TradeX AI score (last 1 month)</Txt>
            </Row>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: S.md, height: 48, borderWidth: 1, borderColor: C.border },
  input: { flex: 1, color: C.text, fontSize: 15, height: '100%' },
  sortOn: { textDecorationLine: 'underline' },
});
