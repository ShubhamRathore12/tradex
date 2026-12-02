import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Card, Empty, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { Txt } from '@/components/ui/Txt';
import { fmtDay, ipoDates, ipoPhase, IPO_MAP, IPOS, IPO_STATUS as STATUS, type IpoPhase } from '@/data/ipo';
import { useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { C, R, S, fmt } from '@/theme';


export default function IpoList() {
  const now = usePrices((s) => s.lastTick);
  const apps = useApp((s) => s.ipoApps);
  const [tab, setTab] = useState<'open' | 'upcoming' | 'closed'>('open');
  const list = IPOS.filter((i) => {
    const p: IpoPhase = ipoPhase(i, now);
    return tab === 'closed' ? p === 'closed' || p === 'listed' : p === tab;
  });

  return (
    <Screen>
      <Header back title="IPO" subtitle="Apply with UPI in seconds" />
      <Segmented options={['open', 'upcoming', 'closed'] as const} value={tab} onChange={setTab} labels={{ open: 'Open', upcoming: 'Upcoming', closed: 'Listed' }} />

      {list.length === 0 ? <Empty icon="rocket" title="Nothing here right now" body="Check the other tabs for upcoming and recent listings." /> : null}
      {list.map((i, k) => {
        const d = ipoDates(i, now);
        const ph = ipoPhase(i, now);
        const app = apps.find((a) => a.ipoId === i.id && a.status !== 'cancelled');
        return (
          <Animated.View key={i.id} entering={FadeInDown.delay(k * 60).springify()}>
            <Press3D onPress={() => router.push({ pathname: '/ipo/[id]', params: { id: i.id } })} style={styles.card}>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={[styles.logo, { backgroundColor: i.color + '22', borderColor: i.color + '66' }]}>
                  <Txt v="title" color={i.color}>
                    {i.symbol.slice(0, 2)}
                  </Txt>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt v="title">{i.name}</Txt>
                  <Row gap={6}>
                    <View style={styles.tag}>
                      <Txt v="tiny" color={C.text2}>
                        {i.kind.toUpperCase()}
                      </Txt>
                    </View>
                    <Txt v="small">
                      {ph === 'upcoming' ? `Opens ${fmtDay(d.open)}` : ph === 'open' ? `Closes ${fmtDay(d.close)}` : ph === 'closed' ? `Lists ${fmtDay(d.list)}` : `Listed ${fmtDay(d.list)}`}
                    </Txt>
                  </Row>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.text3} />
              </Row>
              <Row style={{ justifyContent: 'space-between', marginTop: S.md }}>
                <View>
                  <Txt v="tiny">PRICE BAND</Txt>
                  <Txt v="num">
                    ₹{i.bandLo}-{i.bandHi}
                  </Txt>
                </View>
                <View>
                  <Txt v="tiny">MIN INVEST</Txt>
                  <Txt v="num">{fmt.inr(i.bandHi * i.lot, 0)}</Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt v="tiny">{ph === 'listed' ? 'LISTING GAIN' : 'EST. PREMIUM'}</Txt>
                  <Txt v="num" color={i.gmpPct >= 0 ? C.up : C.down}>
                    {fmt.pct(i.gmpPct)}
                  </Txt>
                </View>
              </Row>
              {i.subscribed > 0 ? (
                <View style={{ marginTop: S.sm, gap: 4 }}>
                  <Txt v="tiny">SUBSCRIBED {i.subscribed.toFixed(1)}x</Txt>
                  <View style={styles.bar}>
                    <View style={{ width: `${Math.min(100, (i.subscribed / 20) * 100)}%`, height: '100%', borderRadius: 3, backgroundColor: i.color }} />
                  </View>
                </View>
              ) : null}
              {app ? (
                <View style={[styles.status, { borderColor: STATUS[app.status].color + '66' }]}>
                  <Ionicons name="document-text" size={14} color={STATUS[app.status].color} />
                  <Txt v="small" color={STATUS[app.status].color}>
                    {STATUS[app.status].label}
                  </Txt>
                </View>
              ) : null}
            </Press3D>
          </Animated.View>
        );
      })}

      <Card>
        <Txt v="h3" style={{ marginBottom: S.sm }}>
          My applications
        </Txt>
        {apps.length === 0 ? (
          <Txt v="small">You haven’t applied to any IPO yet.</Txt>
        ) : (
          apps.map((a) => {
            const i = IPO_MAP[a.ipoId];
            return (
              <Press3D key={a.id} onPress={() => router.push({ pathname: '/ipo/[id]', params: { id: a.ipoId } })} style={styles.appRow}>
                <View style={{ flex: 1 }}>
                  <Txt v="title">{i?.name}</Txt>
                  <Txt v="small" color={STATUS[a.status].color}>
                    {STATUS[a.status].label}
                    {a.status === 'listed' && a.listPrice ? ` @ ₹${a.listPrice}` : ''}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt v="num">{fmt.inr(a.amountInr, 0)}</Txt>
                  {a.pnlUsd != null ? (
                    <Txt v="small" color={a.pnlUsd >= 0 ? C.up : C.down}>
                      {fmt.signedUsd(a.pnlUsd)}
                    </Txt>
                  ) : (
                    <Txt v="small">
                      {a.lots} lot{a.lots > 1 ? 's' : ''} @ ₹{a.price}
                    </Txt>
                  )}
                </View>
              </Press3D>
            );
          })
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { padding: S.lg, borderRadius: R.lg, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  logo: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: C.card2 },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.card2, overflow: 'hidden' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: S.md, padding: S.sm, borderRadius: 10, borderWidth: 1 },
  appRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: S.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
});
