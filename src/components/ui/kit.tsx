import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ASSET_MAP } from '@/data/assets';
import { C, R, S, fmt } from '@/theme';

import { Press3D } from './Press3D';
import { Txt } from './Txt';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Screen({
  children,
  scroll = true,
  padTop = true,
  contentStyle,
  refreshControl,
}: {
  children: ReactNode;
  scroll?: boolean;
  padTop?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  refreshControl?: ComponentProps<typeof ScrollView>['refreshControl'];
}) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={['#151033', C.bg]} style={styles.glow} pointerEvents="none" />
      {scroll ? (
        <ScrollView
          refreshControl={refreshControl}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ paddingTop: padTop ? ins.top + S.sm : 0, paddingBottom: ins.bottom + 110, paddingHorizontal: S.lg, gap: S.lg }, contentStyle]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingTop: padTop ? ins.top + S.sm : 0 }, contentStyle]}>{children}</View>
      )}
    </View>
  );
}

export function Header({ title, subtitle, right, back }: { title: string; subtitle?: string; right?: ReactNode; back?: boolean }) {
  return (
    <View style={styles.header}>
      {back && (
        <Press3D onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={20} color={C.text} />
        </Press3D>
      )}
      <View style={{ flex: 1 }}>
        <Txt v={back ? 'h3' : 'h1'}>{title}</Txt>
        {subtitle ? <Txt v="small">{subtitle}</Txt> : null}
      </View>
      {right}
    </View>
  );
}

export function IconBtn({ name, onPress, color = C.text, badge }: { name: IconName; onPress?: () => void; color?: string; badge?: number }) {
  return (
    <Press3D onPress={onPress} style={styles.iconBtn}>
      <Ionicons name={name} size={19} color={color} />
      {badge ? (
        <View style={styles.badge}>
          <Txt v="tiny" color={C.white} style={{ fontSize: 9 }}>
            {badge > 9 ? '9+' : badge}
          </Txt>
        </View>
      ) : null}
    </Press3D>
  );
}

export function Card({ children, style, delay = 0, glow }: { children: ReactNode; style?: StyleProp<ViewStyle>; delay?: number; glow?: boolean }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(16)} style={[styles.card, glow && styles.cardGlow, style]}>
      {children}
    </Animated.View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.section}>
      <Txt v="h3">{title}</Txt>
      {action ? (
        <Press3D onPress={onAction} hitSlop={10}>
          <Txt v="label" color={C.accent2}>
            {action}
          </Txt>
        </Press3D>
      ) : null}
    </View>
  );
}

export function AssetLogo({ symbol, size = 40 }: { symbol: string; size?: number }) {
  const a = ASSET_MAP[symbol];
  const color = a?.color ?? C.accent;
  const label = symbol.length > 4 ? symbol.slice(0, 3) : symbol.slice(0, 4);
  return (
    <LinearGradient
      colors={[color, shade(color)]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 3, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' }}>
      <Txt style={{ color: C.white, fontWeight: '900', fontSize: size * (label.length > 3 ? 0.24 : 0.3), letterSpacing: -0.5 }}>{label}</Txt>
    </LinearGradient>
  );
}

function shade(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 70);
  const g = Math.max(0, ((n >> 8) & 255) - 70);
  const b = Math.max(0, (n & 255) - 70);
  return `rgb(${r},${g},${b})`;
}

export function ChangePill({ pct, size = 'md' }: { pct: number; size?: 'sm' | 'md' }) {
  const up = pct >= 0;
  return (
    <View style={[styles.pill, { backgroundColor: up ? C.upDim : C.downDim }, size === 'sm' && { paddingHorizontal: 6, paddingVertical: 2 }]}>
      <Ionicons name={up ? 'caret-up' : 'caret-down'} size={size === 'sm' ? 9 : 11} color={up ? C.up : C.down} />
      <Txt v={size === 'sm' ? 'small' : 'label'} color={up ? C.up : C.down} style={{ fontWeight: '800', fontVariant: ['tabular-nums'] }}>
        {fmt.pct(pct).replace('+', '').replace('-', '')}
      </Txt>
    </View>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  return (
    <Press3D onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      {icon ? <Ionicons name={icon} size={13} color={active ? C.white : C.text2} /> : null}
      <Txt v="label" color={active ? C.white : C.text2}>
        {label}
      </Txt>
    </Press3D>
  );
}

export function GradientButton({
  title,
  onPress,
  colors = ['#7C5CFF', '#00D4FF'],
  icon,
  disabled,
  style,
}: {
  title: string;
  onPress?: () => void;
  colors?: readonly [string, string, ...string[]];
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Press3D onPress={onPress} disabled={disabled} feedback="medium" style={style}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gbtn}>
        {icon ? <Ionicons name={icon} size={18} color={C.white} /> : null}
        <Txt v="title" color={C.white}>
          {title}
        </Txt>
      </LinearGradient>
    </Press3D>
  );
}

export function Field({ label, suffix, style, ...p }: TextInputProps & { label?: string; suffix?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Txt v="label">{label}</Txt> : null}
      <View style={styles.field}>
        <TextInput placeholderTextColor={C.text3} style={[styles.input, style]} {...p} />
        {suffix ? <Txt v="label">{suffix}</Txt> : null}
      </View>
    </View>
  );
}

export function Empty({ icon, title, body, action, onAction }: { icon: IconName; title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={28} color={C.accent} />
      </View>
      <Txt v="title">{title}</Txt>
      {body ? (
        <Txt v="small" style={{ textAlign: 'center' }}>
          {body}
        </Txt>
      ) : null}
      {action ? <GradientButton title={action} onPress={onAction} style={{ marginTop: S.sm, alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

export function Row({ children, style, gap = S.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1, minWidth: '45%', gap: 2 }}>
      <Txt v="tiny">{label.toUpperCase()}</Txt>
      <Txt v="num" color={color}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 360 },
  header: { flexDirection: 'row', alignItems: 'center', gap: S.md, marginTop: S.xs },
  iconBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.down, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: S.lg, borderWidth: 1, borderColor: C.border },
  cardGlow: { shadowColor: C.accent, shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: -S.xs },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 8, paddingVertical: 4, borderRadius: R.pill },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  chipActive: { backgroundColor: C.accent, borderColor: C.accent },
  gbtn: { height: 52, borderRadius: R.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg2, borderRadius: R.md, borderWidth: 1, borderColor: C.border, paddingHorizontal: S.md, height: 50 },
  input: { flex: 1, color: C.text, fontSize: 16, fontWeight: '600', height: '100%' },
  empty: { alignItems: 'center', gap: S.sm, paddingVertical: S.xl, paddingHorizontal: S.lg },
  emptyIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: C.accentDim, alignItems: 'center', justifyContent: 'center', marginBottom: S.xs },
});
