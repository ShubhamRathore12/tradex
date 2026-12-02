import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { C, R, S } from '@/theme';

/** Bottom sheet with a dimmed backdrop and a springy slide-up. */
export function Sheet({ open, onClose, title, subtitle, children }: { open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode }) {
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View entering={FadeIn.duration(180)} style={StyleSheet.absoluteFill}>
          <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <View style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
          <Animated.View entering={SlideInDown.springify().damping(18)} style={[styles.sheet, { paddingBottom: ins.bottom + S.lg }]}>
            <View style={styles.grab} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: S.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt v="h3">{title}</Txt>
                {subtitle ? <Txt v="small">{subtitle}</Txt> : null}
              </View>
              <Press3D onPress={onClose} style={styles.close} accessibilityLabel="Close">
                <Ionicons name="close" size={18} color={C.text} />
              </Press3D>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: S.md, paddingTop: S.md }} style={{ maxHeight: 560 }}>
              {children}
            </ScrollView>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Stepper({ value, onChange, min = 1, max = 9999, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label?: string }) {
  return (
    <View style={styles.stepper}>
      <Press3D onPress={() => onChange(Math.max(min, value - 1))} style={styles.stepBtn} accessibilityLabel="Decrease">
        <Ionicons name="remove" size={20} color={C.text} />
      </Press3D>
      <View style={{ alignItems: 'center', flex: 1 }}>
        <Txt v="numLg">{value}</Txt>
        {label ? <Txt v="tiny">{label}</Txt> : null}
      </View>
      <Press3D onPress={() => onChange(Math.min(max, value + 1))} style={styles.stepBtn} accessibilityLabel="Increase">
        <Ionicons name="add" size={20} color={C.text} />
      </Press3D>
    </View>
  );
}

export function KV({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
      <Txt v="label">{k}</Txt>
      <Txt v="num" color={color}>
        {v}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: C.bg2, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, borderWidth: 1, borderColor: C.border, padding: S.lg, gap: S.sm },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.border, marginBottom: S.sm },
  close: { width: 34, height: 34, borderRadius: 12, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.border, padding: 6 },
  stepBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
});
