import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeOutUp,
  SlideInUp,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/lib/haptics';
import { useToast, type ToastKind } from '@/store/toast';
import { C, R, S } from '@/theme';

import { Txt } from './Txt';

/* ----------------------------- 3D spinning coin ----------------------------- */

export function Coin3D({ size = 96, label = 'TX', speed = 3200 }: { size?: number; label?: string; speed?: number }) {
  const rot = useSharedValue(0);
  const bob = useSharedValue(0);
  useEffect(() => {
    rot.value = withRepeat(withTiming(360, { duration: speed, easing: Easing.linear }), -1, false);
    bob.value = withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) })), -1);
  }, [rot, bob, speed]);
  const front = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { translateY: -bob.value * 8 }, { rotateY: `${rot.value}deg` }],
    opacity: rot.value % 360 < 90 || rot.value % 360 > 270 ? 1 : 0,
  }));
  const back = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { translateY: -bob.value * 8 }, { rotateY: `${rot.value + 180}deg` }],
    opacity: rot.value % 360 >= 90 && rot.value % 360 <= 270 ? 1 : 0,
  }));
  const shadow = useAnimatedStyle(() => ({
    transform: [{ scaleX: 0.55 + 0.45 * Math.abs(Math.cos((rot.value * Math.PI) / 180)) - bob.value * 0.1 }],
    opacity: 0.5 - bob.value * 0.2,
  }));
  const face = (colors: readonly [string, string, ...string[]], content: ReactNode) => (
    <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.coin, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={[styles.coinInner, { borderRadius: size / 2 - 8 }]}>{content}</View>
    </LinearGradient>
  );
  return (
    <View style={{ width: size, height: size + 24, alignItems: 'center' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center' }, front]}>
        {face(['#9B7BFF', '#5B3BE0', '#00D4FF'], <Txt style={{ color: C.white, fontWeight: '900', fontSize: size * 0.32 }}>{label}</Txt>)}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center' }, back]}>
        {face(['#00D4FF', '#5B3BE0', '#9B7BFF'], <Ionicons name="trending-up" size={size * 0.42} color={C.white} />)}
      </Animated.View>
      <Animated.View style={[styles.coinShadow, { width: size * 0.8, top: size + 12 }, shadow]} />
    </View>
  );
}

/* ----------------------------- Flip card (3D) ----------------------------- */

export function FlipCard({ front, back, flipped, height }: { front: ReactNode; back: ReactNode; flipped: boolean; height: number }) {
  const r = useSharedValue(0);
  useEffect(() => {
    r.value = withSpring(flipped ? 180 : 0, { damping: 14, stiffness: 90 });
  }, [flipped, r]);
  const f = useAnimatedStyle(() => ({ transform: [{ perspective: 1000 }, { rotateY: `${r.value}deg` }], opacity: r.value < 90 ? 1 : 0 }));
  const b = useAnimatedStyle(() => ({ transform: [{ perspective: 1000 }, { rotateY: `${r.value - 180}deg` }], opacity: r.value >= 90 ? 1 : 0 }));
  return (
    <View style={{ height }}>
      <Animated.View style={[StyleSheet.absoluteFill, f]} pointerEvents={flipped ? 'none' : 'auto'}>
        {front}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, b]} pointerEvents={flipped ? 'auto' : 'none'}>
        {back}
      </Animated.View>
    </View>
  );
}

/* ----------------------------- Swipe to confirm ----------------------------- */

export function SwipeToConfirm({ label, onConfirm, colors, disabled }: { label: string; onConfirm: () => void; colors: readonly [string, string]; disabled?: boolean }) {
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  const KNOB = 52;
  const max = Math.max(1, w - KNOB - 8);
  const done = () => {
    haptic.success();
    onConfirm();
  };
  const pan = usePanGesture({
    enabled: !disabled,
    onUpdate: (e) => {
      'worklet';
      x.value = Math.max(0, Math.min(max, e.translationX));
    },
    onDeactivate: () => {
      'worklet';
      if (x.value > max * 0.85) {
        x.value = withSpring(max, {}, () => {
          x.value = withDelay(500, withTiming(0));
        });
        scheduleOnRN(done);
      } else {
        x.value = withSpring(0);
      }
    },
  });
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { rotate: `${(x.value / max) * 360}deg` }] }));
  const fill = useAnimatedStyle(() => ({ width: x.value + KNOB + 4 }));
  const text = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, max * 0.6], [1, 0]) }));
  return (
    <View style={[styles.swipe, disabled && { opacity: 0.5 }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.swipeFill, fill]}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, text]} pointerEvents="none">
        <Txt v="title" color={C.text}>
          {label}
        </Txt>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.knob, knob]}>
          <LinearGradient colors={colors} style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />
          <Ionicons name="chevron-forward" size={24} color={C.white} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/* ----------------------------- Success burst ----------------------------- */

export function SuccessBurst({ color = C.up }: { color?: string }) {
  const s = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    s.value = withSpring(1, { damping: 8, stiffness: 140 });
    ring.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [s, ring]);
  const icon = useAnimatedStyle(() => ({ transform: [{ perspective: 600 }, { scale: s.value }, { rotateY: `${(1 - s.value) * 360}deg` }] }));
  const r = useAnimatedStyle(() => ({ transform: [{ scale: 0.6 + ring.value * 1.4 }], opacity: 1 - ring.value }));
  return (
    <View style={styles.burst}>
      <Animated.View style={[styles.ring, { borderColor: color }, r]} />
      <Animated.View style={[styles.burstIcon, { backgroundColor: color }, icon]}>
        <Ionicons name="checkmark" size={44} color={C.bg} />
      </Animated.View>
    </View>
  );
}

/* ----------------------------- Pulsing live dot ----------------------------- */

export function LiveDot({ color = C.up }: { color?: string }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(withTiming(1, { duration: 1300 }), -1, false);
  }, [p]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 + p.value * 1.8 }], opacity: 1 - p.value }));
  return (
    <View style={{ width: 8, height: 8 }}>
      <Animated.View style={[styles.dot, { backgroundColor: color }, a]} />
      <View style={[styles.dot, { backgroundColor: color }]} />
    </View>
  );
}

/* ----------------------------- Skeleton shimmer ----------------------------- */

export function Shimmer({ height = 16, width = '100%' as const, radius = 8 }: { height?: number; width?: number | `${number}%`; radius?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1100 }), -1, false);
  }, [t]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(t.value, [0, 1], [-200, 300]) }] }));
  return (
    <View style={{ height, width, borderRadius: radius, backgroundColor: C.card2, overflow: 'hidden' }}>
      <Animated.View style={[{ width: 120, height: '100%' }, a]}>
        <LinearGradient colors={['transparent', 'rgba(255,255,255,0.08)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

/* ----------------------------- Toast host ----------------------------- */

const TOAST_ICON: Record<ToastKind, { name: 'checkmark-circle' | 'close-circle' | 'information-circle' | 'notifications'; color: string }> = {
  success: { name: 'checkmark-circle', color: C.up },
  error: { name: 'close-circle', color: C.down },
  info: { name: 'information-circle', color: C.accent2 },
  alert: { name: 'notifications', color: C.gold },
};

export function ToastHost() {
  const toasts = useToast((s) => s.toasts);
  const dismiss = useToast((s) => s.dismiss);
  const ins = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.toastWrap, { top: ins.top + 6 }]}>
      {toasts.map((t) => (
        <Animated.View key={t.id} entering={SlideInUp.springify().damping(14)} exiting={FadeOutUp} style={styles.toast}>
          <Ionicons name={TOAST_ICON[t.kind].name} size={22} color={TOAST_ICON[t.kind].color} />
          <View style={{ flex: 1 }}>
            <Txt v="title">{t.title}</Txt>
            {t.body ? (
              <Txt v="small" numberOfLines={2}>
                {t.body}
              </Txt>
            ) : null}
          </View>
          <Ionicons name="close" size={16} color={C.text3} onPress={() => dismiss(t.id)} />
        </Animated.View>
      ))}
    </View>
  );
}

/* ----------------------------- Gauge (AI score) ----------------------------- */

export function ScoreBar({ score }: { score: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming((score + 100) / 200, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [score, p]);
  const knob = useAnimatedStyle(() => ({ left: `${p.value * 100}%` }));
  return (
    <View style={{ gap: 6 }}>
      <View style={{ height: 10, borderRadius: 5, overflow: 'hidden' }}>
        <LinearGradient colors={[C.down, '#FF9F43', C.text3, '#7BE0A8', C.up]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </View>
      <Animated.View style={[styles.scoreKnob, knob]} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {['Strong Sell', 'Sell', 'Neutral', 'Buy', 'Strong Buy'].map((l) => (
          <Txt key={l} v="tiny" style={{ fontSize: 9 }}>
            {l}
          </Txt>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  coin: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)' },
  coinInner: { ...StyleSheet.absoluteFill, margin: 8, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  coinShadow: { position: 'absolute', height: 10, borderRadius: 10, backgroundColor: 'rgba(124,92,255,0.6)' },
  swipe: { height: 60, borderRadius: 30, backgroundColor: C.card2, borderWidth: 1, borderColor: C.border, justifyContent: 'center', padding: 4, overflow: 'hidden' },
  swipeFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 30, overflow: 'hidden', opacity: 0.35 },
  center: { alignItems: 'center', justifyContent: 'center' },
  knob: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  burst: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 110, height: 110, borderRadius: 55, borderWidth: 3 },
  burstIcon: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  toastWrap: { position: 'absolute', left: S.lg, right: S.lg, gap: S.sm, zIndex: 999 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: 'rgba(23,27,39,0.97)', borderWidth: 1, borderColor: C.border, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 16, elevation: 12 },
  scoreKnob: { position: 'absolute', top: -4, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: C.white, borderWidth: 3, borderColor: C.bg },
});
