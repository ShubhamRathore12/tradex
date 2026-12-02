import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Coin3D } from '@/components/ui/fx';
import { GradientButton, type IconName } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { TiltCard } from '@/components/ui/TiltCard';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/store/auth';
import { C, R, S } from '@/theme';

const SLIDES: { icon: IconName; title: string; body: string; colors: readonly [string, string, string] }[] = [
  { icon: 'trending-up', title: 'Stocks, F&O, crypto, MFs', body: 'Trade 39 markets, option chains with Greeks, IPOs and mutual funds in one app.', colors: ['#2A1B6B', '#1E1450', '#0E1A3A'] },
  { icon: 'sparkles', title: 'An AI analyst in your pocket', body: 'Signals, portfolio health and strategy payoffs explained in plain language.', colors: ['#0E2A3A', '#123A4F', '#0B1A2A'] },
  { icon: 'shield-checkmark', title: 'Bank-grade security', body: 'Encrypted vault, 2-step login, MPIN and biometric unlock, auto-lock and screenshot shield.', colors: ['#103A2A', '#0B2A1F', '#06140F'] },
];

export default function Welcome() {
  const { width } = useWindowDimensions();
  const ins = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const hasAccount = useAuth((s) => s.hasAccount);
  const user = useAuth((s) => s.user);
  const status = useAuth((s) => s.status);
  const w = width - S.xl * 2;

  useEffect(() => {
    if (status === 'setupMpin') router.replace('/mpin');
  }, [status]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + S.lg, paddingBottom: ins.bottom + S.lg }}>
      <LinearGradient colors={['#24135E', '#0B0A1F', C.bg]} style={StyleSheet.absoluteFill} />
      <Animated.View entering={FadeInDown.springify()} style={{ alignItems: 'center', gap: 10 }}>
        <Coin3D size={84} speed={2200} />
        <Txt v="h1">TradeX</Txt>
        <Txt v="label">Invest · Trade · Grow</Txt>
      </Animated.View>

      <FlatList
        data={SLIDES}
        horizontal
        pagingEnabled
        snapToInterval={width}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        onScroll={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        scrollEventThrottle={32}
        keyExtractor={(s) => s.title}
        style={{ flexGrow: 0, marginTop: S.xl }}
        renderItem={({ item }) => (
          <View style={{ width, paddingHorizontal: S.xl }}>
            <TiltCard colors={item.colors} height={210}>
              <View style={{ flex: 1, padding: S.xl, gap: S.md }}>
                <View style={styles.slideIcon}>
                  <Ionicons name={item.icon} size={26} color={C.white} />
                </View>
                <Txt v="h2">{item.title}</Txt>
                <Txt v="body" color="rgba(255,255,255,0.75)">
                  {item.body}
                </Txt>
              </View>
            </TiltCard>
          </View>
        )}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: S.md }}>
        {SLIDES.map((s, k) => (
          <PageDot key={s.title} on={k === i} />
        ))}
      </View>

      <Animated.View entering={FadeInUp.delay(200).springify()} style={{ marginTop: 'auto', paddingHorizontal: S.xl, gap: S.md, width: w + S.xl * 2 }}>
        {hasAccount && user ? (
          <>
            <GradientButton title={`Log in as ${user.name.split(' ')[0]}`} icon="log-in" onPress={() => router.push('/login')} />
            <Press3D onPress={() => router.push('/register')} style={styles.ghost}>
              <Txt v="title">Create a new account</Txt>
            </Press3D>
          </>
        ) : (
          <>
            <GradientButton title="Create free account" icon="person-add" onPress={() => router.push('/register')} />
            <Press3D onPress={() => router.push('/login')} style={styles.ghost}>
              <Txt v="title">I already have an account</Txt>
            </Press3D>
          </>
        )}
        <Txt v="tiny" style={{ textAlign: 'center' }}>
          Paper trading with simulated markets. Investments in securities are subject to market risks.
        </Txt>
      </Animated.View>
    </View>
  );
}

function PageDot({ on }: { on: boolean }) {
  const st = useAnimatedStyle(() => ({ width: withSpring(on ? 22 : 7), backgroundColor: on ? C.accent : C.text3 }));
  return <Animated.View style={[{ height: 7, borderRadius: 4 }, st]} />;
}

const styles = StyleSheet.create({
  slideIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  ghost: { height: 52, borderRadius: R.md, borderWidth: 1, borderColor: C.border, backgroundColor: 'rgba(17,20,29,0.8)', alignItems: 'center', justifyContent: 'center' },
});
