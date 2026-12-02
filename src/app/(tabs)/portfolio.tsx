import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import { Donut } from '@/components/charts/mini';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { AssetLogo, Card, ChangePill, Empty, GradientButton, Header, IconBtn, Row, Screen, Stat } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { ASSET_MAP, CLASS_LABEL, type AssetClass } from '@/data/assets';
import { portfolioHealth } from '@/lib/ai';
import { haptic } from '@/lib/haptics';
import { computePortfolio, useApp, type Order } from '@/store/app';
import { useProducts } from '@/store/products';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, R, S, fmt } from '@/theme';

const CLASS_COLOR: Record<AssetClass | 'cash', string> = {
  stock: '#7C5CFF',
  crypto: '#F7931A',
  etf: '#00D4FF',
  commodity: '#FFC94D',
  forex: '#16E08A',
  index: '#FF5C8A',
  cash: '#5E6780',
};

function Position({ row, equity }: { row: ReturnType<typeof computePortfolio>['rows'][number]; equity: number }) {
  const [open, setOpen] = useState(false);
  const [sl, setSl] = useState(row.sl ? String(row.sl) : '');
  const [tp, setTp] = useState(row.tp ? String(row.tp) : '');
  const setProtection = useApp((s) => s.setProtection);
  const closePosition = useApp((s) => s.closePosition);
  const up = row.pnl >= 0;
  return (
    <Animated.View layout={LinearTransition.springify().damping(16)} style={styles.pos}>
      <Press3D onPress={() => setOpen((o) => !o)} depth={0.6}>
        <Row gap={S.md}>
          <AssetLogo symbol={row.symbol} />
          <View style={{ flex: 1, gap: 2 }}>
            <Row gap={6}>
              <Txt v="title">{row.symbol}</Txt>
              {row.sl ? <Ionicons name="shield-checkmark" size={13} color={C.up} /> : null}
            </Row>
            <Txt v="small">
              {fmt.qty(row.qty)} @ {fmt.price(row.avg)} · {((row.value / equity) * 100).toFixed(1)}%
            </Txt>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 3 }}>
            <AnimatedNumber value={row.value} format={(n) => fmt.usd(n, 2)} />
            <Txt v="small" color={up ? C.up : C.down} style={{ fontWeight: '700' }}>
              {fmt.signedUsd(row.pnl)} ({fmt.pct(row.pnlPct)})
            </Txt>
          </View>
        </Row>
      </Press3D>
      {open && (
        <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)} style={{ gap: S.md, marginTop: S.md }}>
          <View style={styles.divider} />
          <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
            <Stat label="Last price" value={fmt.price(row.price)} />
            <Stat label="Cost basis" value={fmt.usd(row.qty * row.avg)} />
          </Row>
          <Row>
            <View style={{ flex: 1 }}>
              <Txt v="tiny">STOP-LOSS</Txt>
              <TextInput value={sl} onChangeText={setSl} keyboardType="decimal-pad" placeholder={fmt.price(row.price * 0.95)} placeholderTextColor={C.text3} style={styles.mini} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="tiny">TAKE-PROFIT</Txt>
              <TextInput value={tp} onChangeText={setTp} keyboardType="decimal-pad" placeholder={fmt.price(row.price * 1.1)} placeholderTextColor={C.text3} style={styles.mini} />
            </View>
          </Row>
          <Row>
            <Press3D
              style={[styles.smallBtn, { backgroundColor: C.accentDim }]}
              onPress={() => {
                const s = parseFloat(sl) || undefined;
                const t = parseFloat(tp) || undefined;
                if (s && s >= row.price) return toast({ kind: 'error', title: 'Stop-loss must be below the current price' });
                if (t && t <= row.price) return toast({ kind: 'error', title: 'Take-profit must be above the current price' });
                setProtection(row.symbol, s, t);
                haptic.success();
                toast({ kind: 'success', title: 'Protection saved', body: `${row.symbol} SL ${s ? fmt.price(s) : '-'} · TP ${t ? fmt.price(t) : '-'}` });
              }}>
              <Txt v="label" color={C.accent}>
                Save SL/TP
              </Txt>
            </Press3D>
            <Press3D style={[styles.smallBtn, { backgroundColor: C.upDim }]} onPress={() => router.push(`/trade/${row.symbol}`)}>
              <Txt v="label" color={C.up}>
                Trade
              </Txt>
            </Press3D>
            <Press3D
              style={[styles.smallBtn, { backgroundColor: C.downDim }]}
              feedback="medium"
              onPress={() => {
                const r = closePosition(row.symbol, row.price);
                toast({ kind: r.ok ? 'success' : 'error', title: r.ok ? 'Position closed' : 'Could not close', body: r.msg });
              }}>
              <Txt v="label" color={C.down}>
                Close
              </Txt>
            </Press3D>
          </Row>
        </Animated.View>
      )}
    </Animated.View>
  );
}

function OrderRow({ o, i }: { o: Order; i: number }) {
  const cancel = useApp((s) => s.cancelOrder);
  const statusColor = o.status === 'filled' ? C.up : o.status === 'open' ? C.accent2 : o.status === 'rejected' ? C.down : C.text3;
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(i, 10) * 40)} layout={LinearTransition} style={styles.order}>
      <View style={[styles.side, { backgroundColor: o.side === 'buy' ? C.upDim : C.downDim }]}>
        <Txt v="tiny" color={o.side === 'buy' ? C.up : C.down}>
          {o.side.toUpperCase()}
        </Txt>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="title">
          {o.symbol} · {o.type}
        </Txt>
        <Txt v="small">
          {fmt.qty(o.qty)} @ {fmt.price(o.fillPrice ?? o.limitPrice ?? o.stopPrice ?? 0)} · {fmt.time(o.filledAt ?? o.createdAt)}
        </Txt>
      </View>
      {o.status === 'open' ? (
        <Press3D onPress={() => cancel(o.id)} style={[styles.smallBtn, { flex: 0, backgroundColor: C.downDim, paddingHorizontal: 12 }]}>
          <Txt v="label" color={C.down}>
            Cancel
          </Txt>
        </Press3D>
      ) : (
        <Txt v="tiny" color={statusColor}>
          {o.status.toUpperCase()}
        </Txt>
      )}
    </Animated.View>
  );
}

export default function Portfolio() {
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const holdings = useApp((s) => s.holdings);
  const cash = useApp((s) => s.cash);
  const products = useProducts();
  const orders = useApp((s) => s.orders);
  const txns = useApp((s) => s.txns);
  const realized = useApp((s) => s.realized);
  const [tab, setTab] = useState<'positions' | 'orders' | 'history'>('positions');
  const [by, setBy] = useState<'class' | 'asset'>('class');

  const pf = computePortfolio(holdings, prices, open, cash, products.total);
  const health = useMemo(() => portfolioHealth(), [holdings, cash]); // eslint-disable-line react-hooks/exhaustive-deps

  const eqBucket = Math.floor(pf.equity / 500);
  const alloc = useMemo(() => {
    if (by === 'asset') {
      return [...pf.rows.map((r) => ({ label: r.symbol, value: r.value, color: ASSET_MAP[r.symbol]?.color ?? C.accent })), { label: 'Cash', value: cash, color: CLASS_COLOR.cash }];
    }
    const m: Record<string, number> = {};
    for (const r of pf.rows) {
      const k = ASSET_MAP[r.symbol]?.cls ?? 'stock';
      m[k] = (m[k] ?? 0) + r.value;
    }
    return [...Object.entries(m).map(([k, v]) => ({ label: CLASS_LABEL[k as AssetClass], value: v, color: CLASS_COLOR[k as AssetClass] })), { label: 'Cash', value: cash, color: CLASS_COLOR.cash }];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [by, holdings, cash, eqBucket]);

  const openOrders = orders.filter((o) => o.status === 'open');

  return (
    <Screen>
      <Header title="Portfolio" subtitle="Paper trading account" right={<IconBtn name="wallet-outline" onPress={() => router.push('/funds')} />} />

      <Card delay={50}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ gap: 4 }}>
            <Txt v="label">Total equity</Txt>
            <AnimatedNumber value={pf.equity} format={(n) => fmt.usd(n, 2)} v="numLg" />
            <Row>
              <ChangePill pct={pf.pnlPct} />
              <Txt v="small">all time</Txt>
            </Row>
          </View>
          <View style={{ width: 130 }}>
            <Segmented options={['class', 'asset'] as const} value={by} onChange={setBy} labels={{ class: 'Class', asset: 'Asset' }} small />
          </View>
        </Row>
        <Row style={{ marginTop: S.lg, gap: S.lg }}>
          <Donut
            data={alloc}
            size={150}
            stroke={16}
            center={
              <View style={{ alignItems: 'center' }}>
                <Txt v="tiny">INVESTED</Txt>
                <Txt v="title">{fmt.compact(pf.value)}</Txt>
              </View>
            }
          />
          <View style={{ flex: 1, gap: 6 }}>
            {alloc
              .filter((a) => a.value > 0)
              .sort((a, b) => b.value - a.value)
              .slice(0, 7)
              .map((a) => (
                <Row key={a.label} gap={6}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: a.color }} />
                  <Txt v="small" style={{ flex: 1 }} numberOfLines={1}>
                    {a.label}
                  </Txt>
                  <Txt v="small" color={C.text}>
                    {((a.value / pf.equity) * 100).toFixed(1)}%
                  </Txt>
                </Row>
              ))}
          </View>
        </Row>
        <View style={[styles.divider, { marginVertical: S.lg }]} />
        <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
          <Stat label="Unrealised P&L" value={fmt.signedUsd(pf.pnl)} color={pf.pnl >= 0 ? C.up : C.down} />
          <Stat label="Realised P&L" value={fmt.signedUsd(realized)} color={realized >= 0 ? C.up : C.down} />
          <Stat label="Today" value={fmt.signedUsd(pf.dayPnl)} color={pf.dayPnl >= 0 ? C.up : C.down} />
          <Stat label="Buying power" value={fmt.usd(cash)} />
        </Row>
      </Card>

      <Press3D onPress={() => router.push({ pathname: '/ai', params: { q: 'Review my portfolio risk and suggest improvements' } })}>
        <Card delay={120} glow>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <Ionicons name="sparkles" size={18} color={C.accent} />
              <Txt v="title">AI portfolio health</Txt>
            </Row>
            <Txt v="numLg" color={health.score >= 75 ? C.up : health.score >= 50 ? C.gold : C.down}>
              {health.score}
              <Txt v="small">/100</Txt>
            </Txt>
          </Row>
          <View style={styles.healthBar}>
            <Animated.View entering={FadeIn.delay(300)} style={[styles.healthFill, { width: `${health.score}%`, backgroundColor: health.score >= 75 ? C.up : health.score >= 50 ? C.gold : C.down }]} />
          </View>
          {health.tips.slice(0, 2).map((t) => (
            <Txt key={t} v="small" style={{ marginTop: 4 }}>
              • {t}
            </Txt>
          ))}
          <Txt v="label" color={C.accent2} style={{ marginTop: S.sm }}>
            Get a full AI review →
          </Txt>
        </Card>
      </Press3D>

      <Segmented
        options={['positions', 'orders', 'history'] as const}
        value={tab}
        onChange={setTab}
        labels={{ positions: `Positions (${pf.rows.length})`, orders: `Orders (${openOrders.length})`, history: 'History' }}
      />

      {tab === 'positions' &&
        (pf.rows.length ? (
          <View style={{ gap: S.sm }}>
            {pf.rows.map((r) => (
              <Position key={r.symbol} row={r} equity={pf.equity} />
            ))}
            <Txt v="tiny" style={{ textAlign: 'center' }}>
              Tap a position to set stop-loss / take-profit or close it
            </Txt>
          </View>
        ) : (
          <Empty icon="pie-chart-outline" title="No positions yet" body="Buy your first asset to start building your portfolio." action="Explore markets" onAction={() => router.push('/markets')} />
        ))}

      {tab === 'orders' && (
        <View style={{ gap: S.sm }}>
          {orders.length ? orders.slice(0, 50).map((o, i) => <OrderRow key={o.id} o={o} i={i} />) : <Empty icon="receipt-outline" title="No orders" body="Market, limit and stop orders you place will show up here." />}
        </View>
      )}

      {tab === 'history' && (
        <View style={{ gap: S.sm }}>
          {txns.slice(0, 60).map((t, i) => (
            <Animated.View key={t.id} entering={FadeInDown.delay(Math.min(i, 10) * 35)} style={styles.order}>
              <View style={[styles.side, { backgroundColor: t.amount >= 0 ? C.upDim : C.downDim }]}>
                <Ionicons
                  name={t.kind === 'deposit' ? 'arrow-down' : t.kind === 'withdraw' ? 'arrow-up' : t.kind === 'sip' ? 'repeat' : t.kind === 'buy' ? 'cart' : 'cash'}
                  size={14}
                  color={t.amount >= 0 ? C.up : C.down}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Txt v="title">
                  {t.kind.toUpperCase()} {t.symbol ?? ''}
                </Txt>
                <Txt v="small">
                  {t.qty ? `${fmt.qty(t.qty)} @ ${fmt.price(t.price ?? 0)} · ` : ''}
                  {fmt.time(t.t)}
                </Txt>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Txt v="num" color={t.amount >= 0 ? C.up : C.text}>
                  {fmt.signedUsd(t.amount)}
                </Txt>
                {t.pnl != null && (
                  <Txt v="tiny" color={t.pnl >= 0 ? C.up : C.down}>
                    P&L {fmt.signedUsd(t.pnl)}
                  </Txt>
                )}
              </View>
            </Animated.View>
          ))}
        </View>
      )}

      <GradientButton title="Place a new trade" icon="flash" onPress={() => router.push('/markets')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pos: { backgroundColor: C.card, borderRadius: R.md, padding: S.md, borderWidth: 1, borderColor: C.border },
  divider: { height: 1, backgroundColor: C.border },
  mini: { marginTop: 4, height: 40, borderRadius: 10, backgroundColor: C.bg2, borderWidth: 1, borderColor: C.border, color: C.text, paddingHorizontal: 10, fontWeight: '600' },
  smallBtn: { flex: 1, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  order: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.border },
  side: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  healthBar: { height: 8, borderRadius: 4, backgroundColor: C.card2, marginTop: S.md, overflow: 'hidden' },
  healthFill: { height: '100%', borderRadius: 4 },
});
