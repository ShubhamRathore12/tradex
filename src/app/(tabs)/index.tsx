import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';

import { Heatmap } from '@/components/charts/mini';
import { PriceChart } from '@/components/charts/PriceChart';
import { AssetRow, TickerTape } from '@/components/market';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { LiveDot } from '@/components/ui/fx';
import { AssetLogo, Card, ChangePill, IconBtn, Row, Screen, SectionTitle, Stat, type IconName } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { TiltCard } from '@/components/ui/TiltCard';
import { Txt } from '@/components/ui/Txt';
import { ASSETS, NEWS } from '@/data/assets';
import { generateCandles, type Candle } from '@/lib/market';
import { computePortfolio, useApp } from '@/store/app';
import { useProducts } from '@/store/products';
import { usePrices } from '@/store/prices';
import { C, S, fmt } from '@/theme';

const ACTIONS: { icon: IconName; label: string; go: () => void; colors: [string, string] }[] = [
  { icon: 'add-circle', label: 'Deposit', go: () => router.push('/funds'), colors: ['#16E08A', '#00B37A'] },
  { icon: 'swap-vertical', label: 'Trade', go: () => router.push('/trade/BTC'), colors: ['#7C5CFF', '#5B3BE0'] },
  { icon: 'repeat', label: 'SIP', go: () => router.push('/sip'), colors: ['#00D4FF', '#0091FF'] },
  { icon: 'notifications', label: 'Alerts', go: () => router.push('/alerts'), colors: ['#FFC94D', '#FF8A3D'] },
  { icon: 'calculator', label: 'Tools', go: () => router.push('/tools'), colors: ['#FF5C8A', '#D4204A'] },
];

const PRODUCTS: { icon: IconName; label: string; href: Href; color: string; tag?: string }[] = [
  { icon: 'layers', label: 'F&O', href: '/options/NIFTY', color: '#FF8A3D', tag: 'LIVE' },
  { icon: 'pie-chart', label: 'Mutual funds', href: '/mf', color: '#16E08A' },
  { icon: 'rocket', label: 'IPO', href: '/ipo', color: '#FF5C8A', tag: 'OPEN' },
  { icon: 'alarm', label: 'GTT', href: '/gtt', color: '#00D4FF' },
  { icon: 'funnel', label: 'Screener', href: '/screener', color: '#7C5CFF' },
  { icon: 'git-branch', label: 'Strategies', href: '/strategy', color: '#A78BFA' },
  { icon: 'document-text', label: 'Reports', href: '/reports', color: '#FFC94D' },
  { icon: 'id-card', label: 'KYC', href: '/kyc', color: '#9AA3B8' },
];

type Range = '1D' | '1W' | '1M' | '1Y';

export default function Home() {
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const holdings = useApp((s) => s.holdings);
  const cash = useApp((s) => s.cash);
  const products = useProducts();
  const equityHist = useApp((s) => s.equity);
  const watchlist = useApp((s) => s.watchlist);
  const hide = useApp((s) => s.settings.hideBalances);
  const name = useApp((s) => s.settings.name);
  const unread = useApp((s) => s.notifications.filter((n) => !n.read).length);
  const updateSettings = useApp((s) => s.updateSettings);
  const [range, setRange] = useState<Range>('1D');

  const pf = computePortfolio(holdings, prices, open, cash, products.total);

  // Portfolio performance curve: synthetic history anchored to live equity + real snapshots for 1D.
  const lastTick = usePrices((s) => s.lastTick);
  const tick = Math.floor(lastTick / 10000);
  const curve: Candle[] = useMemo(() => {
    const tf = range === '1D' ? '1D' : range === '1W' ? '1W' : range === '1M' ? '1M' : '1Y';
    const base = generateCandles('PORTFOLIO', tf, pf.equity);
    if (range === '1D' && equityHist.length > 3) {
      const live = equityHist.slice(-30).map((e) => ({ t: e.t, o: e.v, h: e.v, l: e.v, c: e.v, v: 1 }));
      return [...base.slice(0, base.length - live.length), ...live];
    }
    return base;
    // re-anchor every ~10s rather than every tick so the chart doesn't jitter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, tick]);

  const movers = useMemo(
    () =>
      ASSETS.filter((a) => a.cls !== 'forex')
        .map((a) => ({ s: a.symbol, c: ((prices[a.symbol] - open[a.symbol]) / open[a.symbol]) * 100 }))
        .sort((a, b) => Math.abs(b.c) - Math.abs(a.c))
        .slice(0, 8),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tick],
  );

  const mask = (s: string) => (hide ? '••••••' : s);
  const hour = new Date().getHours();

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Txt v="small">{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'},</Txt>
          <Txt v="h2">{name} 👋</Txt>
        </View>
        <Row>
          <IconBtn name="search" onPress={() => router.push('/markets')} />
          <IconBtn name="notifications-outline" badge={unread} onPress={() => router.push('/notifications')} />
        </Row>
      </Row>

      <TiltCard colors={['#5B3BE0', '#2A1B6B', '#0E1A3A']} height={200}>
        <View style={styles.cardIn}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={6}>
              <LiveDot />
              <Txt v="label" color="rgba(255,255,255,0.8)">
                Total equity · Paper account
              </Txt>
            </Row>
            <Press3D onPress={() => updateSettings({ hideBalances: !hide })} hitSlop={10}>
              <Ionicons name={hide ? 'eye-off' : 'eye'} size={18} color="rgba(255,255,255,0.8)" />
            </Press3D>
          </Row>
          {hide ? <Txt v="numXl">••••••</Txt> : <AnimatedNumber value={pf.equity} format={(n) => fmt.usd(n, 2)} v="numXl" flash={false} />}
          <Row>
            <ChangePill pct={pf.dayPct} />
            <Txt v="label" color={pf.dayPnl >= 0 ? C.up : C.down}>
              {mask(fmt.signedUsd(pf.dayPnl))} today
            </Txt>
          </Row>
          <Row style={{ marginTop: 'auto', justifyContent: 'space-between' }}>
            <View>
              <Txt v="tiny" color="rgba(255,255,255,0.6)">
                INVESTED
              </Txt>
              <Txt v="num">{mask(fmt.usd(pf.value))}</Txt>
            </View>
            <View>
              <Txt v="tiny" color="rgba(255,255,255,0.6)">
                CASH
              </Txt>
              <Txt v="num">{mask(fmt.usd(cash))}</Txt>
            </View>
            <View>
              <Txt v="tiny" color="rgba(255,255,255,0.6)">
                TOTAL P&L
              </Txt>
              <Txt v="num" color={pf.pnl >= 0 ? C.up : C.down}>
                {mask(fmt.signedUsd(pf.pnl))}
              </Txt>
            </View>
          </Row>
        </View>
      </TiltCard>

      <View style={styles.actions}>
        {ACTIONS.map((a, i) => (
          <Animated.View key={a.label} entering={FadeInDown.delay(120 + i * 60).springify()} style={{ flex: 1 }}>
            <Press3D onPress={a.go} depth={1.6} style={{ alignItems: 'center', gap: 6 }}>
              <View style={[styles.action, { backgroundColor: a.colors[0] + '22', borderColor: a.colors[0] + '55' }]}>
                <Ionicons name={a.icon} size={22} color={a.colors[0]} />
              </View>
              <Txt v="small" color={C.text}>
                {a.label}
              </Txt>
            </Press3D>
          </Animated.View>
        ))}
      </View>

      <SectionTitle title="Invest & trade" />
      <View style={styles.grid}>
        {PRODUCTS.map((p, i) => (
          <Animated.View key={p.label} entering={FadeInDown.delay(160 + i * 40).springify()} style={{ width: '25%', padding: 4 }}>
            <Press3D onPress={() => router.push(p.href)} depth={1.4} style={styles.prod}>
              <View style={[styles.prodIcon, { backgroundColor: p.color + '1F' }]}>
                <Ionicons name={p.icon} size={20} color={p.color} />
              </View>
              <Txt v="tiny" color={C.text} numberOfLines={1}>
                {p.label}
              </Txt>
              {p.tag ? (
                <View style={[styles.tag, { backgroundColor: p.color }]}>
                  <Txt style={{ fontSize: 7, fontWeight: '900', color: C.bg }}>{p.tag}</Txt>
                </View>
              ) : null}
            </Press3D>
          </Animated.View>
        ))}
      </View>

      {products.total !== 0 || products.mfValue > 0 ? (
        <Card delay={180}>
          <Txt v="h3" style={{ marginBottom: S.sm }}>
            Across products
          </Txt>
          <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
            <Stat label="Stocks & crypto" value={mask(fmt.usd(pf.value))} />
            <Stat label="Mutual funds" value={mask(fmt.usd(products.mfValue))} color={products.mfValue >= products.mfInvested ? C.up : C.down} />
            <Stat label="F&O P&L" value={mask(fmt.signedUsd(products.fnoPnl))} color={products.fnoPnl >= 0 ? C.up : C.down} />
            <Stat label="IPO blocked" value={mask(fmt.usd(products.ipoBlocked))} color={C.gold} />
          </Row>
        </Card>
      ) : null}

      <TickerTape symbols={['SPX', 'NDX', 'DJI', 'NIFTY', 'BANKNIFTY', 'SENSEX', 'BTC', 'ETH', 'XAU', 'EURUSD', 'WTI']} />

      <Card delay={150}>
        <Row style={{ justifyContent: 'space-between', marginBottom: S.sm }}>
          <Txt v="h3">Performance</Txt>
          <View style={{ width: 190 }}>
            <Segmented options={['1D', '1W', '1M', '1Y'] as const} value={range} onChange={setRange} small />
          </View>
        </Row>
        <PriceChart candles={curve} type="area" height={150} animKey={range} color={C.accent2} showLastPrice={false} />
      </Card>

      <SectionTitle title="Watchlist" action="Edit" onAction={() => router.push('/markets')} />
      <View style={{ gap: S.sm }}>
        {watchlist.slice(0, 6).map((s, i) => (
          <AssetRow key={s} symbol={s} index={i} />
        ))}
      </View>

      <SectionTitle title="Top movers" />
      <Animated.ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.md }} style={{ marginHorizontal: -S.lg }}>
        <View style={{ width: S.lg - S.md }} />
        {movers.map((m, i) => (
          <Animated.View key={m.s} entering={FadeInRight.delay(i * 60).springify()}>
            <Press3D onPress={() => router.push(`/asset/${m.s}`)} depth={1.5} style={[styles.mover, { borderColor: (m.c >= 0 ? C.up : C.down) + '44' }]}>
              <AssetLogo symbol={m.s} size={34} />
              <Txt v="title">{m.s}</Txt>
              <Txt v="small">{fmt.price(prices[m.s])}</Txt>
              <ChangePill pct={m.c} size="sm" />
            </Press3D>
          </Animated.View>
        ))}
        <View style={{ width: S.lg - S.md }} />
      </Animated.ScrollView>

      <SectionTitle title="Market heatmap" action="All markets" onAction={() => router.push('/markets')} />
      <Heatmap height={260} />

      <SectionTitle title="Latest news" action="See all" onAction={() => router.push('/news')} />
      <View style={{ gap: S.sm }}>
        {NEWS.slice(0, 3).map((n, i) => (
          <Animated.View key={n.id} entering={FadeInDown.delay(i * 70)}>
            <Press3D onPress={() => router.push('/news')} style={styles.news}>
              <View style={[styles.sent, { backgroundColor: n.sentiment === 'bullish' ? C.up : n.sentiment === 'bearish' ? C.down : C.text3 }]} />
              <View style={{ flex: 1, gap: 4 }}>
                <Txt v="title" numberOfLines={2}>
                  {n.title}
                </Txt>
                <Txt v="small">
                  {n.source} · {n.minsAgo}m ago · {n.symbols.slice(0, 3).join(', ')}
                </Txt>
              </View>
            </Press3D>
          </Animated.View>
        ))}
      </View>

      <Press3D onPress={() => router.push('/ai')}>
        <Card style={{ overflow: 'hidden' }} glow>
          <Row>
            <View style={styles.aiIcon}>
              <Ionicons name="sparkles" size={22} color={C.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="title">Ask TradeX AI</Txt>
              <Txt v="small">Analyse any asset, scan signals or review your risk.</Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.text2} />
          </Row>
        </Card>
      </Press3D>
      <Txt v="tiny" style={{ textAlign: 'center' }}>
        Simulated market data · Paper trading only
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardIn: { flex: 1, padding: S.xl, gap: S.sm },
  actions: { flexDirection: 'row', gap: S.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  prod: { alignItems: 'center', gap: 6, paddingVertical: S.md, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  prodIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  tag: { position: 'absolute', top: 6, right: 6, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4 },
  action: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  mover: { width: 116, padding: S.md, gap: 6, borderRadius: 18, backgroundColor: C.card, borderWidth: 1 },
  news: { flexDirection: 'row', gap: S.md, padding: S.md, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  sent: { width: 4, borderRadius: 2 },
  aiIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});
