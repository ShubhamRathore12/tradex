import { StyleSheet, Text, type TextProps } from 'react-native';

import { C, mono } from '@/theme';

type Variant = 'h1' | 'h2' | 'h3' | 'title' | 'body' | 'label' | 'small' | 'tiny' | 'num' | 'numLg' | 'numXl';

export function Txt({ v = 'body', color, style, ...p }: TextProps & { v?: Variant; color?: string }) {
  return <Text {...p} style={[st[v], color ? { color } : null, style]} />;
}

const st = StyleSheet.create({
  h1: { fontSize: 30, fontWeight: '800', color: C.text, letterSpacing: -0.8 },
  h2: { fontSize: 22, fontWeight: '800', color: C.text, letterSpacing: -0.4 },
  h3: { fontSize: 17, fontWeight: '700', color: C.text },
  title: { fontSize: 15, fontWeight: '700', color: C.text },
  body: { fontSize: 14, color: C.text, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '600', color: C.text2 },
  small: { fontSize: 12, color: C.text2 },
  tiny: { fontSize: 10.5, color: C.text3, fontWeight: '600', letterSpacing: 0.4 },
  num: { fontSize: 14, fontWeight: '700', color: C.text, fontVariant: ['tabular-nums'] },
  numLg: { fontSize: 22, fontWeight: '800', color: C.text, fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  numXl: { fontSize: 38, fontWeight: '800', color: C.text, fontVariant: ['tabular-nums'], letterSpacing: -1.2, fontFamily: undefined },
});

export const monoStyle = { fontFamily: mono };
