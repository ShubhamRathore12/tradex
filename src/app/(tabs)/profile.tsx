import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Coin3D } from '@/components/ui/fx';
import { Card, Header, Row, Screen, Stat, type IconName } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { TiltCard } from '@/components/ui/TiltCard';
import { Txt } from '@/components/ui/Txt';
import { maskEmail } from '@/lib/validate';
import { computePortfolio, useApp } from '@/store/app';
import { useAuth } from '@/store/auth';
import { useProducts } from '@/store/products';
import { usePrices } from '@/store/prices';
import { C, R, S, fmt } from '@/theme';

type Item = { icon: IconName; label: string; sub: string; href: Href; color: string };
const MENU: { title: string; items: Item[] }[] = [
  {
    title: 'Account',
    items: [
      { icon: 'id-card', label: 'KYC & segments', sub: 'Aadhaar, bank, nominee, activate F&O', href: '/kyc', color: '#16E08A' },
      { icon: 'shield-checkmark', label: 'Security & privacy', sub: 'MPIN, biometrics, 2FA, auto-lock, activity', href: '/security', color: '#7C5CFF' },
      { icon: 'wallet', label: 'Funds', sub: 'Deposit & withdraw virtual cash', href: '/funds', color: '#00D4FF' },
      { icon: 'document-text', label: 'Reports', sub: 'P&L, tax P&L, charges, CSV export', href: '/reports', color: '#FFC94D' },
    ],
  },
  {
    title: 'Invest & trade',
    items: [
      { icon: 'layers', label: 'Option chain (F&O)', sub: 'NIFTY, BANKNIFTY, SENSEX with Greeks', href: '/options/NIFTY', color: '#FF8A3D' },
      { icon: 'git-branch', label: 'Strategy builder', sub: 'Payoff charts, straddles, iron condors', href: '/strategy', color: '#A78BFA' },
      { icon: 'pie-chart', label: 'Mutual funds', sub: 'Direct plans, SIPs, SIP calculator', href: '/mf', color: '#16E08A' },
      { icon: 'rocket', label: 'IPO', sub: 'Apply with UPI, track allotment', href: '/ipo', color: '#FF5C8A' },
      { icon: 'alarm', label: 'GTT orders', sub: 'Good-till-triggered & OCO', href: '/gtt', color: '#00D4FF' },
      { icon: 'funnel', label: 'Screener', sub: 'RSI, trend, AI score filters', href: '/screener', color: '#7C5CFF' },
      { icon: 'repeat', label: 'SIP / Recurring buys', sub: 'Automate dollar-cost averaging', href: '/sip', color: '#00D4FF' },
      { icon: 'notifications', label: 'Price alerts', sub: 'Get notified at your levels', href: '/alerts', color: '#FFC94D' },
    ],
  },
  {
    title: 'Research',
    items: [
      { icon: 'newspaper', label: 'News & sentiment', sub: 'Market headlines with AI tags', href: '/news', color: '#FF5C8A' },
      { icon: 'calendar', label: 'Economic calendar', sub: 'CPI, NFP, rate decisions, earnings', href: '/calendar', color: '#FF8A3D' },
      { icon: 'calculator', label: 'Trading tools', sub: 'Position size, R:R, compounding', href: '/tools', color: '#A78BFA' },
    ],
  },
  {
    title: 'More',
    items: [
      { icon: 'mail-unread', label: 'Notifications', sub: 'Fills, alerts, SIPs, tickets', href: '/notifications', color: '#7C5CFF' },
      { icon: 'gift', label: 'Refer & earn', sub: 'Invite friends', href: '/refer', color: '#16E08A' },
      { icon: 'help-buoy', label: 'Help & support', sub: 'FAQs, raise a ticket', href: '/help', color: '#00D4FF' },
      { icon: 'settings', label: 'Settings', sub: 'AI key, haptics, privacy, reset', href: '/settings', color: '#9AA3B8' },
    ],
  },
];

export default function Profile() {
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const holdings = useApp((s) => s.holdings);
  const cash = useApp((s) => s.cash);
  const products = useProducts();
  const txns = useApp((s) => s.txns);
  const name = useApp((s) => s.settings.name);
  const user = useAuth((s) => s.user);
  const kyc = user?.kyc.status ?? 'pending';
  const realized = useApp((s) => s.realized);
  const pf = computePortfolio(holdings, prices, open, cash, products.total);

  const sells = txns.filter((t) => t.kind === 'sell' && t.pnl != null);
  const wins = sells.filter((t) => (t.pnl ?? 0) > 0).length;
  const trades = txns.filter((t) => t.kind === 'buy' || t.kind === 'sell' || t.kind === 'sip').length;
  const best = sells.reduce((m, t) => Math.max(m, t.pnl ?? 0), 0);
  const level = trades >= 50 ? 'Pro' : trades >= 15 ? 'Advanced' : trades >= 3 ? 'Rising' : 'Rookie';

  return (
    <Screen>
      <Header title="Profile" />
      <TiltCard colors={['#0E1A3A', '#1E1450', '#3A1B6B']} height={210}>
        <View style={styles.card}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ gap: 4 }}>
              <Txt v="tiny" color="rgba(255,255,255,0.6)">
                TRADEX MEMBER
              </Txt>
              <Txt v="h2">{user?.name ?? name}</Txt>
              <Txt v="tiny" color="rgba(255,255,255,0.6)">
                {user ? `${user.clientId} · ${maskEmail(user.email)}` : ''}
              </Txt>
              <Row gap={6}>
                <View style={styles.badge}>
                  <Ionicons name="trophy" size={12} color={C.gold} />
                  <Txt v="tiny" color={C.gold}>
                    {level.toUpperCase()} TRADER
                  </Txt>
                </View>
                <View style={[styles.badge, { backgroundColor: kyc === 'verified' ? C.upDim : 'rgba(255,255,255,0.1)' }]}>
                  <Ionicons name={kyc === 'verified' ? 'checkmark-circle' : 'time'} size={12} color={kyc === 'verified' ? C.up : C.text2} />
                  <Txt v="tiny" color={kyc === 'verified' ? C.up : C.text2}>
                    {kyc === 'verified' ? 'KYC VERIFIED' : 'KYC PENDING'}
                  </Txt>
                </View>
              </Row>
            </View>
            <Coin3D size={64} label="TX" speed={4200} />
          </Row>
          <Row style={{ marginTop: 'auto', justifyContent: 'space-between' }}>
            <View>
              <Txt v="tiny" color="rgba(255,255,255,0.6)">
                EQUITY
              </Txt>
              <Txt v="num">{fmt.usd(pf.equity)}</Txt>
            </View>
            <View>
              <Txt v="tiny" color="rgba(255,255,255,0.6)">
                RETURN
              </Txt>
              <Txt v="num" color={pf.equity >= 100000 ? C.up : C.down}>
                {fmt.pct(((pf.equity - 100000) / 100000) * 100)}
              </Txt>
            </View>
            <Txt v="tiny" color="rgba(255,255,255,0.5)">
              •••• 2026
            </Txt>
          </Row>
        </View>
      </TiltCard>

      <Card delay={80}>
        <Txt v="h3" style={{ marginBottom: S.md }}>
          Trading stats
        </Txt>
        <Row style={{ flexWrap: 'wrap', rowGap: S.md }}>
          <Stat label="Trades" value={String(trades)} />
          <Stat label="Win rate" value={sells.length ? `${((wins / sells.length) * 100).toFixed(0)}%` : '-'} color={C.accent2} />
          <Stat label="Realised P&L" value={fmt.signedUsd(realized)} color={realized >= 0 ? C.up : C.down} />
          <Stat label="Best trade" value={best ? fmt.signedUsd(best) : '-'} color={C.up} />
        </Row>
      </Card>

      {MENU.map((g, gi) => (
        <View key={g.title} style={{ gap: S.sm }}>
          <Txt v="label" color={C.text3}>
            {g.title.toUpperCase()}
          </Txt>
          {g.items.map((m, i) => (
            <Animated.View key={m.label} entering={FadeInDown.delay(100 + gi * 80 + i * 40).springify().damping(16)}>
              <Press3D onPress={() => router.push(m.href)} style={styles.item}>
                <View style={[styles.icon, { backgroundColor: m.color + '22' }]}>
                  <Ionicons name={m.icon} size={20} color={m.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt v="title">{m.label}</Txt>
                  <Txt v="small">{m.sub}</Txt>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.text3} />
              </Press3D>
            </Animated.View>
          ))}
        </View>
      ))}
      <Press3D onPress={() => useAuth.getState().logout()} style={[styles.item, { justifyContent: 'center', borderColor: C.down + '55' }]}>
        <Ionicons name="log-out" size={18} color={C.down} />
        <Txt v="title" color={C.down}>
          Log out
        </Txt>
      </Press3D>
      <Txt v="tiny" style={{ textAlign: 'center' }}>
        TradeX v2.0 · Expo SDK 58 · All trading is simulated
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, padding: S.xl },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: R.pill, backgroundColor: 'rgba(255,201,77,0.15)' },
  item: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.border },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
