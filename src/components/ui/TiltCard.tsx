import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { R } from '@/theme';

/**
 * A card that tilts in 3D following your finger (rotateX / rotateY with perspective),
 * with a moving specular "shine" and an idle floating animation.
 */
export function TiltCard({
  children,
  colors,
  style,
  height = 210,
  idle = true,
}: {
  children: ReactNode;
  colors: readonly [string, string, ...string[]];
  style?: StyleProp<ViewStyle>;
  height?: number;
  idle?: boolean;
}) {
  const rx = useSharedValue(0);
  const ry = useSharedValue(0);
  const press = useSharedValue(0);
  const float = useSharedValue(0);
  const w = useSharedValue(340);

  useEffect(() => {
    if (!idle) return;
    float.value = withRepeat(
      withSequence(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 2600, easing: Easing.inOut(Easing.sin) })),
      -1,
      true,
    );
  }, [idle, float]);

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      press.value = withSpring(1);
      ry.value = withSpring(((e.x / w.value) - 0.5) * 22);
      rx.value = withSpring(-((e.y / height) - 0.5) * 18);
    },
    onUpdate: (e) => {
      'worklet';
      ry.value = ((e.x / w.value) - 0.5) * 22;
      rx.value = -((e.y / height) - 0.5) * 18;
    },
    onFinalize: () => {
      'worklet';
      press.value = withSpring(0);
      rx.value = withSpring(0, { damping: 8, stiffness: 120 });
      ry.value = withSpring(0, { damping: 8, stiffness: 120 });
    },
  });

  const card = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { translateY: float.value * 3 },
      { rotateX: `${rx.value + float.value * 1.5}deg` },
      { rotateY: `${ry.value - float.value * 2}deg` },
      { scale: 1 - press.value * 0.02 },
    ],
  }));
  const shine = useAnimatedStyle(() => ({
    opacity: 0.12 + press.value * 0.18,
    transform: [{ translateX: interpolate(ry.value, [-11, 11], [-160, 160]) + float.value * 30 }, { rotate: '20deg' }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        onLayout={(e) => {
          w.value = e.nativeEvent.layout.width;
        }}
        style={[{ height, borderRadius: R.xl }, styles.shadow, card, style]}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: R.xl }]} />
        <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
          <Animated.View style={[styles.shine, shine]}>
            <LinearGradient colors={['transparent', 'rgba(255,255,255,0.9)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </View>
        <View style={styles.border} pointerEvents="none" />
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#7C5CFF',
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 14,
  },
  clip: { borderRadius: R.xl, overflow: 'hidden' },
  shine: { position: 'absolute', top: -80, bottom: -80, width: 90, left: '40%' },
  border: { ...StyleSheet.absoluteFill, borderRadius: R.xl, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
});
