import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import { Card, Field, GradientButton, Header, Row, Screen } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Sheet } from '@/components/ui/Sheet';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { isAadhaar, isAccount, isIfsc } from '@/lib/validate';
import { useAuth, type Kyc } from '@/store/auth';
import { toast } from '@/store/toast';
import { C, G, R, S } from '@/theme';

const QUESTIONS = [
  { q: 'How long do you plan to stay invested?', a: ['< 1 year', '1-5 years', '5+ years'] },
  { q: 'If your portfolio fell 20% in a month you would…', a: ['Sell everything', 'Wait it out', 'Buy more'] },
  { q: 'Your trading experience', a: ['New', '1-3 years', '3+ years'] },
];
const INCOME = ['< ₹5L', '₹5-10L', '₹10-25L', '> ₹25L'];

export default function KycScreen() {
  const user = useAuth((s) => s.user);
  const update = useAuth((s) => s.updateKyc);
  const [open, setOpen] = useState<'aadhaar' | 'bank' | 'nominee' | 'risk' | 'fno' | null>(null);
  const [aadhaar, setAadhaar] = useState('');
  const [bank, setBank] = useState({ name: '', acc: '', ifsc: '' });
  const [nominee, setNominee] = useState({ name: '', relation: '' });
  const [answers, setAnswers] = useState<number[]>([]);
  const [ack, setAck] = useState(false);
  const [income, setIncome] = useState('');
  if (!user) return null;
  const k = user.kyc;

  const steps: { key: NonNullable<typeof open>; title: string; sub: string; done: boolean; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
    { key: 'aadhaar', title: 'Aadhaar e-KYC', sub: k.aadhaarLast4 ? `XXXX XXXX ${k.aadhaarLast4}` : 'Verify identity & address', done: !!k.aadhaarLast4, icon: 'finger-print' },
    { key: 'bank', title: 'Bank account', sub: k.bank ? `${k.bank.name} ••${k.bank.last4} · ${k.bank.ifsc}` : 'For deposits & withdrawals', done: !!k.bank, icon: 'business' },
    { key: 'nominee', title: 'Nominee', sub: k.nominee ? `${k.nominee.name} (${k.nominee.relation})` : 'Mandatory for demat accounts', done: !!k.nominee, icon: 'people' },
    { key: 'risk', title: 'Risk profile', sub: k.risk ?? 'A 3-question suitability check', done: !!k.risk, icon: 'speedometer' },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  const finish = async (patch: Partial<Kyc>, msg: string) => {
    const after = steps.filter((s) => s.done || s.key === open).length;
    await update({ ...patch, status: after >= steps.length ? 'verified' : 'in_review' });
    haptic.success();
    toast({ kind: 'success', title: msg });
    setOpen(null);
  };

  return (
    <Screen>
      <Header back title="KYC & segments" subtitle={`PAN ${user.pan.slice(0, 2)}•••••${user.pan.slice(-3)} · Client ID ${user.clientId}`} />

      <Card glow>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="h3">Account verification</Txt>
          <Txt v="label" color={k.status === 'verified' ? C.up : C.gold}>
            {k.status === 'verified' ? 'VERIFIED' : `${doneCount}/${steps.length} DONE`}
          </Txt>
        </Row>
        <View style={styles.progress}>
          <Animated.View layout={LinearTransition.springify()} style={{ width: `${(doneCount / steps.length) * 100}%`, height: '100%', backgroundColor: k.status === 'verified' ? C.up : C.accent, borderRadius: 4 }} />
        </View>
      </Card>

      {steps.map((s, i) => (
        <Animated.View key={s.key} entering={FadeInDown.delay(i * 50).springify()}>
          <Press3D onPress={() => setOpen(s.key)} style={styles.step}>
            <View style={[styles.icon, { backgroundColor: s.done ? C.upDim : C.accentDim }]}>
              <Ionicons name={s.done ? 'checkmark' : s.icon} size={20} color={s.done ? C.up : C.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="title">{s.title}</Txt>
              <Txt v="small">{s.sub}</Txt>
            </View>
            <Txt v="label" color={s.done ? C.text3 : C.accent2}>
              {s.done ? 'Edit' : 'Start'}
            </Txt>
          </Press3D>
        </Animated.View>
      ))}

      <Card delay={200}>
        <Txt v="h3" style={{ marginBottom: S.sm }}>
          Trading segments
        </Txt>
        {(
          [
            ['equity', 'Equity (cash & delivery)', 'Stocks, ETFs, IPOs, mutual funds'],
            ['fno', 'Futures & Options', 'Index options, strategy builder'],
            ['commodity', 'Commodities', 'Gold, silver, crude, natural gas'],
            ['currency', 'Currency', 'USD/INR, EUR/USD and more'],
          ] as const
        ).map(([key, title, sub]) => (
          <Row key={key} style={{ justifyContent: 'space-between', paddingVertical: S.sm }}>
            <View style={{ flex: 1 }}>
              <Txt v="title">{title}</Txt>
              <Txt v="small">{sub}</Txt>
            </View>
            <Switch
              value={k.segments[key]}
              onValueChange={(v) => {
                if (key === 'fno' && v) return setOpen('fno');
                update({ segments: { ...k.segments, [key]: v } });
              }}
              trackColor={{ true: C.accent, false: C.card2 }}
            />
          </Row>
        ))}
      </Card>

      <Sheet open={open === 'aadhaar'} onClose={() => setOpen(null)} title="Aadhaar e-KYC" subtitle="Only the last 4 digits are stored">
        <Field label="Aadhaar number" value={aadhaar} onChangeText={(v) => setAadhaar(v.replace(/\D/g, '').slice(0, 12))} keyboardType="number-pad" placeholder="12-digit number" secureTextEntry />
        <Txt v="small" color={aadhaar.length === 12 ? (isAadhaar(aadhaar) ? C.up : C.down) : C.text3}>
          {aadhaar.length === 12 ? (isAadhaar(aadhaar) ? '✓ Valid Aadhaar checksum' : '✗ Invalid Aadhaar number (checksum failed)') : 'Checksum verified on device (Verhoeff)'}
        </Txt>
        <GradientButton
          title="Verify"
          icon="shield-checkmark"
          disabled={!isAadhaar(aadhaar)}
          onPress={() => {
            const last4 = aadhaar.slice(-4);
            setAadhaar('');
            finish({ aadhaarLast4: last4 }, 'Aadhaar verified');
          }}
        />
      </Sheet>

      <Sheet open={open === 'bank'} onClose={() => setOpen(null)} title="Link bank account" subtitle="Penny-drop verification (simulated)">
        <Field label="Bank name" value={bank.name} onChangeText={(v) => setBank((b) => ({ ...b, name: v }))} placeholder="e.g. State Bank" />
        <Field label="Account number" value={bank.acc} onChangeText={(v) => setBank((b) => ({ ...b, acc: v.replace(/\D/g, '') }))} keyboardType="number-pad" secureTextEntry />
        <Field label="IFSC" value={bank.ifsc} onChangeText={(v) => setBank((b) => ({ ...b, ifsc: v.toUpperCase() }))} autoCapitalize="characters" maxLength={11} placeholder="SBIN0001234" />
        {bank.ifsc.length === 11 && !isIfsc(bank.ifsc) ? (
          <Txt v="small" color={C.down}>
            IFSC format: 4 letters, 0, then 6 letters/digits
          </Txt>
        ) : null}
        <GradientButton
          title="Verify account"
          icon="business"
          disabled={!bank.name.trim() || !isAccount(bank.acc) || !isIfsc(bank.ifsc)}
          onPress={() => {
            const b = { name: bank.name.trim(), ifsc: bank.ifsc, last4: bank.acc.slice(-4) };
            setBank({ name: '', acc: '', ifsc: '' });
            finish({ bank: b }, 'Bank account linked');
          }}
        />
      </Sheet>

      <Sheet open={open === 'nominee'} onClose={() => setOpen(null)} title="Add nominee">
        <Field label="Nominee name" value={nominee.name} onChangeText={(v) => setNominee((n) => ({ ...n, name: v }))} />
        <Row style={{ flexWrap: 'wrap' }}>
          {['Spouse', 'Parent', 'Child', 'Sibling'].map((r) => (
            <Press3D key={r} onPress={() => setNominee((n) => ({ ...n, relation: r }))} style={[styles.opt, nominee.relation === r && styles.optOn]}>
              <Txt v="label" color={nominee.relation === r ? C.white : C.text2}>
                {r}
              </Txt>
            </Press3D>
          ))}
        </Row>
        <GradientButton title="Save nominee" disabled={nominee.name.trim().length < 3 || !nominee.relation} onPress={() => finish({ nominee: { name: nominee.name.trim(), relation: nominee.relation } }, 'Nominee added')} />
      </Sheet>

      <Sheet open={open === 'risk'} onClose={() => setOpen(null)} title="Risk profile">
        {QUESTIONS.map((q, qi) => (
          <View key={q.q} style={{ gap: 6 }}>
            <Txt v="title">{q.q}</Txt>
            <Row style={{ flexWrap: 'wrap' }}>
              {q.a.map((a, ai) => (
                <Press3D key={a} onPress={() => setAnswers((x) => Object.assign([...x], { [qi]: ai }))} style={[styles.opt, answers[qi] === ai && styles.optOn]}>
                  <Txt v="label" color={answers[qi] === ai ? C.white : C.text2}>
                    {a}
                  </Txt>
                </Press3D>
              ))}
            </Row>
          </View>
        ))}
        <GradientButton
          title="See my profile"
          disabled={QUESTIONS.some((_, i) => answers[i] == null)}
          onPress={() => {
            const score = answers.reduce((s, x) => s + x, 0);
            const risk = score <= 2 ? 'Conservative' : score <= 4 ? 'Moderate' : 'Aggressive';
            finish({ risk }, `Risk profile: ${risk}`);
          }}
        />
      </Sheet>

      <Sheet open={open === 'fno'} onClose={() => setOpen(null)} title="Activate F&O" subtitle="Risk disclosure on derivatives">
        <View style={styles.risk}>
          {[
            '9 out of 10 individual traders in equity F&O incurred net losses (SEBI study, FY22-FY24).',
            'On average, loss makers registered a net trading loss close to ₹2 lakh.',
            'Loss makers spent an additional 28% of their net losses on transaction costs.',
            'Option sellers can lose more than the premium received. Losses can exceed your deposit.',
          ].map((t) => (
            <Row key={t} style={{ alignItems: 'flex-start' }}>
              <Ionicons name="alert-circle" size={16} color={C.down} />
              <Txt v="small" color={C.text} style={{ flex: 1 }}>
                {t}
              </Txt>
            </Row>
          ))}
        </View>
        <Txt v="title">Annual income (income proof required in real accounts)</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {INCOME.map((x) => (
            <Press3D key={x} onPress={() => setIncome(x)} style={[styles.opt, income === x && styles.optOn]}>
              <Txt v="label" color={income === x ? C.white : C.text2}>
                {x}
              </Txt>
            </Press3D>
          ))}
        </Row>
        <Press3D onPress={() => setAck((a) => !a)} style={{ flexDirection: 'row', gap: 10 }} feedback="light">
          <Ionicons name={ack ? 'checkbox' : 'square-outline'} size={22} color={ack ? C.accent : C.text3} />
          <Txt v="small" style={{ flex: 1 }}>
            I have read and understood the risk disclosure on derivatives.
          </Txt>
        </Press3D>
        <GradientButton
          title="Activate F&O"
          icon="flash"
          colors={G.gold}
          disabled={!ack || !income}
          onPress={async () => {
            await update({ segments: { ...k.segments, fno: true }, income });
            haptic.success();
            toast({ kind: 'success', title: 'F&O activated', body: 'Option chain and strategy builder are now tradable' });
            setOpen(null);
          }}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: { height: 8, borderRadius: 4, backgroundColor: C.card2, overflow: 'hidden', marginTop: S.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  opt: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  optOn: { backgroundColor: C.accent, borderColor: C.accent },
  risk: { gap: S.sm, padding: S.md, borderRadius: R.md, backgroundColor: C.downDim },
});
