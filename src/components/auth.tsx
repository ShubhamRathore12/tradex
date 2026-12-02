import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Coin3D } from '@/components/ui/fx';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import type { PwCheck } from '@/lib/validate';
import { C, R, S } from '@/theme';

export function AuthShell({ title, subtitle, children, back, coin = true }: { title: string; subtitle?: string; children: ReactNode; back?: () => void; coin?: boolean }) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={['#24135E', '#0B0A1F', C.bg]} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: ins.top + S.md, paddingBottom: ins.bottom + S.xl, paddingHorizontal: S.xl, gap: S.lg, flexGrow: 1 }}>
          {back ? (
            <Press3D onPress={back} style={styles.back} accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={20} color={C.text} />
            </Press3D>
          ) : null}
          {coin ? (
            <View style={{ alignItems: 'center', marginTop: back ? 0 : S.xl }}>
              <Coin3D size={72} speed={2600} />
            </View>
          ) : null}
          <Animated.View entering={FadeInDown.springify().damping(16)} style={{ gap: 6 }}>
            <Txt v="h1">{title}</Txt>
            {subtitle ? <Txt v="label">{subtitle}</Txt> : null}
          </Animated.View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Text input with icon, error line and password reveal. */
export function AuthField({
  icon,
  label,
  error,
  secure,
  ...p
}: React.ComponentProps<typeof TextInput> & { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; error?: string; secure?: boolean }) {
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt v="label">{label}</Txt>
      <View style={[styles.field, focus && { borderColor: C.accent }, !!error && { borderColor: C.down }]}>
        <Ionicons name={icon} size={18} color={focus ? C.accent : C.text3} />
        <TextInput
          placeholderTextColor={C.text3}
          style={styles.input}
          secureTextEntry={secure && !show}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          autoCorrect={false}
          {...p}
        />
        {secure ? (
          <Press3D onPress={() => setShow((s) => !s)} hitSlop={10} accessibilityLabel={show ? 'Hide password' : 'Show password'}>
            <Ionicons name={show ? 'eye-off' : 'eye'} size={18} color={C.text2} />
          </Press3D>
        ) : null}
      </View>
      {error ? (
        <Txt v="small" color={C.down}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

export function PwMeter({ check }: { check: PwCheck }) {
  const colors = [C.border, C.down, '#FF8A3D', C.gold, C.up];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[1, 2, 3, 4].map((i) => (
          <View key={i} style={[styles.seg, { backgroundColor: i <= check.score ? colors[check.score] : C.card2 }]} />
        ))}
      </View>
      {check.score > 0 ? (
        <Txt v="small" color={colors[check.score]}>
          {check.label}
        </Txt>
      ) : null}
      <View style={{ gap: 3 }}>
        {check.rules.map((r) => (
          <View key={r.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={r.ok ? 'checkmark-circle' : 'ellipse-outline'} size={13} color={r.ok ? C.up : C.text3} />
            <Txt v="small" color={r.ok ? C.text2 : C.text3}>
              {r.text}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

/** 6-box OTP input backed by one hidden TextInput (supports paste + SMS autofill). */
export function OtpBoxes({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: boolean }) {
  const ref = useRef<TextInputInstance>(null);
  const x = useSharedValue(0);
  useEffect(() => {
    if (error) x.value = withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 50 }), withTiming(-6, { duration: 50 }), withSpring(0));
  }, [error, x]);
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Press3D onPress={() => ref.current?.focus()} feedback="none">
      <Animated.View style={[{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }, shake]}>
        {Array.from({ length: 6 }).map((_, i) => {
          const ch = value[i] ?? '';
          const active = i === value.length;
          return (
            <View key={i} style={[styles.box, active && { borderColor: C.accent, backgroundColor: C.accentDim }, error && { borderColor: C.down }]}>
              <Txt v="numLg">{ch}</Txt>
            </View>
          );
        })}
      </Animated.View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus
        maxLength={6}
        style={styles.hidden}
        accessibilityLabel="One-time code"
      />
    </Press3D>
  );
}

/** Numeric keypad with 4 animated dots. Calls onComplete with the PIN. */
export function PinPad({ onComplete, error, busy, extra }: { onComplete: (pin: string) => void; error?: string; busy?: boolean; extra?: ReactNode }) {
  const [pin, setPin] = useState('');
  const x = useSharedValue(0);
  const [errSeen, setErrSeen] = useState(error);
  if (error !== errSeen) {
    setErrSeen(error);
    if (error) setPin('');
  }
  useEffect(() => {
    if (error) {
      haptic.error();
      x.value = withSequence(withTiming(-12, { duration: 50 }), withTiming(12, { duration: 50 }), withTiming(-8, { duration: 50 }), withSpring(0));
    }
  }, [error, x]);
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const press = (d: string) => {
    if (busy) return;
    if (d === 'del') return setPin((p) => p.slice(0, -1));
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) setTimeout(() => onComplete(next), 120);
  };
  return (
    <View style={{ gap: S.xl, alignItems: 'center' }}>
      <Animated.View style={[{ flexDirection: 'row', gap: 18 }, shake]}>
        {[0, 1, 2, 3].map((i) => (
          <Dot key={i} on={i < pin.length} err={!!error && pin.length === 0} />
        ))}
      </Animated.View>
      <View style={{ minHeight: 18 }}>
        {error ? (
          <Txt v="small" color={C.down} style={{ textAlign: 'center' }}>
            {error}
          </Txt>
        ) : null}
      </View>
      <View style={styles.pad}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0', 'del'].map((k) =>
          k === 'x' ? (
            <View key={k} style={styles.key}>
              {extra}
            </View>
          ) : (
            <Press3D key={k} onPress={() => press(k)} style={styles.key} depth={2} accessibilityLabel={k === 'del' ? 'Delete' : k}>
              {k === 'del' ? <Ionicons name="backspace-outline" size={24} color={C.text} /> : <Txt style={{ fontSize: 28, fontWeight: '600', color: C.text }}>{k}</Txt>}
            </Press3D>
          ),
        )}
      </View>
    </View>
  );
}

function Dot({ on, err }: { on: boolean; err: boolean }) {
  const st = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(on ? 1.15 : 1, { damping: 10 }) }] }));
  return <Animated.View style={[styles.dot, on && { backgroundColor: C.accent, borderColor: C.accent }, err && { borderColor: C.down }, st]} />;
}

const styles = StyleSheet.create({
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(17,20,29,0.9)', borderRadius: R.md, borderWidth: 1, borderColor: C.border, paddingHorizontal: S.md, height: 54 },
  input: { flex: 1, color: C.text, fontSize: 16, fontWeight: '600', height: '100%' },
  seg: { flex: 1, height: 5, borderRadius: 3 },
  box: { flex: 1, height: 58, borderRadius: R.md, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  hidden: { position: 'absolute', opacity: 0.01, width: 1, height: 1 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', width: 300, justifyContent: 'space-between', rowGap: 14 },
  key: { width: 88, height: 68, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.04)' },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: C.text3 },
});
