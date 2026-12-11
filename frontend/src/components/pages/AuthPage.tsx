'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, inputClass } from '@/components/ui/Field';
import { Logo } from '@/components/ui/Logo';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { DEMO_MODE } from '@/lib/config';
import { safeNext } from '@/lib/utils';

type Step = 'giris' | 'kayit' | 'dogrula' | 'unuttum' | 'sifirla';

const titles: Record<Step, string> = {
  giris: 'Giriş yap',
  kayit: 'Aramıza katıl',
  dogrula: 'E-postanızı doğrulayın',
  unuttum: 'Şifremi unuttum',
  sifirla: 'Yeni şifre belirleyin',
};
const submitClass = 'mt-4 w-full';
const linkBtn = 'font-semibold text-brand hover:underline';

export default function AuthPage({ mode }: { mode: 'giris' | 'kayit' }) {
  const { signIn } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [step, setStep] = useState<Step>(mode);
  const [f, setF] = useState({ name: '', email: '', password: '', code: '' });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const run = (fn: () => Promise<void>) => async (e?: FormEvent) => {
    e?.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      if ((err as { code?: string }).code === 'UserNotConfirmedException') {
        setStep('dogrula');
        setInfo('Hesabınızı doğrulamak için e-postanıza gelen kodu girin.');
      } else {
        setError(err instanceof Error ? err.message : 'Bir hata oluştu');
      }
    } finally {
      setBusy(false);
    }
  };

  const done = () => router.replace(next);

  const login = run(async () => { await signIn(f.email, f.password); done(); });
  const register = run(async () => {
    const r = await api.auth.signUp({ email: f.email, password: f.password, name: f.name });
    if (r.needsConfirmation) {
      setStep('dogrula');
      setInfo(`${f.email} adresine bir doğrulama kodu gönderdik.`);
    } else {
      await signIn(f.email, f.password);
      done();
    }
  });
  const confirmCode = run(async () => {
    await api.auth.confirm({ email: f.email, code: f.code.trim() });
    if (f.password) {
      await signIn(f.email, f.password);
      done();
    } else {
      setStep('giris');
      setInfo('Hesabınız doğrulandı, giriş yapabilirsiniz.');
    }
  });
  const forgot = run(async () => {
    await api.auth.forgotPassword({ email: f.email });
    setStep('sifirla');
    setInfo('E-postanıza gelen kodu ve yeni şifrenizi girin.');
  });
  const reset = run(async () => {
    await api.auth.confirmForgotPassword({ email: f.email, code: f.code.trim(), password: f.password });
    setStep('giris');
    setInfo('Şifreniz güncellendi, giriş yapabilirsiniz.');
  });
  const resend = run(async () => {
    await api.auth.resendCode({ email: f.email });
    setInfo('Yeni kod gönderildi.');
  });

  const sub = step === 'kayit' ? 'Kaybettiklerini bul, bulduklarını sahibine ulaştır.' : step === 'giris' ? 'Kayıp ilanlarına destek olmak için giriş yapın.' : '';
  const qs = next !== '/' ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <div className="flex min-h-screen flex-col items-center bg-white px-4 py-6">
      <Logo large className="mb-6 self-start md:ml-[max(0px,calc(50%-552px))]" />
      <Card className="w-full max-w-[400px] p-6 shadow-[0_4px_12px_rgb(0_0_0/0.15)] md:rounded-lg">
        <h1 className="m-0 mb-1 text-[32px] font-semibold">{titles[step]}</h1>
        {sub && <p className="m-0 text-muted">{sub}</p>}
        {DEMO_MODE && (step === 'giris' || step === 'kayit') && (
          <p className="my-2 rounded-md bg-warn-soft px-3 py-2 text-xs text-warn">Demo modu: herhangi bir e-posta ve 8+ karakterli şifre ile giriş yapabilirsiniz.</p>
        )}
        {info && <p role="status" className="my-2 rounded-md bg-brand-soft px-3 py-2 text-[13px] text-brand-dark">{info}</p>}
        {error && <p role="alert" className="my-1 text-[13px] text-danger">{error}</p>}

        {step === 'giris' && (
          <form className="mt-4" onSubmit={login}>
            <Field label="E-posta"><input className={`${inputClass} p-3`} type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></Field>
            <Field label="Şifre"><input className={`${inputClass} p-3`} type="password" required minLength={8} value={f.password} onChange={set('password')} autoComplete="current-password" /></Field>
            {!DEMO_MODE && <button type="button" className={linkBtn} onClick={() => setStep('unuttum')}>Şifrenizi mi unuttunuz?</button>}
            <Button type="submit" size="lg" className={submitClass} disabled={busy}>{busy ? 'Giriş yapılıyor…' : 'Giriş yap'}</Button>
          </form>
        )}
        {step === 'kayit' && (
          <form className="mt-4" onSubmit={register}>
            <Field label="Ad Soyad"><input className={`${inputClass} p-3`} required minLength={2} value={f.name} onChange={set('name')} autoComplete="name" /></Field>
            <Field label="E-posta"><input className={`${inputClass} p-3`} type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></Field>
            <Field label="Şifre (en az 8 karakter, harf ve rakam)"><input className={`${inputClass} p-3`} type="password" required minLength={8} value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
            <Button type="submit" size="lg" className={submitClass} disabled={busy}>{busy ? 'Hesap oluşturuluyor…' : 'Kabul et ve katıl'}</Button>
          </form>
        )}
        {step === 'dogrula' && (
          <form className="mt-4" onSubmit={confirmCode}>
            <Field label="E-posta"><input className={`${inputClass} p-3`} type="email" required value={f.email} onChange={set('email')} /></Field>
            <Field label="Doğrulama kodu"><input className={`${inputClass} p-3`} required inputMode="numeric" value={f.code} onChange={set('code')} autoComplete="one-time-code" /></Field>
            <Button type="submit" size="lg" className={submitClass} disabled={busy}>Doğrula</Button>
            <button type="button" className={`${linkBtn} mt-3`} disabled={busy || !f.email} onClick={() => resend()}>Kodu tekrar gönder</button>
          </form>
        )}
        {step === 'unuttum' && (
          <form className="mt-4" onSubmit={forgot}>
            <Field label="E-posta"><input className={`${inputClass} p-3`} type="email" required value={f.email} onChange={set('email')} /></Field>
            <Button type="submit" size="lg" className={submitClass} disabled={busy}>Kod gönder</Button>
          </form>
        )}
        {step === 'sifirla' && (
          <form className="mt-4" onSubmit={reset}>
            <Field label="Kod"><input className={`${inputClass} p-3`} required value={f.code} onChange={set('code')} /></Field>
            <Field label="Yeni şifre"><input className={`${inputClass} p-3`} type="password" required minLength={8} value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
            <Button type="submit" size="lg" className={submitClass} disabled={busy}>Şifreyi güncelle</Button>
          </form>
        )}
        {(step === 'dogrula' || step === 'unuttum' || step === 'sifirla') && (
          <button
            type="button"
            className={`${linkBtn} mt-3 block`}
            onClick={() => {
              setStep('giris');
              setError('');
              setInfo('');
            }}
          >
            ← Girişe dön
          </button>
        )}
      </Card>
      <p className="mt-6 text-base">
        {mode === 'giris'
          ? <>Hesabınız yok mu? <Link className="font-semibold text-brand" href={`/kayit/${qs}`}>Hemen katılın</Link></>
          : <>Zaten üye misiniz? <Link className="font-semibold text-brand" href={`/giris/${qs}`}>Giriş yapın</Link></>}
      </p>
    </div>
  );
}
