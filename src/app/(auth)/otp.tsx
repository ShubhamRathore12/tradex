import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AuthShell, OtpBoxes } from '@/components/auth';
import { GradientButton } from '@/components/ui/kit';
import { Press3D } from '@/components/ui/Press3D';
import { Txt } from '@/components/ui/Txt';
import { haptic } from '@/lib/haptics';
import { useAuth } from '@/store/auth';
import { toast } from '@/store/toast';
import { C, S } from '@/theme';

export default function Otp() {
  const otp = useAuth((s) => s.otp);
  const verify = useAuth((s) => s.verifyOtp);
  const resend = useAuth((s) => s.resendOtp);
  const cancel = useAuth((s) => s.cancelOtp);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const submit = async (c: string) => {
    if (c.length !== 6 || busy) return;
    setBusy(true);
    const r = await verify(c);
    setBusy(false);
    if (!r.ok) {
      haptic.error();
      setErr(r.msg ?? 'Invalid code');
      setCode('');
      return;
    }
    haptic.success();
    if (r.next === 'mpin') router.replace('/mpin');
    else if (r.next === 'login') {
      toast({ kind: 'success', title: 'Password updated', body: 'Log in with your new password' });
      router.dismissTo('/login');
    }
    // 'home': the auth guard swaps to the app automatically
  };

  const back = () => {
    cancel();
    if (router.canGoBack()) router.back();
    else router.replace('/welcome');
  };

  if (!otp) return <Redirect href="/welcome" />;

  const left = Math.max(0, Math.ceil((otp.expires - now) / 1000));
  const resendIn = Math.max(0, Math.ceil((otp.resendAt - now) / 1000));
  const title = otp.purpose === 'register' ? 'Verify your mobile' : otp.purpose === 'reset' ? 'Confirm it’s you' : '2-step verification';

  return (
    <AuthShell title={title} subtitle={`Enter the 6-digit code sent to ${otp.to}`} back={back}>
      <OtpBoxes
        value={code}
        error={!!err}
        onChange={(v) => {
          setErr('');
          setCode(v);
          if (v.length === 6) submit(v);
        }}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt v="small" color={left < 20 ? C.down : C.text2}>
          {left > 0 ? `Expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Code expired'}
        </Txt>
        <Press3D
          disabled={resendIn > 0}
          onPress={() => {
            const r = resend();
            setErr(r.ok ? '' : (r.msg ?? ''));
            setCode('');
          }}>
          <Txt v="label" color={resendIn > 0 ? C.text3 : C.accent2}>
            {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
          </Txt>
        </Press3D>
      </View>
      {err ? (
        <Txt v="small" color={C.down}>
          {err}
        </Txt>
      ) : null}
      <GradientButton title={busy ? 'Verifying…' : 'Verify'} icon="checkmark-circle" onPress={() => submit(code)} disabled={busy || code.length !== 6} />
      <View style={{ padding: S.md, borderRadius: 14, backgroundColor: C.accentDim, gap: 6 }}>
        <Txt v="small" color={C.text}>
          Demo mode: no SMS gateway is connected, so the code appears in the banner at the top.
        </Txt>
        <Press3D onPress={() => setReveal((r) => !r)}>
          <Txt v="label" color={C.accent2}>
            {reveal ? `Your code: ${otp.code}` : 'Missed it? Show the demo code'}
          </Txt>
        </Press3D>
      </View>
    </AuthShell>
  );
}
