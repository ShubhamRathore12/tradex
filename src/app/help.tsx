import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';

import { Card, Field, GradientButton, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { useApp } from '@/store/app';
import { toast } from '@/store/toast';
import { C, R, S } from '@/theme';

const FAQ = [
  { q: 'Is this real money?', a: 'No. TradeX is a paper-trading app: prices are simulated and your $100,000 account is virtual. It is built to practise strategies without risk.' },
  { q: 'How is my account secured?', a: 'Your password and MPIN are stored only as salted, stretched SHA-256 hashes inside the device keychain/keystore. Login supports OTP 2-step verification, 5-attempt lockouts, auto-lock, biometric unlock and screenshot blocking.' },
  { q: 'What is a GTT order?', a: 'Good-Till-Triggered: a standing instruction that places a market order when the price crosses your trigger, valid for one year. OCO GTTs set a target and stop-loss together.' },
  { q: 'Why can’t I trade options?', a: 'F&O must be activated in Profile → KYC & segments after reading the risk disclosure. 9 in 10 individual F&O traders lose money.' },
  { q: 'How do IPO applications work?', a: 'Pick lots and a bid price, enter your UPI ID and approve the mandate. Funds are blocked (ASBA). In this demo, allotment arrives in ~40 seconds and allotted shares are sold on listing.' },
  { q: 'How are rupee products charged?', a: 'Mutual funds, IPOs and F&O are priced in ₹ and converted to your USD account at the live simulated USD/INR rate.' },
  { q: 'How do I enable the full AI assistant?', a: 'Add a Claude API key in Settings. It is stored in the encrypted vault. Without it, the built-in offline analyst answers using chart indicators.' },
  { q: 'I forgot my MPIN', a: 'On the lock screen tap “Forgot MPIN? Log in with password”, then set a new MPIN after logging in.' },
];

export default function Help() {
  const [open, setOpen] = useState<number | null>(0);
  const [q, setQ] = useState('');
  const [ticket, setTicket] = useState('');
  const list = FAQ.filter((f) => !q || (f.q + f.a).toLowerCase().includes(q.toLowerCase()));

  return (
    <Screen>
      <Header back title="Help & support" subtitle="Answers in seconds" />
      <Field placeholder="Search help articles" value={q} onChangeText={setQ} />
      <Row>
        {(
          [
            ['sparkles', 'Ask AI', () => router.push({ pathname: '/ai', params: { q: 'I need help using TradeX: ' } })],
            ['shield-checkmark', 'Security', () => router.push('/security')],
            ['document-text', 'Reports', () => router.push('/reports')],
          ] as const
        ).map(([icon, label, fn]) => (
          <Press3D key={label} onPress={fn} style={styles.quick}>
            <Ionicons name={icon} size={20} color={C.accent} />
            <Txt v="label" color={C.text}>
              {label}
            </Txt>
          </Press3D>
        ))}
      </Row>
      {list.map((f, i) => (
        <Animated.View key={f.q} entering={FadeInDown.delay(i * 30)} layout={LinearTransition.springify()}>
          <Press3D onPress={() => setOpen(open === i ? null : i)} style={styles.faq}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="title" style={{ flex: 1 }}>
                {f.q}
              </Txt>
              <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={18} color={C.text3} />
            </Row>
            {open === i ? (
              <Animated.View entering={FadeIn}>
                <Txt v="body" color={C.text2} style={{ marginTop: S.sm }}>
                  {f.a}
                </Txt>
              </Animated.View>
            ) : null}
          </Press3D>
        </Animated.View>
      ))}
      <Card>
        <Txt v="h3">Still stuck?</Txt>
        <Txt v="small" style={{ marginVertical: S.sm }}>
          Describe the issue and we’ll log a ticket.
        </Txt>
        <Field value={ticket} onChangeText={setTicket} placeholder="What went wrong?" multiline style={{ height: 80, textAlignVertical: 'top', paddingTop: 12 }} />
        <View style={{ height: S.md }} />
        <GradientButton
          title="Raise ticket"
          icon="send"
          disabled={ticket.trim().length < 5}
          onPress={() => {
            const id = `TX-${Math.floor(100000 + Math.random() * 900000)}`;
            useApp.setState((s) => ({ notifications: [{ id, title: `Ticket ${id} created`, body: ticket.trim().slice(0, 120), t: Date.now(), read: false, kind: 'system' as const }, ...s.notifications] }));
            haptic.success();
            toast({ kind: 'success', title: `Ticket ${id} raised`, body: 'Track it in Notifications' });
            setTicket('');
          }}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  quick: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  faq: { padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
});
