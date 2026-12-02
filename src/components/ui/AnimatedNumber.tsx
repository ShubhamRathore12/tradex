import { useEffect, useRef, useState } from 'react';
import type { TextProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { C } from '@/theme';

import { Txt } from './Txt';

/** Number that tweens smoothly to its new value and briefly flashes green/red. */
export function AnimatedNumber({
  value,
  format,
  v = 'num',
  color,
  flash = true,
  duration = 450,
  style,
}: {
  value: number;
  format: (n: number) => string;
  v?: 'num' | 'numLg' | 'numXl' | 'h2' | 'title';
  color?: string;
  flash?: boolean;
  duration?: number;
  style?: TextProps['style'];
}) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const flashV = useSharedValue(0);
  const dir = useSharedValue(0);

  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    dir.value = value > start ? 1 : -1;
    if (flash) flashV.value = withSequence(withTiming(1, { duration: 80 }), withTiming(0, { duration: 650 }));
    const t0 = Date.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      const cur = start + (value - start) * e;
      setShown(cur);
      from.current = cur;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, flash, flashV, dir]);

  const a = useAnimatedStyle(() => ({
    backgroundColor: dir.value > 0 ? `rgba(22,224,138,${flashV.value * 0.22})` : `rgba(255,77,106,${flashV.value * 0.22})`,
    borderRadius: 6,
    transform: [{ scale: 1 + flashV.value * 0.03 }],
  }));

  return (
    <Animated.View style={[{ alignSelf: 'flex-start' }, a]}>
      <Txt v={v} color={color ?? C.text} style={style}>
        {format(shown)}
      </Txt>
    </Animated.View>
  );
}
