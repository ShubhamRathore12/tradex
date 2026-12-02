import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { SuccessBurst } from '@/components/ui/fx';
import { Card, Empty, Field, GradientButton, Header, Row, Screen, Stat } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { KV, Sheet, Stepper } from '@/components/ui/Sheet';
import { Txt } from '@/components/ui/Txt';
import { fmtDay, ipoDates, ipoPhase, IPO_MAP, IPO_STATUS as STATUS } from '@/data/ipo';
import { haptic } from '@/lib/haptics';
import { isUpi } from '@/lib/validate';
import { useApp } from '@/store/app';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, G, R, S, fmt } from '@/theme';

export default function IpoDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ipo = IPO_MAP[id ?? ''];
  const now = usePrices((s) => s.lastTick);
  const fx = usePrices((s) => s.prices.USDINR);
  const apps = useApp((s) => s.ipoApps);
  const apply = useApp((s) => s.applyIpo);
  const approve = useApp((s) => s.approveMandate);
  const cancel = useApp((s) => s.cancelIpo);
  const [open, setOpen] = useState(false);
  const [lots, setLots] = useState(1);
  const [cutoff, setCutoff] = useState(true);
  const [bid, setBid] = useState('');
  const [upi, setUpi] = useState('');
  const [mandateFor, setMandateFor] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!ipo) return <Screen><Header back title="IPO" /><Empty icon="alert-circle" title="IPO not found" /></Screen>;

  const d = ipoDates(ipo, now);
  const ph = ipoPhase(ipo, now);
  const app = apps.find((a) => a.ipoId === ipo.id && a.status !== 'cancelled');
  const price = cutoff ? ipo.bandHi : Number(bid) || 0;
  const amount = lots * ipo.lot * price;
  const maxLots = Math.max(1, Math.floor(200000 / (ipo.lot * ipo.bandHi)));
  const timeline = [
    { label: 'Bidding opens', t: d.open },
    { label: 'Bidding closes', t: d.close },
    { label: 'Allotment', t: d.close + 86400e3 },
    { label: 'Listing', t: d.list },
  ];

  const submit = () => {
    if (!isUpi(upi)) return toast({ kind: 'error', title: 'Enter a valid UPI ID', body: 'e.g. name@okbank' });
    const r = apply(ipo.id, lots, price, upi.trim(), fx);
    if (!r.ok || !r.id) {
      haptic.error();
      return toast({ kind: 'error', title: 'Could not apply', body: r.msg });
    }
    haptic.success();
    setOpen(false);
    setMandateFor(r.id);
  };

  return (
    <Screen>
      <Header back title={ipo.name} subtitle={`${ipo.kind} IPO · ${ipo.issueSize}`} />

      <Card glow>
        <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
          <Stat label="Price band" value={`₹${ipo.bandLo}-${ipo.bandHi}`} />
          <Stat label="Lot size" value={`${ipo.lot} shares`} />
          <Stat label="Min invest" value={fmt.inr(ipo.lot * ipo.bandHi, 0)} />
          <Stat label="Est. listing" value={fmt.pct(ipo.gmpPct)} color={ipo.gmpPct >= 0 ? C.up : C.down} />
          <Stat label="Subscribed" value={ipo.subscribed ? `${ipo.subscribed}x` : '-'} color={C.accent2} />
          <Stat label="Revenue / PAT" value={`${ipo.revenue} / ${ipo.profit}`} />
        </Row>
      </Card>

      <Card delay={60}>
        <Txt v="h3" style={{ marginBottom: S.md }}>
          Timeline
        </Txt>
        {timeline.map((s, i) => {
          const passed = now >= s.t;
          return (
            <Row key={s.label} style={{ alignItems: 'flex-start' }}>
              <View style={{ alignItems: 'center', width: 18 }}>
                <View style={[styles.dot, passed && { backgroundColor: C.up, borderColor: C.up }]} />
                {i < timeline.length - 1 ? <View style={[styles.vline, passed && { backgroundColor: C.up }]} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: S.md }}>
                <Txt v="title">{s.label}</Txt>
                <Txt v="small">{fmtDay(s.t)}</Txt>
              </View>
            </Row>
          );
        })}
      </Card>

      <Card delay={100}>
        <Txt v="h3" style={{ marginBottom: S.sm }}>
          About
        </Txt>
        <Txt v="body" color={C.text2}>
          {ipo.about}
        </Txt>
      </Card>

      {app ? (
        <Card delay={120} style={{ borderColor: STATUS[app.status].color + '66' }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="h3">Your application</Txt>
            <Txt v="label" color={STATUS[app.status].color}>
              {STATUS[app.status].label}
            </Txt>
          </Row>
          <View style={{ marginTop: S.sm }}>
            <KV k="Bid" v={`${app.lots} lot(s) @ ₹${app.price}`} />
            <KV k="Amount blocked" v={`${fmt.inr(app.amountInr, 0)} (${fmt.usd(app.amountUsd)})`} />
            <KV k="UPI" v={app.upi} />
            {app.listPrice ? <KV k="Listed at" v={`₹${app.listPrice}`} color={app.listPrice >= app.price ? C.up : C.down} /> : null}
            {app.pnlUsd != null ? <KV k="Listing P&L" v={fmt.signedUsd(app.pnlUsd)} color={app.pnlUsd >= 0 ? C.up : C.down} /> : null}
          </View>
          {app.status === 'mandate' ? <GradientButton title="Approve UPI mandate" icon="phone-portrait" colors={G.gold} onPress={() => setMandateFor(app.id)} style={{ marginTop: S.md }} /> : null}
          {app.status === 'mandate' || app.status === 'applied' ? (
            <Press3D
              onPress={() => {
                cancel(app.id);
                toast({ kind: 'info', title: 'Application cancelled', body: 'Blocked funds released' });
              }}
              style={{ alignSelf: 'center', marginTop: S.md }}>
              <Txt v="label" color={C.down}>
                Cancel application
              </Txt>
            </Press3D>
          ) : null}
        </Card>
      ) : ph === 'open' ? (
        <GradientButton title="Apply now" icon="rocket" onPress={() => setOpen(true)} />
      ) : (
        <Card>
          <Txt v="small" style={{ textAlign: 'center' }}>
            {ph === 'upcoming' ? `Bidding opens on ${fmtDay(d.open)}.` : 'Bidding for this IPO has closed.'}
          </Txt>
        </Card>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title={`Apply · ${ipo.symbol}`} subtitle={`Retail individual investor · max ${maxLots} lots`}>
        <Stepper value={lots} onChange={setLots} max={maxLots} label={`LOTS · ${lots * ipo.lot} SHARES`} />
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Txt v="title">Bid at cut-off price</Txt>
            <Txt v="small">Get allotted at the final issue price</Txt>
          </View>
          <Switch value={cutoff} onValueChange={setCutoff} trackColor={{ true: C.accent, false: C.card2 }} />
        </Row>
        {!cutoff ? <Field label={`Bid price (₹${ipo.bandLo}-${ipo.bandHi})`} value={bid} onChangeText={setBid} keyboardType="decimal-pad" placeholder={String(ipo.bandHi)} /> : null}
        <Field label="UPI ID" value={upi} onChangeText={setUpi} autoCapitalize="none" autoCorrect={false} placeholder="yourname@okbank" />
        <View style={{ backgroundColor: C.card, borderRadius: R.md, padding: S.md }}>
          <KV k="Amount to block" v={fmt.inr(amount, 0)} />
          <KV k="In account currency" v={fmt.usd(amount / (fx || 84))} />
        </View>
        <GradientButton title="Submit bid" icon="send" onPress={submit} disabled={!price} />
        <Txt v="tiny">Money stays blocked in your account (ASBA) and is debited only on allotment.</Txt>
      </Sheet>

      <Sheet open={!!mandateFor} onClose={() => setMandateFor(null)} title="UPI mandate request" subtitle="Simulated UPI app">
        {done ? (
          <View style={{ alignItems: 'center', gap: S.md, paddingVertical: S.lg }}>
            <SuccessBurst />
            <Txt v="h3">Mandate approved</Txt>
            <Txt v="small" style={{ textAlign: 'center' }}>
              Your bid is submitted to the exchange. Allotment result arrives in about 40 seconds (demo timeline).
            </Txt>
            <GradientButton
              title="Done"
              onPress={() => {
                setDone(false);
                setMandateFor(null);
              }}
              style={{ alignSelf: 'stretch' }}
            />
          </View>
        ) : (
          <Animated.View entering={ZoomIn.springify()} style={{ gap: S.md }}>
            <View style={styles.upi}>
              <Ionicons name="phone-portrait" size={28} color={C.accent2} />
              <View style={{ flex: 1 }}>
                <Txt v="title">Block {fmt.inr(apps.find((a) => a.id === mandateFor)?.amountInr ?? amount, 0)}</Txt>
                <Txt v="small">
                  For {ipo.name} IPO · valid till {fmtDay(d.close + 86400e3)}
                </Txt>
              </View>
            </View>
            <Animated.View entering={FadeInDown.delay(100)}>
              <GradientButton
                title="Approve mandate"
                icon="checkmark-circle"
                colors={G.up}
                onPress={() => {
                  if (mandateFor) approve(mandateFor);
                  haptic.success();
                  setDone(true);
                }}
              />
            </Animated.View>
            <Press3D onPress={() => setMandateFor(null)} style={{ alignSelf: 'center' }}>
              <Txt v="label">Decide later</Txt>
            </Press3D>
          </Animated.View>
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: C.text3, backgroundColor: C.bg, marginTop: 4 },
  vline: { width: 2, flex: 1, backgroundColor: C.border, marginVertical: 2 },
  upi: { flexDirection: 'row', gap: S.md, alignItems: 'center', padding: S.md, borderRadius: R.md, backgroundColor: C.card },
});
