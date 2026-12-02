import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Card, Field, Header, Row, Screen, Stat } from '@/components/ui/kit';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { computePortfolio, useApp } from '@/store/app';
import { useProducts } from '@/store/products';
import { usePrices } from '@/store/prices';
import { C, S, fmt } from '@/theme';

type Tool = 'size' | 'rr' | 'compound';

export default function Tools() {
  const [tool, setTool] = useState<Tool>('size');
  const holdings = useApp((s) => s.holdings);
  const cash = useApp((s) => s.cash);
  const products = useProducts();
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const equity = computePortfolio(holdings, prices, open, cash, products.total).equity;

  const [eq, setEq] = useState(equity.toFixed(0));
  const [riskPct, setRiskPct] = useState('1');
  const [entry, setEntry] = useState('100');
  const [stop, setStop] = useState('95');
  const [target, setTarget] = useState('115');
  const [principal, setPrincipal] = useState('10000');
  const [monthly, setMonthly] = useState('500');
  const [rate, setRate] = useState('12');
  const [years, setYears] = useState('10');

  const n = (s: string) => parseFloat(s) || 0;
  const riskAmt = (n(eq) * n(riskPct)) / 100;
  const perUnit = Math.abs(n(entry) - n(stop));
  const units = perUnit ? riskAmt / perUnit : 0;
  const reward = Math.abs(n(target) - n(entry));
  const rr = perUnit ? reward / perUnit : 0;
  const breakEvenWin = rr ? 100 / (1 + rr) : 0;

  const r = n(rate) / 100 / 12;
  const m = n(years) * 12;
  const fv = r ? n(principal) * Math.pow(1 + r, m) + n(monthly) * ((Math.pow(1 + r, m) - 1) / r) : n(principal) + n(monthly) * m;
  const contrib = n(principal) + n(monthly) * m;

  return (
    <Screen>
      <Header back title="Trading tools" subtitle="Risk management calculators" />
      <Segmented options={['size', 'rr', 'compound'] as const} value={tool} onChange={setTool} labels={{ size: 'Position size', rr: 'Risk:Reward', compound: 'Compounding' }} small />

      {tool === 'size' && (
        <Animated.View entering={FadeIn} style={{ gap: S.lg }}>
          <Card>
            <View style={{ gap: S.md }}>
              <Field label="Account equity" value={eq} onChangeText={setEq} keyboardType="decimal-pad" suffix="USD" />
              <Field label="Risk per trade" value={riskPct} onChangeText={setRiskPct} keyboardType="decimal-pad" suffix="%" />
              <Row>
                <View style={{ flex: 1 }}>
                  <Field label="Entry" value={entry} onChangeText={setEntry} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Stop-loss" value={stop} onChangeText={setStop} keyboardType="decimal-pad" />
                </View>
              </Row>
            </View>
          </Card>
          <Card glow>
            <Txt v="label">Position size</Txt>
            <Txt v="numXl" color={C.accent2}>
              {fmt.qty(units)} units
            </Txt>
            <Row style={{ marginTop: S.md }}>
              <Stat label="Risk amount" value={fmt.usd(riskAmt)} color={C.down} />
              <Stat label="Position value" value={fmt.usd(units * n(entry))} />
            </Row>
            <Txt v="small" style={{ marginTop: S.md }}>
              Size = (equity × risk%) ÷ |entry − stop|. Keeping risk at 1-2% per trade lets you survive long losing streaks.
            </Txt>
          </Card>
        </Animated.View>
      )}

      {tool === 'rr' && (
        <Animated.View entering={FadeIn} style={{ gap: S.lg }}>
          <Card>
            <View style={{ gap: S.md }}>
              <Field label="Entry" value={entry} onChangeText={setEntry} keyboardType="decimal-pad" />
              <Field label="Stop-loss" value={stop} onChangeText={setStop} keyboardType="decimal-pad" />
              <Field label="Target" value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
            </View>
          </Card>
          <Card glow>
            <Txt v="label">Risk : Reward</Txt>
            <Txt v="numXl" color={rr >= 2 ? C.up : rr >= 1 ? C.gold : C.down}>
              1 : {rr.toFixed(2)}
            </Txt>
            <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', marginVertical: S.md }}>
              <View style={{ flex: perUnit || 1, backgroundColor: C.down }} />
              <View style={{ flex: reward || 1, backgroundColor: C.up }} />
            </View>
            <Row>
              <Stat label="Risk / unit" value={fmt.price(perUnit)} color={C.down} />
              <Stat label="Reward / unit" value={fmt.price(reward)} color={C.up} />
            </Row>
            <Txt v="small" style={{ marginTop: S.md }}>
              Break-even win rate: <Txt v="small" color={C.text}>{breakEvenWin.toFixed(1)}%</Txt>. Above that, this setup is profitable over many trades.
            </Txt>
          </Card>
        </Animated.View>
      )}

      {tool === 'compound' && (
        <Animated.View entering={FadeIn} style={{ gap: S.lg }}>
          <Card>
            <View style={{ gap: S.md }}>
              <Field label="Starting amount" value={principal} onChangeText={setPrincipal} keyboardType="decimal-pad" suffix="USD" />
              <Field label="Monthly contribution" value={monthly} onChangeText={setMonthly} keyboardType="decimal-pad" suffix="USD" />
              <Row>
                <View style={{ flex: 1 }}>
                  <Field label="Annual return" value={rate} onChangeText={setRate} keyboardType="decimal-pad" suffix="%" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Years" value={years} onChangeText={setYears} keyboardType="number-pad" />
                </View>
              </Row>
            </View>
          </Card>
          <Card glow>
            <Txt v="label">Future value</Txt>
            <Txt v="numXl" color={C.up}>
              {fmt.usd(fv, 0)}
            </Txt>
            <Row style={{ marginTop: S.md }}>
              <Stat label="You contribute" value={fmt.usd(contrib, 0)} />
              <Stat label="Growth" value={fmt.usd(fv - contrib, 0)} color={C.up} />
            </Row>
          </Card>
        </Animated.View>
      )}
    </Screen>
  );
}
