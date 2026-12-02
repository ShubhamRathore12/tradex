import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PriceChart } from '@/components/charts/PriceChart';
import { Card, Empty, Field, GradientButton, Header, Row, Screen, Stat } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { KV, Sheet } from '@/components/ui/Sheet';
import { Txt } from '@/components/ui/Txt';
import { FUND_MAP, navAt, navSeries, sipFutureValue } from '@/data/funds';
import { haptic } from '@/lib/haptics';
import type { Candle } from '@/lib/market';
import { useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, G, R, S, fmt } from '@/theme';

const RANGES = { '1M': 30, '6M': 182, '1Y': 365, '3Y': 1095, '5Y': 1825 } as const;
type Range = keyof typeof RANGES;

export default function FundDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const f = FUND_MAP[id ?? ''];
  const now = usePrices((s) => s.lastTick);
  const fx = usePrices((s) => s.prices.USDINR);
  const holding = useApp((s) => s.mf[id ?? '']);
  const invest = useApp((s) => s.mfInvest);
  const redeem = useApp((s) => s.mfRedeem);
  const addSip = useApp((s) => s.addMfSip);
  const [range, setRange] = useState<Range>('1Y');
  const [sheet, setSheet] = useState<'lump' | 'sip' | 'redeem' | null>(null);
  const [amt, setAmt] = useState('5000');
  const [demo, setDemo] = useState<'minute' | 'monthly'>('monthly');
  const [calc, setCalc] = useState(5000);
  const [years, setYears] = useState<5 | 10 | 15>(10);
  const [frac, setFrac] = useState<'25' | '50' | '100'>('100');

  if (!f) return <Screen><Header back title="Fund" /><Empty icon="alert-circle" title="Fund not found" /></Screen>;

  const nav = navAt(f, now);
  const series = navSeries(f, now, RANGES[range], 90);
  const candles: Candle[] = series.map((v, i) => ({ t: now - (series.length - i) * 3600e3, o: v, h: v, l: v, c: v, v: 0 }));
  const chg = (series.at(-1)! / series[0] - 1) * 100;
  const fv = sipFutureValue(calc, f.r5, years);
  const investedCalc = calc * 12 * years;
  const value = holding ? holding.units * nav : 0;
  const amount = Number(amt) || 0;

  const submit = () => {
    if (sheet === 'redeem') {
      const r = redeem(f.id, Number(frac) / 100, fx);
      toast({ kind: r.ok ? 'success' : 'error', title: r.ok ? 'Redemption placed' : 'Cannot redeem', body: r.msg });
      if (r.ok) {
        haptic.success();
        setSheet(null);
      }
      return;
    }
    if (sheet === 'sip') {
      if (amount < f.minSip) return toast({ kind: 'error', title: `Minimum SIP is ₹${f.minSip}` });
      addSip(f.id, amount, demo);
      haptic.success();
      toast({ kind: 'success', title: 'SIP started', body: `${fmt.inr(amount, 0)} ${demo === 'minute' ? 'every minute (demo)' : 'monthly'} in ${f.name}` });
      return setSheet(null);
    }
    const r = invest(f.id, amount, fx);
    toast({ kind: r.ok ? 'success' : 'error', title: r.ok ? 'Investment successful' : 'Could not invest', body: r.msg });
    if (r.ok) {
      haptic.success();
      setSheet(null);
    }
  };

  return (
    <Screen>
      <Header back title={f.name} subtitle={`${f.amc} · ${f.category} · Direct Growth`} />
      <Card glow>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Txt v="tiny">NAV</Txt>
            <Txt v="numLg">₹{nav.toFixed(2)}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt v="tiny">{range} RETURN</Txt>
            <Txt v="num" color={chg >= 0 ? C.up : C.down}>
              {fmt.pct(chg)}
            </Txt>
          </View>
        </Row>
        <View style={{ marginTop: S.md }}>
          <PriceChart candles={candles} type="area" height={180} />
        </View>
        <Segmented options={Object.keys(RANGES) as Range[]} value={range} onChange={setRange} small />
      </Card>

      {holding ? (
        <Card delay={40}>
          <Txt v="h3">Your holding</Txt>
          <Row style={{ flexWrap: 'wrap', rowGap: S.md, marginTop: S.sm }}>
            <Stat label="Current" value={fmt.inr(value, 0)} />
            <Stat label="Invested" value={fmt.inr(holding.investedInr, 0)} />
            <Stat label="Returns" value={fmt.pct((value / holding.investedInr - 1) * 100)} color={value >= holding.investedInr ? C.up : C.down} />
            <Stat label="Units" value={holding.units.toFixed(3)} />
          </Row>
        </Card>
      ) : null}

      <Card delay={60}>
        <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
          <Stat label="1Y CAGR" value={fmt.pct(f.r1)} color={C.up} />
          <Stat label="3Y CAGR" value={fmt.pct(f.r3)} color={C.up} />
          <Stat label="5Y CAGR" value={fmt.pct(f.r5)} color={C.up} />
          <Stat label="Expense ratio" value={`${f.expense}%`} />
          <Stat label="Risk" value={f.risk} color={C.gold} />
          <Stat label="Min SIP / Lump" value={`₹${f.minSip} / ₹${f.minLump}`} />
        </Row>
        <View style={{ marginTop: S.md }}>
          <KV k="Exit load" v={f.exitLoad} />
          {f.lockIn ? <KV k="Lock-in" v={f.lockIn} color={C.gold} /> : null}
          <KV k="Fund manager" v={f.manager} />
          <KV k="Top holdings" v={f.top.slice(0, 3).join(', ')} />
        </View>
      </Card>

      <Card delay={80}>
        <Txt v="h3">SIP calculator</Txt>
        <Txt v="small" style={{ marginBottom: S.md }}>
          At this fund’s 5Y CAGR of {f.r5}%
        </Txt>
        <Row>
          {[1000, 5000, 10000, 25000].map((v) => (
            <Press3D key={v} onPress={() => setCalc(v)} style={[styles.pill, calc === v && styles.pillOn]}>
              <Txt v="label" color={calc === v ? C.white : C.text2}>
                ₹{fmt.lakh(v)}
              </Txt>
            </Press3D>
          ))}
        </Row>
        <View style={{ marginTop: S.sm }}>
          <Segmented options={[5, 10, 15].map(String) as ('5' | '10' | '15')[]} value={String(years) as '5' | '10' | '15'} onChange={(v) => setYears(Number(v) as 5 | 10 | 15)} labels={{ '5': '5 yrs', '10': '10 yrs', '15': '15 yrs' }} small />
        </View>
        <View style={styles.calcOut}>
          <View>
            <Txt v="tiny">YOU INVEST</Txt>
            <Txt v="num">{fmt.inr(investedCalc, 0)}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt v="tiny">EXPECTED VALUE</Txt>
            <Txt v="numLg" color={C.up}>
              {fmt.inr(fv, 0)}
            </Txt>
          </View>
        </View>
      </Card>

      <Row>
        {holding ? <GradientButton title="Redeem" colors={G.down} style={{ flex: 1 }} onPress={() => setSheet('redeem')} /> : null}
        <GradientButton title="One-time" colors={G.accent} style={{ flex: 1 }} onPress={() => (setAmt(String(Math.max(f.minLump, 5000))), setSheet('lump'))} />
        <GradientButton title="Start SIP" icon="repeat" colors={G.up} style={{ flex: 1 }} onPress={() => (setAmt(String(Math.max(f.minSip, 2000))), setSheet('sip'))} />
      </Row>

      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'redeem' ? 'Redeem units' : sheet === 'sip' ? 'Start a SIP' : 'One-time investment'} subtitle={f.name}>
        {sheet === 'redeem' ? (
          <>
            <Segmented options={['25', '50', '100'] as const} value={frac} onChange={setFrac} labels={{ '25': '25%', '50': '50%', '100': 'All' }} />
            <KV k="Approx. value" v={fmt.inr((value * Number(frac)) / 100, 0)} />
            <KV k="Exit load" v={f.exitLoad} />
          </>
        ) : (
          <>
            <Field label="Amount (₹)" value={amt} onChangeText={setAmt} keyboardType="number-pad" suffix="INR" />
            <Row>
              {[500, 1000, 5000, 10000].map((v) => (
                <Press3D key={v} onPress={() => setAmt(String(v))} style={styles.pill}>
                  <Txt v="label">+₹{fmt.lakh(v)}</Txt>
                </Press3D>
              ))}
            </Row>
            {sheet === 'sip' ? <Segmented options={['monthly', 'minute'] as const} value={demo} onChange={setDemo} labels={{ monthly: 'Monthly', minute: 'Every minute (demo)' }} small /> : null}
            <View style={{ backgroundColor: C.card, borderRadius: R.md, padding: S.md }}>
              <KV k="Units (approx.)" v={(amount / nav).toFixed(3)} />
              <KV k="Debited from account" v={fmt.usd(amount / (fx || 84))} />
              <KV k="Stamp duty" v="0.005%" />
            </View>
          </>
        )}
        <GradientButton title={sheet === 'redeem' ? 'Confirm redemption' : sheet === 'sip' ? 'Start SIP' : 'Invest now'} icon="checkmark-circle" onPress={submit} />
        <Press3D onPress={() => (setSheet(null), router.push('/mf'))} style={{ alignSelf: 'center' }}>
          <Txt v="label" color={C.accent2}>
            Explore other funds
          </Txt>
        </Press3D>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pill: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: R.pill, backgroundColor: C.card2, borderWidth: 1, borderColor: C.border },
  pillOn: { backgroundColor: C.accent, borderColor: C.accent },
  calcOut: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.bg2 },
});
