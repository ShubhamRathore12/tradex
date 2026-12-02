import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { LiveDot } from '@/components/ui/fx';
import { Card, ChangePill, Chip, GradientButton, Header, Row, Screen, Stat } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Segmented } from '@/components/ui/Segmented';
import { KV, Sheet, Stepper } from '@/components/ui/Sheet';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { chain, contractId, contractLabel, expiries, fmtExpiry, parseContract, priceContract, shortMargin, UNDER_MAP, UNDERLYINGS, type Contract, type OptType } from '@/lib/options';
import { FNO_FEE_INR, fnoMarginUsd, useApp, type Side } from '@/store/app';
import { useAuth } from '@/store/auth';
import { useBasket } from '@/store/basket';
import { usePrices } from '@/store/prices';
import { toast } from '@/store/toast';
import { C, G, R, S, fmt } from '@/theme';

type View_ = 'ltp' | 'oi' | 'greeks';

export default function OptionChain() {
  const { symbol: raw } = useLocalSearchParams<{ symbol: string }>();
  const under = UNDER_MAP[raw ?? ''] ? (raw as string) : 'NIFTY';
  const u = UNDER_MAP[under];
  const prices = usePrices((s) => s.prices);
  const open = usePrices((s) => s.open);
  const now = usePrices((s) => s.lastTick);
  const fno = useApp((s) => s.fno);
  const cash = useApp((s) => s.cash);
  const exitOption = useApp((s) => s.exitOption);
  const fnoOn = useAuth((s) => s.user?.kyc.segments.fno ?? false);
  const basketCount = useBasket((s) => s.legs.length);
  const [expIdx, setExpIdx] = useState(0);
  const [mode, setMode] = useState<View_>('ltp');
  const [sel, setSel] = useState<Contract | null>(null);

  const spot = prices[under];
  const exps = expiries(now);
  const expiry = exps[Math.min(expIdx, exps.length - 1)];
  const ch = chain(under, spot, expiry, now, open[under]);
  const maxOi = Math.max(...ch.rows.flatMap((r) => [r.ce.oi, r.pe.oi]));
  const dte = Math.max(0, (expiry - now) / 86400e3);
  const atmRow = ch.rows.find((r) => r.strike === ch.atm);
  const atmIv = atmRow ? ((atmRow.ce.iv + atmRow.pe.iv) / 2) * 100 : 0;
  const positions = fno.filter((p) => p.id.startsWith(`${under}|`));
  const fx = prices.USDINR;

  return (
    <Screen>
      <Header back title="Option chain" subtitle="Index options · simulated F&O" right={<LiveDot />} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {UNDERLYINGS.map((x) => (
          <Chip key={x.symbol} label={x.symbol} active={x.symbol === under} onPress={() => router.setParams({ symbol: x.symbol })} />
        ))}
      </ScrollView>

      <Card glow>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Txt v="tiny">{under} SPOT</Txt>
            <AnimatedNumber value={spot} format={(n) => fmt.price(n)} v="numLg" />
          </View>
          <ChangePill pct={((spot - open[under]) / open[under]) * 100} />
        </Row>
        <Row style={{ flexWrap: 'wrap', rowGap: S.md, marginTop: S.md }}>
          <Stat label="PCR" value={ch.pcr.toFixed(2)} color={ch.pcr > 1 ? C.up : C.down} />
          <Stat label="Max pain" value={String(ch.maxPain)} />
          <Stat label="ATM IV" value={`${atmIv.toFixed(1)}%`} color={C.accent2} />
          <Stat label="Lot · DTE" value={`${u.lot} · ${dte.toFixed(1)}d`} />
        </Row>
      </Card>

      {!fnoOn ? (
        <Press3D onPress={() => router.push('/kyc')} style={styles.banner}>
          <Ionicons name="lock-closed" size={18} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Txt v="title">Activate F&O to trade</Txt>
            <Txt v="small">Read the risk disclosure and enable the segment in KYC (takes 30 seconds).</Txt>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.text3} />
        </Press3D>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {exps.map((e, i) => (
          <Chip key={e} label={`${fmtExpiry(e)}${i === 3 ? ' · M' : ''}`} active={i === expIdx} onPress={() => setExpIdx(i)} />
        ))}
      </ScrollView>

      <Row>
        <View style={{ flex: 1 }}>
          <Segmented options={['ltp', 'oi', 'greeks'] as const} value={mode} onChange={setMode} labels={{ ltp: 'LTP', oi: 'OI', greeks: 'Greeks' }} small />
        </View>
        <Press3D onPress={() => router.push({ pathname: '/strategy', params: { under, expiry: String(expiry) } })} style={styles.stratBtn}>
          <Ionicons name="git-branch" size={16} color={C.white} />
          <Txt v="label" color={C.white}>
            Strategy{basketCount ? ` · ${basketCount}` : ''}
          </Txt>
        </Press3D>
      </Row>

      <View style={styles.table}>
        <View style={[styles.row, { backgroundColor: C.card2 }]}>
          <Txt v="tiny" style={styles.cellL}>
            CALLS
          </Txt>
          <Txt v="tiny" style={styles.cellK}>
            STRIKE
          </Txt>
          <Txt v="tiny" style={styles.cellR}>
            PUTS
          </Txt>
        </View>
        {ch.rows.map((r, i) => {
          const showSpot = i > 0 && ch.rows[i - 1].strike < spot && r.strike >= spot;
          return (
            <View key={r.strike}>
              {showSpot ? (
                <View style={styles.spotLine}>
                  <View style={styles.spotTag}>
                    <Txt v="tiny" color={C.white}>
                      SPOT {fmt.price(spot)}
                    </Txt>
                  </View>
                </View>
              ) : null}
              <View style={[styles.row, r.strike === ch.atm && { backgroundColor: C.accentDim }]}>
                {(['CE', 'PE'] as OptType[]).map((t) => {
                  const side = t === 'CE' ? r.ce : r.pe;
                  const itm = t === 'CE' ? r.strike < spot : r.strike > spot;
                  const cell = (
                    <Press3D key={t} onPress={() => setSel({ under, expiry, strike: r.strike, type: t })} style={[t === 'CE' ? styles.cellL : styles.cellR, itm && { backgroundColor: 'rgba(255,201,77,0.07)' }]} depth={0.6}>
                      {mode === 'ltp' ? (
                        <>
                          <Txt v="num">{side.ltp.toFixed(2)}</Txt>
                          <Txt v="tiny" color={side.chg >= 0 ? C.up : C.down}>
                            {side.chg >= 0 ? '+' : ''}
                            {side.chg.toFixed(1)}
                          </Txt>
                        </>
                      ) : mode === 'oi' ? (
                        <>
                          <Txt v="num">{fmt.lakh(side.oi)}</Txt>
                          <View style={{ height: 4, borderRadius: 2, backgroundColor: t === 'CE' ? C.down : C.up, width: `${(side.oi / maxOi) * 100}%`, alignSelf: t === 'CE' ? 'flex-end' : 'flex-start', opacity: 0.8 }} />
                          <Txt v="tiny" color={side.chgOi >= 0 ? C.up : C.down}>
                            {side.chgOi >= 0 ? '+' : ''}
                            {fmt.lakh(side.chgOi)}
                          </Txt>
                        </>
                      ) : (
                        <>
                          <Txt v="small" color={C.text}>
                            Δ {side.delta.toFixed(2)}
                          </Txt>
                          <Txt v="tiny">
                            θ {side.theta.toFixed(1)} · IV {(side.iv * 100).toFixed(0)}
                          </Txt>
                        </>
                      )}
                    </Press3D>
                  );
                  return t === 'CE' ? (
                    <View key={t} style={{ flex: 1, flexDirection: 'row' }}>
                      {cell}
                      <View style={styles.cellK}>
                        <Txt v="title" style={{ fontSize: 13 }} color={r.strike === ch.atm ? C.accent2 : C.text}>
                          {r.strike}
                        </Txt>
                      </View>
                    </View>
                  ) : (
                    cell
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>

      <Card>
        <Row style={{ justifyContent: 'space-between', marginBottom: S.sm }}>
          <Txt v="h3">{under} positions</Txt>
          <Txt v="small">Margin used {fmt.usd(fnoMarginUsd(fno, prices))}</Txt>
        </Row>
        {positions.length === 0 ? (
          <Txt v="small">No open positions. Tap any premium in the chain to trade.</Txt>
        ) : (
          positions.map((p) => {
            const c = parseContract(p.id);
            const ltp = priceContract(c, spot, now).price;
            const pnl = (ltp - p.avg) * p.qty;
            return (
              <Animated.View key={p.id} entering={FadeIn} style={styles.pos}>
                <View style={{ flex: 1 }}>
                  <Txt v="title">{contractLabel(c)}</Txt>
                  <Txt v="small">
                    {p.qty > 0 ? 'LONG' : 'SHORT'} {Math.abs(p.qty)} @ ₹{p.avg.toFixed(2)} · LTP ₹{ltp.toFixed(2)}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Txt v="num" color={pnl >= 0 ? C.up : C.down}>
                    {fmt.inr(pnl)}
                  </Txt>
                  <Press3D
                    onPress={() => {
                      const r = exitOption(p.id, prices);
                      if (r.ok) haptic.success();
                      toast({ kind: r.ok ? 'success' : 'error', title: r.ok ? 'Position exited' : 'Exit failed', body: r.msg });
                    }}
                    style={styles.exit}>
                    <Txt v="tiny" color={C.white}>
                      EXIT
                    </Txt>
                  </Press3D>
                </View>
              </Animated.View>
            );
          })
        )}
        <Txt v="tiny" style={{ marginTop: S.sm }}>
          Premiums in ₹, settled in your account at USD/INR {fx.toFixed(2)}. Flat ₹{FNO_FEE_INR}/order. Cash available {fmt.usd(cash - fnoMarginUsd(fno, prices))}.
        </Txt>
      </Card>

      {sel ? <OrderSheet key={contractId(sel)} contract={sel} onClose={() => setSel(null)} fnoOn={fnoOn} /> : null}
    </Screen>
  );
}

function OrderSheet({ contract, onClose, fnoOn }: { contract: Contract; onClose: () => void; fnoOn: boolean }) {
  const prices = usePrices((s) => s.prices);
  const now = usePrices((s) => s.lastTick);
  const trade = useApp((s) => s.tradeOption);
  const addLeg = useBasket((s) => s.add);
  const [side, setSide] = useState<Side>('buy');
  const [lots, setLots] = useState(1);
  const u = UNDER_MAP[contract.under];
  const spot = prices[contract.under];
  const g = priceContract(contract, spot, now);
  const qty = lots * u.lot;
  const premium = g.price * qty;
  const fx = prices.USDINR;
  const margin = side === 'sell' ? shortMargin(contract, spot, lots) : 0;

  const place = () => {
    const r = trade(contract, side, lots, g.price, prices);
    if (r.ok) {
      haptic.success();
      toast({ kind: 'success', title: 'Order executed', body: r.msg });
      onClose();
    } else {
      haptic.error();
      toast({ kind: 'error', title: 'Order rejected', body: r.msg });
    }
  };

  return (
    <Sheet open onClose={onClose} title={contractLabel(contract)} subtitle={`Spot ${fmt.price(spot)} · Lot ${u.lot}`}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Txt v="tiny">PREMIUM</Txt>
          <Txt v="numLg">₹{g.price.toFixed(2)}</Txt>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt v="small">
            Δ {g.delta.toFixed(2)} · Γ {g.gamma.toFixed(4)}
          </Txt>
          <Txt v="small">
            θ {g.theta.toFixed(2)}/day · ν {g.vega.toFixed(2)} · IV {(g.iv * 100).toFixed(1)}%
          </Txt>
        </View>
      </Row>
      <Segmented options={['buy', 'sell'] as const} value={side} onChange={setSide} labels={{ buy: 'Buy', sell: 'Sell (write)' }} tint={side === 'buy' ? C.up : C.down} />
      <Stepper value={lots} onChange={setLots} max={50} label={`LOTS · ${qty} QTY`} />
      <Animated.View entering={FadeInDown} style={{ backgroundColor: C.card, borderRadius: R.md, padding: S.md }}>
        <KV k={side === 'buy' ? 'Premium payable' : 'Premium received'} v={`${fmt.inr(premium)} (${fmt.usd(premium / fx)})`} />
        {side === 'sell' ? <KV k="Margin blocked (est.)" v={`${fmt.inr(margin)} (${fmt.usd(margin / fx)})`} color={C.gold} /> : null}
        <KV k="Brokerage" v={`₹${FNO_FEE_INR}`} />
        <KV k="Max loss" v={side === 'buy' ? fmt.inr(premium + FNO_FEE_INR) : 'Unlimited'} color={side === 'buy' ? C.text : C.down} />
      </Animated.View>
      {!fnoOn ? (
        <GradientButton
          title="Activate F&O segment"
          icon="lock-open"
          colors={G.gold}
          onPress={() => {
            onClose();
            router.push('/kyc');
          }}
        />
      ) : (
        <Row>
          <Press3D
            onPress={() => {
              addLeg({ id: `${contractId(contract)}|${side}`, contract, side, lots, premium: g.price });
              toast({ kind: 'info', title: 'Added to strategy', body: `${side.toUpperCase()} ${lots}x ${contractLabel(contract)}` });
              onClose();
            }}
            style={styles.addLeg}>
            <Ionicons name="add-circle" size={18} color={C.accent2} />
            <Txt v="label" color={C.accent2}>
              Add to strategy
            </Txt>
          </Press3D>
          <GradientButton title={`${side === 'buy' ? 'Buy' : 'Sell'} ${lots} lot${lots > 1 ? 's' : ''}`} colors={side === 'buy' ? G.up : G.down} onPress={place} style={{ flex: 1 }} />
        </Row>
      )}
      <Txt v="tiny">9 out of 10 individual F&O traders incur net losses (SEBI study). Simulated prices.</Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  table: { borderRadius: R.md, overflow: 'hidden', borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  row: { flexDirection: 'row', alignItems: 'stretch', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border, minHeight: 48 },
  cellL: { flex: 1, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6, gap: 2 },
  cellR: { flex: 1, alignItems: 'flex-start', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6, gap: 2 },
  cellK: { width: 76, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.03)' },
  spotLine: { height: 2, backgroundColor: C.accent, justifyContent: 'center', alignItems: 'center', zIndex: 2 },
  spotTag: { position: 'absolute', backgroundColor: C.accent, paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.pill },
  banner: { flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md, borderRadius: R.md, backgroundColor: 'rgba(255,201,77,0.1)', borderWidth: 1, borderColor: 'rgba(255,201,77,0.35)' },
  stratBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 38, borderRadius: R.pill, backgroundColor: C.accent },
  pos: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  exit: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, backgroundColor: C.down },
  addLeg: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 52, paddingHorizontal: S.md, borderRadius: R.md, borderWidth: 1, borderColor: C.accent2 + '66' },
});
