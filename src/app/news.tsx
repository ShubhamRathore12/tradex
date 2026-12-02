import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';

import { Chip, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { NEWS } from '@/data/assets';
import { C, R, S } from '@/theme';

const SENT = { bullish: C.up, bearish: C.down, neutral: C.text2 };

export default function News() {
  const [filter, setFilter] = useState<'all' | 'bullish' | 'bearish' | 'neutral'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const list = NEWS.filter((n) => filter === 'all' || n.sentiment === filter);
  const bull = NEWS.filter((n) => n.sentiment === 'bullish').length;
  const bear = NEWS.filter((n) => n.sentiment === 'bearish').length;
  return (
    <Screen>
      <Header back title="News & sentiment" subtitle="AI-tagged market headlines" />
      <View style={styles.meter}>
        <View style={{ flex: bull, backgroundColor: C.up }} />
        <View style={{ flex: NEWS.length - bull - bear, backgroundColor: C.text3 }} />
        <View style={{ flex: bear, backgroundColor: C.down }} />
      </View>
      <Row style={{ justifyContent: 'space-between', marginTop: -S.sm }}>
        <Txt v="small" color={C.up}>
          {bull} bullish
        </Txt>
        <Txt v="small">Market mood: {bull > bear ? 'Risk-on' : bull < bear ? 'Risk-off' : 'Mixed'}</Txt>
        <Txt v="small" color={C.down}>
          {bear} bearish
        </Txt>
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(['all', 'bullish', 'bearish', 'neutral'] as const).map((f) => (
          <Chip key={f} label={f[0].toUpperCase() + f.slice(1)} active={filter === f} onPress={() => setFilter(f)} />
        ))}
      </ScrollView>
      {list.map((n, i) => (
        <Animated.View key={n.id} entering={FadeInDown.delay(i * 50)} layout={LinearTransition.springify()}>
          <Press3D onPress={() => setOpen(open === n.id ? null : n.id)} depth={0.5} style={styles.card}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={[styles.tag, { backgroundColor: SENT[n.sentiment] + '22' }]}>
                <Txt v="tiny" color={SENT[n.sentiment]}>
                  {n.sentiment.toUpperCase()}
                </Txt>
              </View>
              <Txt v="tiny">
                {n.source} · {n.minsAgo}m ago
              </Txt>
            </Row>
            <Txt v="h3">{n.title}</Txt>
            {open === n.id && (
              <Animated.View entering={FadeIn.duration(300)} style={{ gap: S.sm }}>
                <Txt v="body" color={C.text2}>
                  {n.body}
                </Txt>
              </Animated.View>
            )}
            <Row style={{ flexWrap: 'wrap' }}>
              {n.symbols.map((s) => (
                <Press3D key={s} onPress={() => router.push(`/asset/${s}`)} style={styles.sym}>
                  <Txt v="label" color={C.accent2}>
                    ${s}
                  </Txt>
                </Press3D>
              ))}
            </Row>
          </Press3D>
        </Animated.View>
      ))}
      <Txt v="tiny" style={{ textAlign: 'center' }}>
        Sample headlines for demo purposes. Connect a news API for live feeds.
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  meter: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  card: { padding: S.lg, gap: S.sm, borderRadius: R.lg, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: R.pill },
  sym: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: C.accentDim },
});
