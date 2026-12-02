import { Ionicons } from '@expo/vector-icons';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Coin3D } from '@/components/ui/fx';
import { Card, GradientButton, Header, Row, Screen } from '@/components/ui/kit';
import { TiltCard } from '@/components/ui/TiltCard';
import { Txt } from '@/components/ui/Txt';
import { useAuth } from '@/store/auth';
import { C, S } from '@/theme';

export default function Refer() {
  const user = useAuth((s) => s.user);
  const code = `${(user?.name ?? 'TRADER').split(' ')[0].toUpperCase().slice(0, 6)}${user?.clientId.slice(-4) ?? '0000'}`;
  const share = () => Share.share({ message: `Practise trading stocks, F&O, IPOs and mutual funds risk-free on TradeX. Use my code ${code} when you sign up.` }).catch(() => {});

  return (
    <Screen>
      <Header back title="Refer & earn" />
      <TiltCard colors={['#3A1B6B', '#1E1450', '#0E1A3A']} height={200}>
        <View style={{ flex: 1, padding: S.xl, justifyContent: 'space-between' }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ gap: 4 }}>
              <Txt v="tiny" color="rgba(255,255,255,0.6)">
                YOUR CODE
              </Txt>
              <Txt v="h1" style={{ letterSpacing: 2 }}>
                {code}
              </Txt>
            </View>
            <Coin3D size={58} label="₹" speed={2400} />
          </Row>
          <Txt v="small" color="rgba(255,255,255,0.75)">
            Invite friends to practise with TradeX. Paper rewards only, no real money.
          </Txt>
        </View>
      </TiltCard>
      <GradientButton title="Share invite" icon="share-social" onPress={share} />
      <Card>
        {[
          ['person-add', 'Friend signs up with your code'],
          ['shield-checkmark', 'They complete KYC'],
          ['gift', 'You both get +$1,000 paper cash'],
        ].map(([icon, t], i) => (
          <Animated.View key={t} entering={FadeInDown.delay(i * 80)}>
            <Row style={{ paddingVertical: S.sm }}>
              <View style={styles.step}>
                <Ionicons name={icon as 'gift'} size={18} color={C.accent} />
              </View>
              <Txt v="title" style={{ flex: 1 }}>
                {t}
              </Txt>
            </Row>
          </Animated.View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.accentDim, alignItems: 'center', justifyContent: 'center' },
});
