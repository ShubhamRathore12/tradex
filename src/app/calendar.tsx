import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Header, Row, Screen } from '@/components/ui/kit';
import { Txt } from '@/components/ui/Txt';
import { CALENDAR } from '@/data/assets';
import { C, R, S } from '@/theme';

const FLAG: Record<string, string> = { US: '🇺🇸', IN: '🇮🇳', EU: '🇪🇺', UK: '🇬🇧' };

export default function Calendar() {
  const [today] = useState(() => Date.now());
  const days = [...new Set(CALENDAR.map((e) => e.day))];
  return (
    <Screen>
      <Header back title="Economic calendar" subtitle="High-impact events this week" />
      {days.map((d, di) => {
        const date = new Date(today + d * 86400e3);
        return (
          <View key={d} style={{ gap: S.sm }}>
            <Txt v="label" color={C.accent2}>
              {d === 0 ? 'TODAY' : d === 1 ? 'TOMORROW' : date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).toUpperCase()}
            </Txt>
            {CALENDAR.filter((e) => e.day === d).map((e, i) => (
              <Animated.View key={e.id} entering={FadeInDown.delay(di * 80 + i * 40)} style={styles.row}>
                <View style={{ width: 52 }}>
                  <Txt v="num">{e.time}</Txt>
                  <Txt v="small">
                    {FLAG[e.country] ?? ''} {e.country}
                  </Txt>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt v="title">{e.title}</Txt>
                  <Row gap={S.md}>
                    {e.forecast ? <Txt v="small">Fcst {e.forecast}</Txt> : null}
                    {e.previous ? <Txt v="small">Prev {e.previous}</Txt> : null}
                  </Row>
                </View>
                <Row gap={2}>
                  {[1, 2, 3].map((k) => (
                    <View key={k} style={[styles.bar, { height: 6 + k * 4, backgroundColor: k <= e.impact ? (e.impact === 3 ? C.down : e.impact === 2 ? C.gold : C.up) : C.card2 }]} />
                  ))}
                </Row>
              </Animated.View>
            ))}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  bar: { width: 5, borderRadius: 2, alignSelf: 'flex-end' },
});
