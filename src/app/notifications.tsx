import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Empty, Header, Screen, type IconName } from '@/components/ui/kit';
import { Txt } from '@/components/ui/Txt';
import { useApp, type Notification } from '@/store/app';
import { C, R, S, fmt } from '@/theme';

const ICON: Record<Notification['kind'], [IconName, string]> = {
  order: ['receipt', C.up],
  alert: ['notifications', C.gold],
  sip: ['repeat', C.accent2],
  system: ['information-circle', C.accent],
};

export default function Notifications() {
  const items = useApp((s) => s.notifications);
  const markRead = useApp((s) => s.markRead);
  useEffect(() => {
    const t = setTimeout(markRead, 1200);
    return () => clearTimeout(t);
  }, [markRead]);
  return (
    <Screen>
      <Header back title="Notifications" subtitle={`${items.filter((n) => !n.read).length} unread`} />
      {items.length === 0 ? (
        <Empty icon="notifications-off-outline" title="All caught up" />
      ) : (
        items.map((n, i) => (
          <Animated.View key={n.id} entering={FadeInDown.delay(Math.min(i, 12) * 40)} style={[styles.row, !n.read && { borderColor: C.accent }]}>
            <View style={[styles.icon, { backgroundColor: ICON[n.kind][1] + '22' }]}>
              <Ionicons name={ICON[n.kind][0]} size={18} color={ICON[n.kind][1]} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="title">{n.title}</Txt>
              <Txt v="small">{n.body}</Txt>
              <Txt v="tiny">{fmt.time(n.t)}</Txt>
            </View>
            {!n.read && <View style={styles.dot} />}
          </Animated.View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent, marginTop: 6 },
});
