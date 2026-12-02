import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Coin3D, FlipCard } from '@/components/ui/fx';
import { AssetLogo, Row } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { askClaude, getApiKey, topIdeas, type ChatMsg } from '@/lib/ai';
import { haptic } from '@/lib/haptics';
import { useApp } from '@/store/app';
import { C, R, S } from '@/theme';

const PROMPTS = [
  'Review my portfolio risk',
  'Best trade ideas right now',
  'Analyse NVDA',
  'Should I buy BTC here?',
  'Explain RSI and MACD',
  'How do I size a position?',
];

function Dot({ i }: { i: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(i * 140, withRepeat(withSequence(withTiming(-5, { duration: 280 }), withTiming(0, { duration: 280 })), -1));
  }, [i, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[styles.dot, a]} />;
}

/** Tiny markdown renderer: **bold**, _italic_, bullets, headings. */
function Rich({ text, color }: { text: string; color: string }) {
  return (
    <View style={{ gap: 3 }}>
      {text.split('\n').map((line, i) => {
        const bullet = /^\s*[-*•]\s+/.test(line);
        const head = /^#{1,3}\s/.test(line);
        const clean = line.replace(/^\s*[-*•]\s+/, '').replace(/^#{1,3}\s/, '');
        const parts = clean.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean);
        if (!clean.trim()) return <View key={i} style={{ height: 4 }} />;
        return (
          <Row key={i} gap={6} style={{ alignItems: 'flex-start' }}>
            {bullet ? <Txt color={C.accent2}>•</Txt> : null}
            <Txt v={head ? 'title' : 'body'} color={color} style={{ flex: 1 }}>
              {parts.map((p, j) =>
                p.startsWith('**') ? (
                  <Txt key={j} v="body" color={color} style={{ fontWeight: '800' }}>
                    {p.slice(2, -2)}
                  </Txt>
                ) : p.startsWith('_') && p.endsWith('_') ? (
                  <Txt key={j} v="body" color={C.text2} style={{ fontStyle: 'italic' }}>
                    {p.slice(1, -1)}
                  </Txt>
                ) : (
                  p
                ),
              )}
            </Txt>
          </Row>
        );
      })}
    </View>
  );
}

function IdeaCard({ idea }: { idea: ReturnType<typeof topIdeas>[number] }) {
  const [flip, setFlip] = useState(false);
  const bull = idea.sig.score >= 0;
  const face = (children: React.ReactNode) => (
    <LinearGradient colors={bull ? ['#103B2C', '#11141D'] : ['#3B1020', '#11141D']} style={styles.idea}>
      {children}
    </LinearGradient>
  );
  return (
    <Press3D onPress={() => setFlip((f) => !f)} depth={1.4} feedback="light">
      <View style={{ width: 168 }}>
        <FlipCard
          height={150}
          flipped={flip}
          front={face(
            <>
              <Row style={{ justifyContent: 'space-between' }}>
                <AssetLogo symbol={idea.asset.symbol} size={32} />
                <Ionicons name="sync" size={14} color={C.text3} />
              </Row>
              <Txt v="title">{idea.asset.symbol}</Txt>
              <Txt v="h3" color={bull ? C.up : C.down}>
                {idea.sig.label}
              </Txt>
              <Txt v="tiny">
                SCORE {idea.sig.score} · CONF {(idea.sig.confidence * 100).toFixed(0)}%
              </Txt>
            </>,
          )}
          back={face(
            <>
              <Txt v="tiny">WHY</Txt>
              {idea.sig.reasons.slice(0, 3).map((r) => (
                <Txt key={r.text} v="small" color={C.text} numberOfLines={2}>
                  • {r.text}
                </Txt>
              ))}
              <Press3D onPress={() => router.push(`/asset/${idea.asset.symbol}`)}>
                <Txt v="label" color={C.accent2}>
                  Open chart →
                </Txt>
              </Press3D>
            </>,
          )}
        />
      </View>
    </Press3D>
  );
}

export default function AI() {
  const params = useLocalSearchParams<{ q?: string; focus?: string }>();
  const ins = useSafeAreaInsets();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<string | undefined>();
  const scroll = useRef<ScrollViewInstance>(null);
  const apiKey = useApp((s) => s.settings.apiKey);
  const online = !!(apiKey || getApiKey());
  const ideas = useMemo(() => topIdeas(8), []);
  const handled = useRef<string | undefined>(undefined);

  const send = async (text: string, f?: string) => {
    const t = text.trim();
    if (!t || busy) return;
    haptic.light();
    const next: ChatMsg[] = [...msgs, { role: 'user', content: t }];
    setMsgs(next);
    setInput('');
    setBusy(true);
    try {
      const reply = await askClaude(next, f ?? focus);
      setMsgs((m) => [...m, { role: 'assistant', content: reply }]);
      haptic.success();
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (params.q && handled.current !== params.q) {
      handled.current = params.q;
      setFocus(params.focus);
      send(params.q, params.focus);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.q, params.focus]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={['#1B1240', C.bg]} style={styles.glow} />
      <View style={[styles.head, { paddingTop: ins.top + S.sm }]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row>
            <View style={styles.logo}>
              <Ionicons name="sparkles" size={18} color={C.white} />
            </View>
            <View>
              <Txt v="h3">TradeX AI</Txt>
              <Row gap={5}>
                <View style={[styles.status, { backgroundColor: online ? C.up : C.gold }]} />
                <Txt v="small">{online ? 'Claude Opus 5.5 · live context' : 'Offline analyst · add key in Settings'}</Txt>
              </Row>
            </View>
          </Row>
          {msgs.length > 0 && (
            <Press3D onPress={() => setMsgs([])} hitSlop={10}>
              <Ionicons name="refresh" size={20} color={C.text2} />
            </Press3D>
          )}
        </Row>
      </View>

      <ScrollView
        ref={scroll}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ padding: S.lg, gap: S.md, paddingBottom: 20 }}
        keyboardShouldPersistTaps="handled">
        {msgs.length === 0 ? (
          <Animated.View entering={FadeInDown.springify()} style={{ gap: S.lg }}>
            <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.md }}>
              <Coin3D size={84} label="AI" />
              <Txt v="h2">How can I help you trade?</Txt>
              <Txt v="small" style={{ textAlign: 'center' }}>
                I check the last 1 month of prices, indicators, your trades and news. Ask anything.
              </Txt>
            </View>
            <View>
              <Txt v="h3" style={{ marginBottom: S.sm }}>
                AI trade signals · last 1 month
              </Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.md }}>
                {ideas.map((i) => (
                  <IdeaCard key={i.asset.symbol} idea={i} />
                ))}
              </ScrollView>
              <Txt v="tiny" style={{ marginTop: 6 }}>
                Tap a card to flip it in 3D and see the reasoning.
              </Txt>
            </View>
            <View style={styles.prompts}>
              {PROMPTS.map((p, i) => (
                <Animated.View key={p} entering={FadeInUp.delay(i * 60)}>
                  <Press3D onPress={() => send(p)} style={styles.prompt}>
                    <Txt v="label" color={C.text}>
                      {p}
                    </Txt>
                  </Press3D>
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        ) : (
          msgs.map((m, i) => (
            <Animated.View key={i} entering={FadeInUp.springify().damping(16)} style={[styles.bubble, m.role === 'user' ? styles.user : styles.bot]}>
              {m.role === 'user' ? (
                <Txt color={C.white}>{m.content}</Txt>
              ) : (
                <Rich text={m.content} color={C.text} />
              )}
            </Animated.View>
          ))
        )}
        {busy && (
          <Animated.View entering={FadeInUp} style={[styles.bubble, styles.bot, { flexDirection: 'row', gap: 5, paddingVertical: 16 }]}>
            <Dot i={0} />
            <Dot i={1} />
            <Dot i={2} />
          </Animated.View>
        )}
      </ScrollView>

      <View style={[styles.composer, { marginBottom: ins.bottom + 104 }]}>
        {focus ? (
          <Press3D onPress={() => setFocus(undefined)} style={styles.focus}>
            <Txt v="tiny" color={C.accent2}>
              {focus} ✕
            </Txt>
          </Press3D>
        ) : null}
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask about markets, assets, your portfolio..."
          placeholderTextColor={C.text3}
          style={styles.input}
          multiline
          onSubmitEditing={() => send(input)}
          submitBehavior="submit"
        />
        <Press3D onPress={() => send(input)} disabled={!input.trim() || busy} feedback="none">
          <LinearGradient colors={['#7C5CFF', '#00D4FF']} style={styles.sendBtn}>
            <Ionicons name="arrow-up" size={20} color={C.white} />
          </LinearGradient>
        </Press3D>
      </View>
      <Txt v="tiny" style={{ position: 'absolute', bottom: ins.bottom + 84, alignSelf: 'center' }}>
        AI output is educational, not financial advice
      </Txt>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 300 },
  head: { paddingHorizontal: S.lg, paddingBottom: S.md, borderBottomWidth: 1, borderBottomColor: C.border },
  logo: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  status: { width: 7, height: 7, borderRadius: 4 },
  prompts: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  prompt: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: R.pill, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  idea: { flex: 1, borderRadius: 18, padding: S.md, gap: 6, borderWidth: 1, borderColor: C.border },
  bubble: { maxWidth: '88%', padding: S.md, borderRadius: 18 },
  user: { alignSelf: 'flex-end', backgroundColor: C.accent, borderBottomRightRadius: 4 },
  bot: { alignSelf: 'flex-start', backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderBottomLeftRadius: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.text2 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: S.sm, marginHorizontal: S.lg, padding: 6, paddingLeft: S.md, borderRadius: 24, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  input: { flex: 1, color: C.text, fontSize: 15, maxHeight: 110, paddingVertical: 10 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  focus: { position: 'absolute', top: -26, left: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: C.accentDim },
});
