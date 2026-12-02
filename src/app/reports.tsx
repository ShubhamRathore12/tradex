import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Donut } from '@/components/charts/mini';
import { Card, Empty, GradientButton, Header, Row, Screen, Stat } from '@/components/ui/kit';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { FEE_RATE, FNO_FEE_INR, useApp, type Txn } from '@/store/app';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, R, S, fmt } from '@/theme';

type Period = 'fy' | 'prev' | 'all';
const YEAR = 365 * 86400e3;

/** Indian financial year: 1 April - 31 March. */
function fyRange(now: number, back = 0) {
  const d = new Date(now);
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return { from: new Date(y - back, 3, 1).getTime(), to: new Date(y - back + 1, 3, 1).getTime(), label: `FY ${y - back}-${String(y - back + 1).slice(2)}` };
}

export default function Reports() {
  const txns = useApp((s) => s.txns);
  const now = usePrices((s) => s.lastTick);
  const fx = usePrices((s) => s.prices.USDINR);
  const [period, setPeriod] = useState<Period>('fy');
  const [tab, setTab] = useState<'pnl' | 'tax' | 'charges'>('pnl');

  const cur = fyRange(now);
  const prev = fyRange(now, 1);
  const range = period === 'fy' ? cur : period === 'prev' ? prev : { from: 0, to: Infinity, label: 'All time' };
  const inRange = txns.filter((t) => t.t >= range.from && t.t < range.to);
  const closed = inRange.filter((t) => t.pnl != null);

  const bySymbol = new Map<string, { pnl: number; trades: number }>();
  for (const t of closed) {
    const k = t.symbol ?? '-';
    const e = bySymbol.get(k) ?? { pnl: 0, trades: 0 };
    bySymbol.set(k, { pnl: e.pnl + (t.pnl ?? 0), trades: e.trades + 1 });
  }
  const symRows = [...bySymbol.entries()].sort((a, b) => b[1].pnl - a[1].pnl);
  const total = closed.reduce((s, t) => s + (t.pnl ?? 0), 0);
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0);
  const losses = closed.filter((t) => (t.pnl ?? 0) <= 0);

  // Tax (India, post-23 Jul 2024 rules for listed equity): STCG 20%, LTCG 12.5% above ₹1.25L; F&O = business income (slab)
  const isFno = (t: Txn) => t.kind === 'fno';
  const stcg = closed.filter((t) => !isFno(t) && (t.held ?? 0) < YEAR).reduce((s, t) => s + (t.pnl ?? 0), 0) * fx;
  const ltcg = closed.filter((t) => !isFno(t) && (t.held ?? 0) >= YEAR).reduce((s, t) => s + (t.pnl ?? 0), 0) * fx;
  const fnoInc = closed.filter(isFno).reduce((s, t) => s + (t.pnl ?? 0), 0) * fx;
  const stcgTax = Math.max(0, stcg) * 0.2;
  const ltcgTax = Math.max(0, ltcg - 125000) * 0.125;

  const equityTurnover = inRange.filter((t) => t.kind === 'buy' || t.kind === 'sell' || t.kind === 'sip').reduce((s, t) => s + Math.abs(t.amount), 0);
  const brokerage = equityTurnover * FEE_RATE;
  const fnoOrders = inRange.filter(isFno).length;
  const fnoCharges = (fnoOrders * FNO_FEE_INR) / fx;

  const exportCsv = async () => {
    const head = 'date,type,symbol,qty,price,amount_usd,pnl_usd,held_days';
    const lines = inRange.map((t) => [new Date(t.t).toISOString(), t.kind, t.symbol ?? '', t.qty ?? '', t.price ?? '', t.amount.toFixed(2), t.pnl?.toFixed(2) ?? '', t.held ? (t.held / 86400e3).toFixed(0) : ''].join(','));
    const csv = [head, ...lines].join('\n');
    try {
      await Share.share({ message: csv, title: `TradeX ${range.label} report` });
    } catch {
      toast({ kind: 'error', title: 'Could not open share sheet' });
    }
  };

  return (
    <Screen>
      <Header back title="Reports" subtitle={range.label} />
      <Segmented options={['fy', 'prev', 'all'] as const} value={period} onChange={setPeriod} labels={{ fy: cur.label, prev: prev.label, all: 'All time' }} small />
      <Segmented options={['pnl', 'tax', 'charges'] as const} value={tab} onChange={setTab} labels={{ pnl: 'P&L', tax: 'Tax P&L', charges: 'Charges' }} />

      {tab === 'pnl' ? (
        <>
          <Card glow>
            <Row style={{ alignItems: 'center', gap: S.lg }}>
              <Donut
                size={120}
                stroke={14}
                data={[
                  { label: 'win', value: Math.max(0.0001, wins.length), color: C.up },
                  { label: 'loss', value: Math.max(0.0001, losses.length), color: C.down },
                ]}
                center={
                  <Txt v="title" color={C.text}>
                    {closed.length ? `${((wins.length / closed.length) * 100).toFixed(0)}%` : '-'}
                  </Txt>
                }
              />
              <View style={{ flex: 1, gap: S.sm }}>
                <Stat label="Realised P&L" value={fmt.signedUsd(total)} color={total >= 0 ? C.up : C.down} />
                <Stat label="Closed trades" value={`${closed.length} (${wins.length}W / ${losses.length}L)`} />
              </View>
            </Row>
          </Card>
          {symRows.length === 0 ? <Empty icon="document-text" title="No closed trades in this period" body="Sell a position, exit an option or redeem a fund to see realised P&L here." /> : null}
          {symRows.map(([sym, v], i) => (
            <Animated.View key={sym} entering={FadeInDown.delay(i * 30)} style={styles.row}>
              <Txt v="title" style={{ flex: 1 }} numberOfLines={1}>
                {sym}
              </Txt>
              <Txt v="small">{v.trades} trades</Txt>
              <Txt v="num" color={v.pnl >= 0 ? C.up : C.down} style={{ width: 100, textAlign: 'right' }}>
                {fmt.signedUsd(v.pnl)}
              </Txt>
            </Animated.View>
          ))}
        </>
      ) : tab === 'tax' ? (
        <>
          <Card>
            <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
              <Stat label="STCG (<1 yr)" value={fmt.inr(stcg, 0)} color={stcg >= 0 ? C.up : C.down} />
              <Stat label="Tax @ 20%" value={fmt.inr(stcgTax, 0)} color={C.gold} />
              <Stat label="LTCG (≥1 yr)" value={fmt.inr(ltcg, 0)} color={ltcg >= 0 ? C.up : C.down} />
              <Stat label="Tax @ 12.5% > ₹1.25L" value={fmt.inr(ltcgTax, 0)} color={C.gold} />
              <Stat label="F&O (business income)" value={fmt.inr(fnoInc, 0)} color={fnoInc >= 0 ? C.up : C.down} />
              <Stat label="Est. equity tax" value={fmt.inr(stcgTax + ltcgTax, 0)} color={C.down} />
            </Row>
          </Card>
          <View style={styles.note}>
            <Ionicons name="information-circle" size={16} color={C.accent2} />
            <Txt v="small" style={{ flex: 1 }}>
              Estimate using Indian rates for listed equity (Budget 2024) converted at USD/INR {fx.toFixed(2)}. F&O is taxed at your slab rate; losses can be carried forward 8 years. Crypto and foreign assets have different rules. Not tax advice.
            </Txt>
          </View>
        </>
      ) : (
        <Card>
          <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
            <Stat label="Equity turnover" value={fmt.usd(equityTurnover)} />
            <Stat label="Brokerage (0.05%)" value={fmt.usd(brokerage)} color={C.gold} />
            <Stat label="F&O orders" value={String(fnoOrders)} />
            <Stat label={`F&O @ ₹${FNO_FEE_INR}/order`} value={fmt.usd(fnoCharges)} color={C.gold} />
            <Stat label="Total charges" value={fmt.usd(brokerage + fnoCharges)} color={C.down} />
            <Stat label="As % of P&L" value={total ? `${(((brokerage + fnoCharges) / Math.abs(total)) * 100).toFixed(1)}%` : '-'} />
          </Row>
        </Card>
      )}

      <GradientButton title="Export CSV" icon="download" onPress={exportCsv} />
      <Txt v="tiny" style={{ textAlign: 'center' }}>
        {inRange.length} transactions in {range.label}
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  note: { flexDirection: 'row', gap: S.sm, padding: S.md, borderRadius: R.md, backgroundColor: C.accentDim },
});
