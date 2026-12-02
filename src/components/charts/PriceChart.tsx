import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { bollinger, ema, sma, vwap, type Candle } from '@/lib/market';
import { C, fmt } from '@/theme';

const APath = Animated.createAnimatedComponent(Path);

export type ChartType = 'line' | 'area' | 'candle';
export interface Overlays {
  sma?: boolean;
  ema?: boolean;
  bb?: boolean;
  vwap?: boolean;
  volume?: boolean;
}

const linePath = (xs: number[], ys: (number | null)[]) => {
  let d = '';
  let pen = false;
  for (let i = 0; i < xs.length; i++) {
    const y = ys[i];
    if (y == null || !isFinite(y)) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${xs[i].toFixed(1)},${y.toFixed(1)}`;
    pen = true;
  }
  return d;
};

export function PriceChart({
  candles,
  type = 'area',
  overlays = {},
  height = 260,
  color,
  onScrub,
  showLastPrice = true,
  animKey,
}: {
  candles: Candle[];
  type?: ChartType;
  overlays?: Overlays;
  height?: number;
  color?: string;
  onScrub?: (c: Candle | null, i: number) => void;
  showLastPrice?: boolean;
  animKey?: string;
}) {
  const [w, setW] = useState(0);
  const [idx, setIdx] = useState(-1);
  const n = candles.length;
  const up = n > 1 && candles[n - 1].c >= candles[0].c;
  const col = color ?? (up ? C.up : C.down);
  const volH = overlays.volume ? height * 0.18 : 0;
  const padT = 14;
  const padB = 6;
  const plotH = height - volH - padT - padB;

  const g = useMemo(() => {
    if (!w || n < 2) return null;
    const closes = candles.map((c) => c.c);
    const bb = overlays.bb ? bollinger(closes) : null;
    let lo = Math.min(...candles.map((c) => (type === 'candle' ? c.l : c.c)));
    let hi = Math.max(...candles.map((c) => (type === 'candle' ? c.h : c.c)));
    if (bb) {
      for (const v of bb.upper) if (v != null) hi = Math.max(hi, v);
      for (const v of bb.lower) if (v != null) lo = Math.min(lo, v);
    }
    const pad = (hi - lo) * 0.08 || hi * 0.01;
    lo -= pad;
    hi += pad;
    const step = w / n;
    const xs = candles.map((_, i) => (type === 'candle' ? step * (i + 0.5) : (i / (n - 1)) * w));
    const Y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * plotH;
    const ys = closes.map(Y);
    const line = linePath(xs, ys);
    const area = `${line}L${w},${padT + plotH}L0,${padT + plotH}Z`;
    let len = 0;
    for (let i = 1; i < n; i++) len += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
    const maxV = Math.max(...candles.map((c) => c.v));
    return {
      xs,
      ys,
      step,
      Y,
      line,
      area,
      len,
      maxV,
      lo,
      hi,
      sma: overlays.sma ? linePath(xs, sma(closes, 20).map((v) => (v == null ? null : Y(v)))) : '',
      ema: overlays.ema ? linePath(xs, ema(closes, 9).map((v) => (v == null ? null : Y(v)))) : '',
      vwap: overlays.vwap ? linePath(xs, vwap(candles).map(Y)) : '',
      bbU: bb ? linePath(xs, bb.upper.map((v) => (v == null ? null : Y(v)))) : '',
      bbL: bb ? linePath(xs, bb.lower.map((v) => (v == null ? null : Y(v)))) : '',
    };
  }, [w, n, candles, overlays.bb, overlays.sma, overlays.ema, overlays.vwap, type, plotH]);

  // Draw-in animation whenever the dataset identity (timeframe / symbol / type) changes.
  const draw = useSharedValue(0);
  useEffect(() => {
    draw.value = 0;
    draw.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) });
  }, [animKey, type, w, draw]);
  const len = g?.len ?? 1;
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - draw.value) }));
  const fadeIn = useAnimatedStyle(() => ({ opacity: draw.value }));
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.2 + draw.value * 0.8 }], opacity: draw.value }));

  // Crosshair scrubbing
  const cx = useSharedValue(-1);
  const xsArr = g?.xs ?? [];
  const ysArr = g?.ys ?? [];
  const stepV = g?.step ?? 1;
  const isCandle = type === 'candle';
  const scrub = (i: number) => {
    if (i !== idx) {
      if (i >= 0) haptic.tap();
      setIdx(i);
      onScrub?.(i >= 0 ? candles[i] : null, i);
    }
  };
  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-14, 14],
    onUpdate: (e) => {
      'worklet';
      const nn = xsArr.length;
      if (!nn) return;
      let i = isCandle ? Math.floor(e.x / stepV) : Math.round((e.x / (xsArr[nn - 1] || 1)) * (nn - 1));
      i = Math.max(0, Math.min(nn - 1, i));
      cx.value = i;
      scheduleOnRN(scrub, i);
    },
    onFinalize: () => {
      'worklet';
      cx.value = -1;
      scheduleOnRN(scrub, -1);
    },
  });
  const cross = useAnimatedStyle(() => {
    const i = cx.value;
    if (i < 0 || !xsArr.length) return { opacity: 0 };
    return { opacity: 1, transform: [{ translateX: xsArr[i] }] };
  });
  const dot = useAnimatedStyle(() => {
    const i = cx.value;
    if (i < 0 || !xsArr.length) return { opacity: 0 };
    return { opacity: 1, transform: [{ translateX: xsArr[i] - 6 }, { translateY: ysArr[i] - 6 }] };
  });

  const last = candles[n - 1];
  const sel = idx >= 0 ? candles[idx] : null;

  return (
    <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {g && (
        <GestureDetector gesture={pan}>
          <View style={{ flex: 1 }}>
            <Animated.View style={type === 'candle' ? grow : undefined}>
            <Svg width={w} height={height}>
              <Defs>
                <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={col} stopOpacity={0.35} />
                  <Stop offset="1" stopColor={col} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {[0.25, 0.5, 0.75].map((f) => (
                <Line key={f} x1={0} x2={w} y1={padT + plotH * f} y2={padT + plotH * f} stroke={C.border} strokeWidth={0.6} strokeDasharray="3,5" />
              ))}
              {overlays.volume && (
                <G>
                  {candles.map((c, i) => {
                    const h = (c.v / g.maxV) * volH;
                    const bw = Math.max(1, g.step * 0.6);
                    return <Rect key={i} x={(type === 'candle' ? g.xs[i] : g.step * (i + 0.5)) - bw / 2} y={height - h} width={bw} height={h} fill={c.c >= c.o ? C.up : C.down} opacity={0.35} />;
                  })}
                </G>
              )}
              {g.bbU ? (
                <G opacity={0.7}>
                  <Path d={g.bbU} stroke="#A78BFA" strokeWidth={1} fill="none" strokeDasharray="4,3" />
                  <Path d={g.bbL} stroke="#A78BFA" strokeWidth={1} fill="none" strokeDasharray="4,3" />
                </G>
              ) : null}
              {type === 'candle' ? (
                candles.map((c, i) => {
                  const x = g.xs[i];
                  const bw = Math.max(1.5, g.step * 0.62);
                  const o = g.Y(c.o);
                  const cl = g.Y(c.c);
                  const upC = c.c >= c.o;
                  const k = upC ? C.up : C.down;
                  return (
                    <G key={i}>
                      <Line x1={x} x2={x} y1={g.Y(c.h)} y2={g.Y(c.l)} stroke={k} strokeWidth={1} />
                      <Rect x={x - bw / 2} y={Math.min(o, cl)} width={bw} height={Math.max(1, Math.abs(o - cl))} fill={upC ? k : k} rx={1} />
                    </G>
                  );
                })
              ) : (
                <>
                  {type === 'area' && <Path d={g.area} fill="url(#area)" />}
                  <APath d={g.line} stroke={col} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${g.len},${g.len}`} animatedProps={lineProps} />
                </>
              )}
              {g.sma ? <Path d={g.sma} stroke={C.gold} strokeWidth={1.4} fill="none" /> : null}
              {g.ema ? <Path d={g.ema} stroke={C.accent2} strokeWidth={1.4} fill="none" /> : null}
              {g.vwap ? <Path d={g.vwap} stroke="#FF7AE0" strokeWidth={1.4} fill="none" strokeDasharray="6,3" /> : null}
              {showLastPrice && <Line x1={0} x2={w} y1={g.Y(last.c)} y2={g.Y(last.c)} stroke={col} strokeWidth={0.8} strokeDasharray="2,4" opacity={0.8} />}
            </Svg>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.cross, { height }, cross]} />
            <Animated.View pointerEvents="none" style={[styles.dot, { borderColor: col }, dot]} />
            {showLastPrice && (
              <Animated.View pointerEvents="none" style={[styles.lastTag, { top: g.Y(last.c) - 10, backgroundColor: col }, fadeIn]}>
                <Txt v="tiny" color={C.bg} style={{ fontWeight: '800' }}>
                  {fmt.price(last.c)}
                </Txt>
              </Animated.View>
            )}
            {sel && (
              <View pointerEvents="none" style={[styles.tip, { left: Math.min(Math.max(0, g.xs[idx] - 70), w - 140) }]}>
                <Txt v="tiny">{new Date(sel.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</Txt>
                {type === 'candle' ? (
                  <Txt v="small" color={C.text} style={{ fontVariant: ['tabular-nums'] }}>
                    O {fmt.price(sel.o)} H {fmt.price(sel.h)}
                    {'\n'}L {fmt.price(sel.l)} C {fmt.price(sel.c)}
                  </Txt>
                ) : (
                  <Txt v="num">{fmt.price(sel.c)}</Txt>
                )}
              </View>
            )}
          </View>
        </GestureDetector>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cross: { position: 'absolute', top: 0, left: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.45)' },
  dot: { position: 'absolute', top: 0, left: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: C.bg, borderWidth: 3 },
  lastTag: { position: 'absolute', right: 0, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  tip: { position: 'absolute', top: -4, width: 140, padding: 8, borderRadius: 10, backgroundColor: 'rgba(23,27,39,0.95)', borderWidth: 1, borderColor: C.border },
});
