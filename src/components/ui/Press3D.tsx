import type { ReactNode } from 'react';
import { Platform, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';

const AP = Animated.createAnimatedComponent(Pressable);

/**
 * Pressable with a springy 3D "push in" effect: scales down and tilts back
 * on the X axis with perspective, then springs back.
 */
export function Press3D({
  children,
  onPress,
  onLongPress,
  style,
  depth = 1,
  disabled,
  feedback = 'tap',
  hitSlop,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  depth?: number;
  disabled?: boolean;
  feedback?: 'tap' | 'light' | 'medium' | 'none';
  hitSlop?: number;
  accessibilityLabel?: string;
}) {
  const p = useSharedValue(0);
  const a = useAnimatedStyle(() => ({
    transform: [
      { perspective: 600 },
      { scale: 1 - p.value * 0.045 * depth },
      { rotateX: `${p.value * 8 * depth}deg` },
    ],
    opacity: disabled ? 0.45 : 1 - p.value * 0.08,
  }));
  return (
    <AP
      disabled={disabled}
      hitSlop={hitSlop}
      // role is native-only: on web it renders <button>, and our cards nest pressables
      accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        p.value = withSpring(1, { damping: 15, stiffness: 400 });
      }}
      onPressOut={() => {
        p.value = withSpring(0, { damping: 10, stiffness: 260 });
      }}
      onPress={() => {
        if (feedback !== 'none') haptic[feedback]();
        onPress?.();
      }}
      onLongPress={onLongPress ? () => (haptic.medium(), onLongPress()) : undefined}
      style={[style, a]}>
      {children}
    </AP>
  );
}
