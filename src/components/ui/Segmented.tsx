import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { C, R } from '@/theme';

import { Txt } from './Txt';

/** Segmented control with a springy sliding pill. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  labels,
  tint = C.accent,
  small,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  labels?: Partial<Record<T, string>>;
  tint?: string;
  small?: boolean;
}) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.indexOf(value));
  const seg = w / options.length;
  const pill = useAnimatedStyle(() => ({
    width: seg - 4,
    transform: [{ translateX: withSpring(idx * seg + 2, { damping: 18, stiffness: 220 }) }],
  }));
  return (
    <View style={[styles.wrap, small && { height: 32 }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && <Animated.View style={[styles.pill, { backgroundColor: tint }, pill]} />}
      {options.map((o) => (
        <Pressable
          key={o}
          style={styles.item}
          onPress={() => {
            if (o !== value) haptic.tap();
            onChange(o);
          }}>
          <Txt v={small ? 'small' : 'label'} color={o === value ? C.white : C.text2} style={{ fontWeight: '700' }}>
            {labels?.[o] ?? o}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', height: 38, backgroundColor: C.card, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  pill: { position: 'absolute', top: 2, bottom: 2, borderRadius: R.pill },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
