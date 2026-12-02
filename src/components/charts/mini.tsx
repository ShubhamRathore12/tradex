import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { ASSETS, type AssetClass } from '@/data/assets';
import { macd, rsi, type Candle } from '@/lib/market';
import { usePrices } from '@/store/prices';
import { C, R, fmt } from '@/theme';

const ACircle = Animated.createAnimatedComponent(Circle);

/* ------------------------------ Sparkline ------------------------------ */

export function Sparkline({ data, width = 72, height = 30, color, fill = true }: { data: number[]; width?: number; height?: number; color?: string; fill?: boolean }) {
  const d = useMemo(() => {
    if (!data || data.length < 2) return { line: '', area: '' };
    const lo = Math.min(...data);
    const hi = Math.max(...data);
    const span = hi - lo || 1;
    const pts = data.map((v, i) => [(i / (data.length - 1)) * width, 2 + (1 - (v - lo) / span) * (height - 4)]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
    return { line, area: `${line}L${width},${height}L0,${height}Z` };
  }, [data, width, height]);
  const col = color ?? (data && data[data.length - 1] >= data[0] ? C.up : C.down);
  const id = `sg${col.replace('#', '')}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={col} stopOpacity={0.35} />
          <Stop offset="1" stopColor={col} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {fill && <Path d={d.area} fill={`url(#${id})`} />}
      <Path d={d.line} stroke={col} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

/* ------------------------------ RSI / MACD panes ------------------------------ */

export function RsiPane({ candles, height = 80 }: { candles: Candle[]; height?: number }) {
  const [w, setW] = useState(0);
  const vals = useMemo(() => rsi(candles.map((c) => c.c)), [candles]);
  const Y = (v: number) => (1 - v / 100) * height;
  const path = vals.map((v, i) => (v == null ? '' : `${vals[i - 1] == null ? 'M' : 'L'}${((i / (vals.length - 1)) * w).toFixed(1)},${Y(v).toFixed(1)}`)).join('');
  const lastV = vals.at(-1) ?? 50;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={styles.paneHead}>
        <Txt v="tiny">RSI (14)</Txt>
        <Txt v="tiny" color={lastV > 70 ? C.down : lastV < 30 ? C.up : C.accent2}>
          {lastV.toFixed(1)}
        </Txt>
      </View>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Rect x={0} y={Y(70)} width={w} height={Y(30) - Y(70)} fill={C.accentDim} />
          <Line x1={0} x2={w} y1={Y(70)} y2={Y(70)} stroke={C.down} strokeDasharray="3,4" strokeWidth={0.8} />
          <Line x1={0} x2={w} y1={Y(30)} y2={Y(30)} stroke={C.up} strokeDasharray="3,4" strokeWidth={0.8} />
          <Path d={path} stroke={C.accent2} strokeWidth={1.6} fill="none" />
        </Svg>
      )}
    </View>
  );
}

export function MacdPane({ candles, height = 80 }: { candles: Candle[]; height?: number }) {
  const [w, setW] = useState(0);
  const m = useMemo(() => macd(candles.map((c) => c.c)), [candles]);
  const all = [...m.line, ...m.signal, ...m.hist].filter((x): x is number => x != null);
  const mx = Math.max(...all.map(Math.abs), 1e-9);
  const Y = (v: number) => height / 2 - (v / mx) * (height / 2 - 4);
  const n = m.line.length;
  const X = (i: number) => (i / (n - 1)) * w;
  const lp = (arr: (number | null)[]) => arr.map((v, i) => (v == null ? '' : `${arr[i - 1] == null ? 'M' : 'L'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).join('');
  const bw = Math.max(1, (w / n) * 0.6);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={styles.paneHead}>
        <Txt v="tiny">MACD (12, 26, 9)</Txt>
        <Txt v="tiny" color={(m.hist.at(-1) ?? 0) >= 0 ? C.up : C.down}>
          {(m.hist.at(-1) ?? 0).toFixed(3)}
        </Txt>
      </View>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Line x1={0} x2={w} y1={height / 2} y2={height / 2} stroke={C.border} />
          {m.hist.map((v, i) => (v == null ? null : <Rect key={i} x={X(i) - bw / 2} y={Math.min(Y(v), height / 2)} width={bw} height={Math.abs(Y(v) - height / 2)} fill={v >= 0 ? C.up : C.down} opacity={0.55} />))}
          <Path d={lp(m.line)} stroke={C.accent2} strokeWidth={1.4} fill="none" />
          <Path d={lp(m.signal)} stroke={C.gold} strokeWidth={1.4} fill="none" />
        </Svg>
      )}
    </View>
  );
}

/* ------------------------------ Donut (animated arcs) ------------------------------ */

function Arc({ r, c, len, offset, color, delay, sw }: { r: number; c: number; len: number; offset: number; color: string; delay: number; sw: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = 0;
    p.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [len, delay, p]);
  const circ = 2 * Math.PI * r;
  const seg = Math.max(0.01, len - 2); // small gap between slices
  // Only a single number is animated (strokeDashoffset): animating the dash array crashes native SVG.
  const props = useAnimatedProps(() => ({ strokeDashoffset: seg * (1 - p.value) }));
  return (
    <G transform={`rotate(${((offset / circ) * 360).toFixed(3)} ${c} ${c})`}>
      <ACircle cx={c} cy={c} r={r} stroke={color} strokeWidth={sw} fill="none" strokeLinecap="butt" strokeDasharray={[seg, circ]} animatedProps={props} />
    </G>
  );
}

export function Donut({ data, size = 170, stroke = 18, center }: { data: { label: string; value: number; color: string }[]; size?: number; stroke?: number; center?: React.ReactNode }) {
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0) || 1;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const lens = data.map((d) => (Math.max(0, d.value) / total) * circ);
  const offsets = lens.map((_, i) => lens.slice(0, i).reduce((s, x) => s + x, 0));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.card2} strokeWidth={stroke} fill="none" />
        <G>
          {data.map((d, i) => (
            <Arc key={d.label} r={r} c={size / 2} len={lens[i]} offset={offsets[i]} color={d.color} delay={i * 90} sw={stroke} />
          ))}
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{center}</View>
    </View>
  );
}

/* ------------------------------ Depth chart ------------------------------ */

export function DepthChart({ bids, asks, height = 120 }: { bids: { price: number; total: number }[]; asks: { price: number; total: number }[]; height?: number }) {
  const [w, setW] = useState(0);
  const max = Math.max(bids.at(-1)?.total ?? 1, asks.at(-1)?.total ?? 1);
  const half = w / 2;
  const Y = (t: number) => height - (t / max) * (height - 6);
  const bidPts = bids.map((b, i) => [half - ((i + 1) / bids.length) * half, Y(b.total)]);
  const askPts = asks.map((a, i) => [half + ((i + 1) / asks.length) * half, Y(a.total)]);
  const step = (pts: number[][], start: number) => {
    let d = `M${start},${height}L${start},${pts[0]?.[1] ?? height}`;
    pts.forEach((p, i) => {
      d += `L${p[0]},${i ? pts[i - 1][1] : p[1]}L${p[0]},${p[1]}`;
    });
    return d;
  };
  return (
    <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Path d={`${step(bidPts, half)}L0,${height}Z`} fill={C.upDim} stroke={C.up} strokeWidth={1.5} />
          <Path d={`${step(askPts, half)}L${w},${height}Z`} fill={C.downDim} stroke={C.down} strokeWidth={1.5} />
          <Line x1={half} x2={half} y1={0} y2={height} stroke={C.border} strokeDasharray="3,3" />
        </Svg>
      )}
    </View>
  );
}

/* ------------------------------ Heatmap (treemap-ish) ------------------------------ */

export function Heatmap({ cls, height = 300 }: { cls?: AssetClass | 'all'; height?: number }) {
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const [w, setW] = useState(0);
  const items = ASSETS.filter((a) => a.cap > 0 && (!cls || cls === 'all' || a.cls === cls))
    .map((a) => ({ a, weight: Math.sqrt(a.cap), chg: ((prices[a.symbol] - open[a.symbol]) / open[a.symbol]) * 100 }))
    .sort((x, y) => y.weight - x.weight);
  const total = items.reduce((s, i) => s + i.weight, 0);
  // Greedy row packing: rows of ~4 tiles, row height proportional to its weight share.
  const rows: (typeof items)[] = [];
  let i = 0;
  let per = 2;
  while (i < items.length) {
    rows.push(items.slice(i, i + per));
    i += per;
    per = Math.min(per + 1, 5);
  }
  return (
    <View style={{ height, borderRadius: R.md, overflow: 'hidden', gap: 2 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 &&
        rows.map((row, ri) => {
          const rw = row.reduce((s, x) => s + x.weight, 0);
          return (
            <View key={ri} style={{ flex: rw / total, flexDirection: 'row', gap: 2 }}>
              {row.map((t) => {
                const k = Math.min(1, Math.abs(t.chg) / 3);
                const bg = t.chg >= 0 ? `rgba(22,224,138,${0.18 + k * 0.6})` : `rgba(255,77,106,${0.18 + k * 0.6})`;
                return (
                  <Press3D key={t.a.symbol} onPress={() => router.push(`/asset/${t.a.symbol}`)} style={{ flex: t.weight / rw }}>
                    <View style={[styles.tile, { backgroundColor: bg }]}>
                      <Txt v="title" style={{ fontSize: 12 }} numberOfLines={1}>
                        {t.a.symbol}
                      </Txt>
                      <Txt v="tiny" color={C.text} style={{ fontVariant: ['tabular-nums'] }}>
                        {fmt.pct(t.chg)}
                      </Txt>
                    </View>
                  </Press3D>
                );
              })}
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  paneHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  tile: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 2 },
});
