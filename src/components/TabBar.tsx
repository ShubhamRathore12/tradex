import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { IconName } from '@/components/ui/kit';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { C, R } from '@/theme';

const ICONS: Record<string, [IconName, IconName, string]> = {
  index: ['home-outline', 'home', 'Home'],
  markets: ['stats-chart-outline', 'stats-chart', 'Markets'],
  ai: ['sparkles-outline', 'sparkles', 'AI'],
  portfolio: ['pie-chart-outline', 'pie-chart', 'Portfolio'],
  profile: ['person-outline', 'person', 'Profile'],
};

function TabItem({ name, focused, onPress, center }: { name: string; focused: boolean; onPress: () => void; center: boolean }) {
  const s = useSharedValue(focused ? 1 : 0);
  const spin = useSharedValue(0);
  useEffect(() => {
    s.value = withSpring(focused ? 1 : 0, { damping: 12, stiffness: 180 });
    if (focused) spin.value = withSequence(withTiming(0, { duration: 0 }), withSpring(360, { damping: 14, stiffness: 90 }));
  }, [focused, s, spin]);
  const icon = useAnimatedStyle(() => ({
    transform: [{ perspective: 400 }, { translateY: -s.value * (center ? 0 : 3) }, { scale: 1 + s.value * 0.12 }, { rotateY: `${spin.value}deg` }],
  }));
  const label = useAnimatedStyle(() => ({ opacity: 0.55 + s.value * 0.45 }));
  const [off, on, text] = ICONS[name] ?? ['ellipse-outline', 'ellipse', name];
  if (center) {
    return (
      <Pressable onPress={onPress} style={styles.item}>
        <Animated.View style={[styles.center, icon]}>
          <LinearGradient colors={['#9B7BFF', '#00D4FF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 20 }]} />
          <Ionicons name={on} size={24} color={C.white} />
        </Animated.View>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={onPress} style={styles.item}>
      <Animated.View style={icon}>
        <Ionicons name={focused ? on : off} size={22} color={focused ? C.white : C.text2} />
      </Animated.View>
      <Animated.View style={label}>
        <Txt v="tiny" color={focused ? C.white : C.text2} style={{ marginTop: 3 }}>
          {text}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

/** Floating glass tab bar with a sliding glow indicator and 3D icon spins. */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const [w, setW] = useState(0);
  const n = state.routes.length;
  const seg = w / n;
  const centerIdx = state.routes.findIndex((r) => r.name === 'ai');
  const ind = useAnimatedStyle(() => ({
    width: seg * 0.5,
    opacity: state.index === centerIdx ? 0 : 1,
    transform: [{ translateX: withSpring(state.index * seg + seg * 0.25, { damping: 16, stiffness: 180 }) }],
  }));
  const Bg = Platform.OS === 'ios' ? BlurView : View;
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <Bg intensity={45} tint="dark" style={styles.bar} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Animated.View style={[styles.indicator, ind]}>
            <LinearGradient colors={['#7C5CFF', '#00D4FF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        )}
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          return (
            <TabItem
              key={route.key}
              name={route.name}
              focused={focused}
              center={i === centerIdx}
              onPress={() => {
                const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !ev.defaultPrevented) {
                  haptic.light();
                  navigateToTab(route.key);
                }
              }}
            />
          );
        })}
      </Bg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14 },
  bar: {
    flexDirection: 'row',
    height: 68,
    borderRadius: R.xl,
    overflow: 'hidden',
    backgroundColor: Platform.OS === 'ios' ? 'rgba(17,20,29,0.55)' : 'rgba(17,20,29,0.97)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  center: { width: 50, height: 50, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: '#7C5CFF', shadowOpacity: 0.7, shadowRadius: 14, elevation: 10 },
  indicator: { position: 'absolute', top: 0, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, overflow: 'hidden' },
});
