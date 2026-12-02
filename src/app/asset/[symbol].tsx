import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DepthChart, MacdPane, RsiPane } from '@/components/charts/mini';
import { PriceChart, type ChartType, type Overlays } from '@/components/charts/PriceChart';
import { OrderBookView } from '@/components/market';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { LiveDot, ScoreBar } from '@/components/ui/fx';
import { AssetLogo, Card, ChangePill, Chip, Empty, Field, GradientButton, IconBtn, Row, Stat } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { ASSET_MAP, CLASS_LABEL, NEWS } from '@/data/assets';
import { UNDER_MAP } from '@/lib/options';
import { haptic } from '@/lib/haptics';
import { analyze, generateCandles, orderBook, TIMEFRAMES, type Candle, type Timeframe } from '@/lib/market';
import { useApp } from '@/store/app';
import { useChange, usePrice, usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, G, R, S, fmt } from '@/theme';

type Ind = keyof Overlays | 'rsi' | 'macd';
const INDS: { k: Ind; label: string }[] = [
  { k: 'volume', label: 'Volume' },
  { k: 'sma', label: 'SMA 20' },
  { k: 'ema', label: 'EMA 9' },
  { k: 'bb', label: 'Bollinger' },
  { k: 'vwap', label: 'VWAP' },
  { k: 'rsi', label: 'RSI' },
  { k: 'macd', label: 'MACD' },
];

export default function AssetScreen() {
  const { symbol: raw } = useLocalSearchParams<{ symbol: string }>();
  const symbol = String(raw ?? '').toUpperCase();
  const a = ASSET_MAP[symbol];
  const ins = useSafeAreaInsets();
  const price = usePrice(symbol);
  const chg = useChange(symbol);
  const dayOpen = usePrices((s) => s.open[symbol]);
  const dayHigh = usePrices((s) => s.high[symbol]);
  const dayLow = usePrices((s) => s.low[symbol]);
  const watch = useApp((s) => s.watchlist.includes(symbol));
  const toggleWatch = useApp((s) => s.toggleWatch);
  const holding = useApp((s) => s.holdings[symbol]);
  const addAlert = useApp((s) => s.addAlert);
  const alerts = useApp((s) => s.alerts.filter((x) => x.symbol === symbol && x.active).length);

  const [tf, setTf] = useState<Timeframe>('1D');
  const [type, setType] = useState<ChartType>('area');
  const [ind, setInd] = useState<Record<Ind, boolean>>({ volume: true, sma: false, ema: false, bb: false, vwap: false, rsi: false, macd: false });
  const [scrub, setScrub] = useState<Candle | null>(null);
  const [book, setBook] = useState<'book' | 'depth'>('book');
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertPx, setAlertPx] = useState('');

  // Base history is generated once per symbol/timeframe; the last bar tracks the live price.
  const base = useMemo(() => (a ? generateCandles(symbol, tf, usePrices.getState().prices[symbol]) : []), [symbol, tf, a]);
  const candles = useMemo(() => {
    if (!base.length) return base;
    const last = base[base.length - 1];
    return [...base.slice(0, -1), { ...last, c: price, h: Math.max(last.h, price), l: Math.min(last.l, price) }];
  }, [base, price]);
  const sig = useMemo(() => analyze(candles), [base]); // eslint-disable-line react-hooks/exhaustive-deps
  const pxKey = Math.round(price * 100);
  const ob = useMemo(() => orderBook(price, 14), [pxKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!a) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 40 }}>
        <Empty icon="help-circle-outline" title="Asset not found" body={`No instrument named "${symbol}".`} action="Back to markets" onAction={() => router.replace('/markets')} />
      </View>
    );
  }

  const first = candles[0]?.o ?? price;
  const shown = scrub ? scrub.c : price;
  const tfChg = scrub ? ((scrub.c - first) / first) * 100 : tf === '1D' ? chg : ((price - first) / first) * 100;
  const news = NEWS.filter((n) => n.symbols.includes(symbol));
  const posPnl = holding ? (price - holding.avg) * holding.qty : 0;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={[a.color + '33', C.bg]} style={styles.glow} />
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + S.sm, paddingHorizontal: S.lg, paddingBottom: ins.bottom + 120, gap: S.lg }} showsVerticalScrollIndicator={false}>
        <Row style={{ justifyContent: 'space-between' }}>
          <IconBtn name="chevron-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <Row>
            <IconBtn name={alerts ? 'notifications' : 'notifications-outline'} color={alerts ? C.gold : C.text} onPress={() => setAlertOpen((v) => !v)} />
            <IconBtn
              name={watch ? 'star' : 'star-outline'}
              color={watch ? C.gold : C.text}
              onPress={() => {
                toggleWatch(symbol);
                haptic.success();
                toast({ kind: 'info', title: watch ? 'Removed from watchlist' : 'Added to watchlist', body: symbol });
              }}
            />
          </Row>
        </Row>

        <Animated.View entering={FadeInDown.springify()} style={{ gap: S.sm }}>
          <Row gap={S.md}>
            <AssetLogo symbol={symbol} size={48} />
            <View style={{ flex: 1 }}>
              <Txt v="h2">{symbol}</Txt>
              <Txt v="small">
                {a.name} · {CLASS_LABEL[a.cls]}
              </Txt>
            </View>
            <Row gap={5}>
              <LiveDot />
              <Txt v="tiny" color={C.up}>
                LIVE
              </Txt>
            </Row>
          </Row>
          <AnimatedNumber value={shown} format={(n) => (a.cls === 'forex' ? n.toFixed(4) : fmt.usd(n))} v="numXl" flash={!scrub} duration={scrub ? 0 : 450} />
          <Row>
            <ChangePill pct={tfChg} />
            <Txt v="small">{scrub ? new Date(scrub.t).toLocaleString() : tf === '1D' ? 'Today' : `Past ${tf}`}</Txt>
          </Row>
        </Animated.View>

        {alertOpen && (
          <Animated.View entering={FadeIn} layout={LinearTransition}>
            <Card>
              <Txt v="title" style={{ marginBottom: S.sm }}>
                Create price alert
              </Txt>
              <Field value={alertPx} onChangeText={setAlertPx} keyboardType="decimal-pad" placeholder={fmt.price(price * 1.05)} suffix="USD" />
              <Row style={{ marginTop: S.md }}>
                {(['above', 'below'] as const).map((cond) => (
                  <GradientButton
                    key={cond}
                    title={`Alert ${cond}`}
                    icon={cond === 'above' ? 'trending-up' : 'trending-down'}
                    colors={cond === 'above' ? G.up : G.down}
                    style={{ flex: 1 }}
                    onPress={() => {
                      const v = parseFloat(alertPx);
                      if (!(v > 0)) return toast({ kind: 'error', title: 'Enter a valid price' });
                      if ((cond === 'above' && v <= price) || (cond === 'below' && v >= price)) return toast({ kind: 'error', title: `Price must be ${cond} the current ${fmt.price(price)}` });
                      addAlert(symbol, cond, v);
                      setAlertOpen(false);
                      setAlertPx('');
                      toast({ kind: 'success', title: 'Alert created', body: `${symbol} ${cond} ${fmt.price(v)}` });
                    }}
                  />
                ))}
              </Row>
            </Card>
          </Animated.View>
        )}

        <Card style={{ paddingHorizontal: S.md }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: S.md }}>
            <Row gap={4}>
              {(
                [
                  ['area', 'analytics'],
                  ['line', 'pulse'],
                  ['candle', 'bar-chart'],
                ] as const
              ).map(([t, icon]) => (
                <Press3D key={t} onPress={() => setType(t)} style={[styles.typeBtn, type === t && { backgroundColor: C.accentDim, borderColor: C.accent }]}>
                  <Ionicons name={icon} size={16} color={type === t ? C.accent : C.text2} />
                </Press3D>
              ))}
            </Row>
            <Txt v="tiny">Drag on chart to inspect</Txt>
          </Row>
          <PriceChart candles={candles} type={type} overlays={ind} height={270} animKey={symbol + tf} onScrub={(c) => setScrub(c)} />
          {ind.rsi && (
            <Animated.View entering={FadeInDown} style={{ marginTop: S.md }}>
              <RsiPane candles={candles} />
            </Animated.View>
          )}
          {ind.macd && (
            <Animated.View entering={FadeInDown} style={{ marginTop: S.md }}>
              <MacdPane candles={candles} />
            </Animated.View>
          )}
          <View style={{ marginTop: S.md }}>
            <Segmented options={TIMEFRAMES} value={tf} onChange={setTf} small />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: S.md }}>
            {INDS.map((x) => (
              <Chip key={x.k} label={x.label} active={ind[x.k]} onPress={() => setInd((p) => ({ ...p, [x.k]: !p[x.k] }))} />
            ))}
          </ScrollView>
        </Card>

        {holding && (
          <Card delay={60} style={{ borderColor: (posPnl >= 0 ? C.up : C.down) + '55' }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="h3">Your position</Txt>
              <Txt v="num" color={posPnl >= 0 ? C.up : C.down}>
                {fmt.signedUsd(posPnl)} ({fmt.pct(((price - holding.avg) / holding.avg) * 100)})
              </Txt>
            </Row>
            <Row style={{ marginTop: S.md, flexWrap: 'wrap', rowGap: S.md }}>
              <Stat label="Quantity" value={fmt.qty(holding.qty)} />
              <Stat label="Avg price" value={fmt.price(holding.avg)} />
              <Stat label="Value" value={fmt.usd(holding.qty * price)} />
              <Stat label="SL / TP" value={`${holding.sl ? fmt.price(holding.sl) : '-'} / ${holding.tp ? fmt.price(holding.tp) : '-'}`} />
            </Row>
          </Card>
        )}

        <Card delay={100} glow>
          <Row style={{ justifyContent: 'space-between', marginBottom: S.md }}>
            <Row>
              <Ionicons name="sparkles" size={18} color={C.accent} />
              <Txt v="h3">AI insight</Txt>
            </Row>
            <View style={[styles.sigTag, { backgroundColor: sig.score >= 15 ? C.upDim : sig.score <= -15 ? C.downDim : C.card2 }]}>
              <Txt v="label" color={sig.score >= 15 ? C.up : sig.score <= -15 ? C.down : C.text2}>
                {sig.label}
              </Txt>
            </View>
          </Row>
          <ScoreBar score={sig.score} />
          <View style={{ gap: 6, marginTop: S.md }}>
            {sig.reasons.slice(0, 4).map((r) => (
              <Row key={r.text} style={{ alignItems: 'flex-start' }}>
                <Ionicons name={r.weight >= 0 ? 'arrow-up-circle' : 'arrow-down-circle'} size={16} color={r.weight >= 0 ? C.up : C.down} />
                <Txt v="small" color={C.text} style={{ flex: 1 }}>
                  {r.text}
                </Txt>
              </Row>
            ))}
          </View>
          <Row style={{ marginTop: S.md, flexWrap: 'wrap', rowGap: S.md }}>
            <Stat label="Support" value={fmt.price(sig.support)} color={C.up} />
            <Stat label="Resistance" value={fmt.price(sig.resistance)} color={C.down} />
            <Stat label="Volatility (ann.)" value={`${sig.volatility.toFixed(1)}%`} />
            <Stat label="Confidence" value={`${(sig.confidence * 100).toFixed(0)}%`} color={C.accent2} />
          </Row>
          <GradientButton
            title={`Ask AI about ${symbol}`}
            icon="chatbubbles"
            style={{ marginTop: S.lg }}
            onPress={() => router.push({ pathname: '/ai', params: { q: `Give me a full analysis of ${symbol} with entry, stop-loss and target.`, focus: symbol } })}
          />
        </Card>

        <Card delay={140}>
          <Row style={{ justifyContent: 'space-between', marginBottom: S.md }}>
            <Txt v="h3">Market depth</Txt>
            <View style={{ width: 150 }}>
              <Segmented options={['book', 'depth'] as const} value={book} onChange={setBook} labels={{ book: 'Book', depth: 'Depth' }} small />
            </View>
          </Row>
          {book === 'book' ? <OrderBookView symbol={symbol} /> : <DepthChart bids={ob.bids} asks={ob.asks} height={150} />}
        </Card>

        <Card delay={180}>
          <Txt v="h3" style={{ marginBottom: S.md }}>
            Statistics
          </Txt>
          <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
            <Stat label="Open" value={fmt.price(dayOpen)} />
            <Stat label="Day high" value={fmt.price(dayHigh)} />
            <Stat label="Day low" value={fmt.price(dayLow)} />
            <Stat label={`${tf} range`} value={`${fmt.price(Math.min(...candles.map((c) => c.l)))} - ${fmt.price(Math.max(...candles.map((c) => c.h)))}`} />
            <Stat label="Market cap" value={a.cap ? `$${fmt.compact(a.cap)}` : '-'} />
            <Stat label="Sector" value={a.sector} />
            <Stat label="RSI (14)" value={sig.rsi.toFixed(1)} />
            <Stat label="Trend" value={sig.trend} color={sig.trend === 'up' ? C.up : sig.trend === 'down' ? C.down : C.text2} />
          </Row>
          <View style={styles.divider} />
          <Txt v="title">About</Txt>
          <Txt v="small" style={{ marginTop: 4 }}>
            {a.about}
          </Txt>
        </Card>

        {news.length > 0 && (
          <Card delay={220}>
            <Txt v="h3" style={{ marginBottom: S.sm }}>
              News
            </Txt>
            {news.map((n) => (
              <Press3D key={n.id} onPress={() => router.push('/news')} style={{ paddingVertical: S.sm, gap: 3 }}>
                <Txt v="title">{n.title}</Txt>
                <Txt v="small" color={n.sentiment === 'bullish' ? C.up : n.sentiment === 'bearish' ? C.down : C.text2}>
                  {n.sentiment.toUpperCase()} · {n.source} · {n.minsAgo}m ago
                </Txt>
              </Press3D>
            ))}
          </Card>
        )}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: ins.bottom + S.md }]}>
        {UNDER_MAP[symbol] ? (
          <GradientButton title="Options" icon="layers" colors={G.gold} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/options/[symbol]', params: { symbol } })} />
        ) : null}
        <GradientButton title="Sell" icon="trending-down" colors={G.down} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/trade/[symbol]', params: { symbol, side: 'sell' } })} />
        <GradientButton title="Buy" icon="trending-up" colors={G.up} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/trade/[symbol]', params: { symbol, side: 'buy' } })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 380 },
  typeBtn: { width: 36, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  sigTag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: R.pill },
  divider: { height: 1, backgroundColor: C.border, marginVertical: S.md },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: S.md, paddingHorizontal: S.lg, paddingTop: S.md, backgroundColor: 'rgba(5,6,10,0.94)', borderTopWidth: 1, borderTopColor: C.border },
});
