'use client';

import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { DEMO_MODE } from '@/lib/config';
import { cn, safeNext } from '@/lib/utils';

type Step = 'giris' | 'kayit' | 'dogrula' | 'unuttum' | 'sifirla';

const titles: Record<Step, string> = {
  giris: 'Tekrar hoş geldiniz',
  kayit: 'Aramıza katılın',
  dogrula: 'E-postanızı doğrulayın',
  unuttum: 'Şifremi unuttum',
  sifirla: 'Yeni şifre belirleyin',
};

const leads: Record<Step, string> = {
  giris: 'İlanlarınızı yönetmek ve kayıp ilanlarına destek olmak için giriş yapın.',
  kayit: 'Kaybettiklerini bul, bulduklarını sahibine ulaştır. Ücretsiz ve topluluk odaklı.',
  dogrula: 'E-postanıza gönderdiğimiz doğrulama kodunu girin.',
  unuttum: 'E-posta adresinizi yazın, size bir sıfırlama kodu gönderelim.',
  sifirla: 'Kodu ve yeni şifrenizi girerek hesabınıza yeniden erişin.',
};

const perks = [
  'Kayıp ilanını dakikalar içinde yayınla',
  'Destek ve “Gördüm!” ihbarlarıyla daha çok kişiye ulaş',
  'Güvenli, yerel yardımlaşma ağı',
];

const authInput =
  'w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-ink outline-0 placeholder:text-muted/60 transition-[box-shadow,border-color] hover:border-ink/30 focus:border-brand focus:ring-4 focus:ring-brand/15';

const linkBtn = 'font-semibold text-brand hover:underline focus-visible:underline outline-0';

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(pw) && /\d/.test(pw)) s++;
  if (pw.length >= 12 || /[^\w\s]/.test(pw)) s++;
  return s;
}

function Spinner() {
  return (
    <svg className="mr-2 size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Paw({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <ellipse cx="12" cy="16.2" rx="4.6" ry="3.8" />
      <ellipse cx="5.4" cy="11.2" rx="2" ry="2.6" transform="rotate(-18 5.4 11.2)" />
      <ellipse cx="9.3" cy="6.6" rx="2" ry="2.7" transform="rotate(-6 9.3 6.6)" />
      <ellipse cx="14.7" cy="6.6" rx="2" ry="2.7" transform="rotate(6 14.7 6.6)" />
      <ellipse cx="18.6" cy="11.2" rx="2" ry="2.6" transform="rotate(18 18.6 11.2)" />
    </svg>
  );
}

function PasswordInput({
  value,
  onChange,
  autoComplete,
}: {
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  autoComplete: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        className={cn(authInput, 'pr-20')}
        type={show ? 'text' : 'password'}
        required
        minLength={8}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? 'Şifreyi gizle' : 'Şifreyi göster'}
        aria-pressed={show}
        className="absolute inset-y-0 right-2 my-2 rounded-lg px-3 text-xs font-semibold text-muted outline-0 hover:bg-black/[0.05] hover:text-ink focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        {show ? 'Gizle' : 'Göster'}
      </button>
    </div>
  );
}

function StrengthMeter({ value }: { value: string }) {
  if (!value) return null;
  const s = strength(value);
  const labels = ['Çok zayıf', 'Zayıf', 'İyi', 'Güçlü'];
  const colors = ['bg-danger', 'bg-danger', 'bg-warn', 'bg-brand'];
  return (
    <div className="-mt-1 mb-1" aria-live="polite">
      <div className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn('h-1 flex-1 rounded-full bg-black/10 transition-colors', i < s && colors[s])} />
        ))}
      </div>
      <p className="mt-1.5 mb-0 text-xs text-muted">Şifre gücü: {labels[s]}</p>
    </div>
  );
}

function Notice({ tone, children, role }: { tone: 'info' | 'error' | 'warn'; children: ReactNode; role?: 'status' | 'alert' }) {
  const styles = {
    info: 'bg-brand-soft text-brand-dark',
    error: 'bg-danger-soft text-danger',
    warn: 'bg-warn-soft text-warn',
  }[tone];
  return (
    <div role={role} className={cn('mt-6 rounded-xl px-4 py-3 text-[13px] leading-relaxed', styles)}>
      {children}
    </div>
  );
}

/** Sol panel: "radar" illüstrasyonu — kayıp bir dostu arayan topluluk metaforu */
function Radar() {
  return (
    <div className="relative mx-auto size-[300px] xl:size-[360px]" aria-hidden>
      <div className="absolute inset-0 rounded-full border border-white/20 bg-white/[0.04]" />
      <div className="absolute inset-[14%] rounded-full border border-white/20" />
      <div className="absolute inset-[28%] rounded-full border border-white/25" />
      <div className="absolute inset-[42%] rounded-full border border-white/30" />

      {/* tarama ışığı */}
      <div className="absolute inset-0 animate-[spin_7s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgba(255,255,255,0.28)_55deg,transparent_56deg)] motion-reduce:animate-none" />

      {/* merkez */}
      <div className="absolute top-1/2 left-1/2 size-[76px] -translate-x-1/2 -translate-y-1/2">
        <span className="absolute inset-0 animate-ping rounded-full bg-white/40 motion-reduce:animate-none" />
        <span className="relative flex size-full items-center justify-center rounded-full bg-white text-brand shadow-[0_12px_40px_-8px_rgba(0,0,0,0.45)]">
          <Paw className="size-9" />
        </span>
      </div>

      {/* tespit noktaları */}
      {[
        'top-[16%] left-[62%]',
        'top-[70%] left-[22%]',
        'top-[58%] left-[82%]',
      ].map((pos, i) => (
        <span key={pos} className={cn('absolute size-3', pos)}>
          <span
            className="absolute inset-0 animate-ping rounded-full bg-white/70 motion-reduce:animate-none"
            style={{ animationDelay: `${i * 0.9}s` }}
          />
          <span className="absolute inset-0 rounded-full bg-white" />
        </span>
      ))}

      {/* bildirim kartları */}
      <div className="absolute -top-2 -left-6 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-ink shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] xl:-left-10">
        <span className="size-2 rounded-full bg-emerald-500" />
        Yeni “Gördüm!” ihbarı
      </div>
      <div className="absolute -right-4 -bottom-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-ink shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] xl:-right-8">
        <span className="text-brand">♥</span>
        Mahalle ilana destek verdi
      </div>
    </div>
  );
}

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

  const login = run(async () => {
    await signIn(f.email, f.password);
    done();
  });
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

  const qs = next !== '/' ? `?next=${encodeURIComponent(next)}` : '';
  const showModeLinks = step === 'giris' || step === 'kayit';

  const submitLabel = (idle: string, loading: string) =>
    busy ? (
      <>
        <Spinner />
        {loading}
      </>
    ) : (
      idle
    );

  const submitClass = 'mt-7 w-full';
  const codeInput = cn(authInput, 'text-center text-2xl font-semibold tracking-[0.4em]');

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      {/* ───────── Sol panel (masaüstü, kenardan kenara) ───────── */}
      <aside className="relative hidden overflow-hidden bg-linear-to-br from-brand-dark via-brand to-[#378fe9] text-white lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-10 xl:px-20">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.14)_1px,transparent_1px)] bg-[length:26px_26px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
        />
        <div aria-hidden className="pointer-events-none absolute -top-32 -right-24 size-96 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-20 size-[28rem] rounded-full bg-black/10 blur-2xl" />

        <Link href="/" className="relative z-10 inline-flex items-center gap-3 self-start hover:no-underline">
          <Image src="/logo-icon.png" alt="" width={48} height={48} className="size-12 object-contain" priority />
          <span className="text-lg font-semibold leading-tight">
            Gören Duyan
            <span className="block text-white/90">Yok Mu?</span>
          </span>
        </Link>

        <div className="relative z-10 py-10">
          <Radar />
        </div>

        <div className="relative z-10">
          <h2 className="m-0 max-w-lg text-[2rem] font-semibold leading-[1.15] tracking-tight xl:text-4xl">
            Kaybolan her dostun yanında bir topluluk var.
          </h2>
          <ul className="mt-6 mb-0 space-y-2.5 p-0 text-[15px] text-white/90">
            {perks.map((text) => (
              <li key={text} className="flex list-none items-start gap-3">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-bold text-brand" aria-hidden>
                  ✓
                </span>
                {text}
              </li>
            ))}
          </ul>
          <p className="mt-8 mb-0 text-xs text-white/60">© {new Date().getFullYear()} Gören Duyan Yok Mu?</p>
        </div>
      </aside>

      {/* ───────── Form kolonu ───────── */}
      <div className="flex min-h-screen flex-col">
        {/* Mobil marka şeridi */}
        <div className="relative overflow-hidden bg-linear-to-br from-brand-dark via-brand to-[#378fe9] px-5 pt-4 pb-14 text-white lg:hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.14)_1px,transparent_1px)] bg-[length:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
          />
          <Paw className="pointer-events-none absolute -right-5 -bottom-8 size-36 rotate-12 text-white/10" />
          <div className="relative flex items-center justify-between">
            <Link href="/" className="inline-flex items-center gap-2 hover:no-underline">
              <Image src="/logo-icon.png" alt="" width={32} height={32} className="size-8 object-contain" priority />
              <span className="text-sm font-semibold leading-tight">
                Gören Duyan <span className="block text-white/90">Yok Mu?</span>
              </span>
            </Link>
            <Link href="/" className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:no-underline">
              Ana sayfa
            </Link>
          </div>
          <p className="relative mt-5 mb-0 max-w-[15rem] text-lg font-semibold leading-snug">Kaybolan her dostun yanında bir topluluk var.</p>
        </div>

        {/* Üst çubuk */}
        <div className="hidden items-center justify-between px-10 pt-10 text-sm lg:flex lg:px-14">
          <Link href="/" className="font-semibold text-muted hover:text-brand hover:no-underline">
            ← Ana sayfa
          </Link>
          {showModeLinks && (
            <p className="m-0 text-muted">
              {mode === 'giris' ? 'Hesabınız yok mu? ' : 'Zaten üye misiniz? '}
              <Link className={linkBtn} href={mode === 'giris' ? `/kayit/${qs}` : `/giris/${qs}`}>
                {mode === 'giris' ? 'Kayıt olun' : 'Giriş yapın'}
              </Link>
            </p>
          )}
        </div>

        <main className="relative z-10 -mt-7 flex flex-1 flex-col rounded-t-[28px] bg-white px-6 pt-6 pb-10 sm:px-10 lg:mt-0 lg:items-center lg:justify-center lg:rounded-none lg:py-10">
          <div className="mx-auto w-full max-w-[400px]">
            {showModeLinks && (
              <div className="mb-6 grid grid-cols-2 gap-1 rounded-full bg-black/[0.06] p-1 lg:hidden">
                {(
                  [
                    ['giris', 'Giriş yap'],
                    ['kayit', 'Kayıt ol'],
                  ] as const
                ).map(([key, label]) => (
                  <Link
                    key={key}
                    href={`/${key}/${qs}`}
                    aria-current={step === key ? 'page' : undefined}
                    className={cn(
                      'rounded-full py-2.5 text-center text-sm font-semibold transition-colors hover:no-underline',
                      step === key ? 'bg-white text-ink shadow-sm' : 'text-muted',
                    )}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            )}
            <h1 className="m-0 text-[1.75rem] font-semibold leading-tight tracking-tight text-ink lg:text-[2rem]">{titles[step]}</h1>
            <p className="mt-3 mb-0 text-[15px] leading-relaxed text-muted">{leads[step]}</p>

            {DEMO_MODE && showModeLinks && <Notice tone="warn">Demo modu: herhangi bir e-posta ve 8+ karakterli şifre ile giriş yapabilirsiniz.</Notice>}
            {info && (
              <Notice tone="info" role="status">
                {info}
              </Notice>
            )}
            {error && (
              <Notice tone="error" role="alert">
                {error}
              </Notice>
            )}

            {step === 'giris' && (
              <form className="mt-8" onSubmit={login} aria-busy={busy}>
                <Field label="E-posta">
                  <input className={authInput} type="email" required value={f.email} onChange={set('email')} autoComplete="email" placeholder="ornek@eposta.com" />
                </Field>
                <Field label="Şifre">
                  <PasswordInput value={f.password} onChange={set('password')} autoComplete="current-password" />
                </Field>
                {!DEMO_MODE && (
                  <div className="mt-1 text-right">
                    <button type="button" className={cn(linkBtn, 'text-sm')} onClick={() => setStep('unuttum')}>
                      Şifrenizi mi unuttunuz?
                    </button>
                  </div>
                )}
                <Button type="submit" size="lg" className={submitClass} disabled={busy}>
                  {submitLabel('Giriş yap', 'Giriş yapılıyor…')}
                </Button>
              </form>
            )}

            {step === 'kayit' && (
              <form className="mt-8" onSubmit={register} aria-busy={busy}>
                <Field label="Ad Soyad">
                  <input className={authInput} required minLength={2} value={f.name} onChange={set('name')} autoComplete="name" placeholder="Adınız Soyadınız" />
                </Field>
                <Field label="E-posta">
                  <input className={authInput} type="email" required value={f.email} onChange={set('email')} autoComplete="email" placeholder="ornek@eposta.com" />
                </Field>
                <Field label="Şifre (en az 8 karakter, harf ve rakam)">
                  <PasswordInput value={f.password} onChange={set('password')} autoComplete="new-password" />
                </Field>
                <StrengthMeter value={f.password} />
                <Button type="submit" size="lg" className={submitClass} disabled={busy}>
                  {submitLabel('Kabul et ve katıl', 'Hesap oluşturuluyor…')}
                </Button>
                <p className="mt-4 mb-0 text-center text-xs leading-relaxed text-muted">
                  Kayıt olarak{' '}
                  <Link href="/" className="text-brand hover:underline">
                    kullanım koşullarını
                  </Link>{' '}
                  kabul etmiş olursunuz.
                </p>
              </form>
            )}

            {step === 'dogrula' && (
              <form className="mt-8" onSubmit={confirmCode} aria-busy={busy}>
                <Field label="E-posta">
                  <input className={authInput} type="email" required value={f.email} onChange={set('email')} autoComplete="email" />
                </Field>
                <Field label="Doğrulama kodu">
                  <input className={codeInput} required inputMode="numeric" value={f.code} onChange={set('code')} autoComplete="one-time-code" placeholder="······" />
                </Field>
                <Button type="submit" size="lg" className={submitClass} disabled={busy}>
                  {submitLabel('Doğrula', 'Doğrulanıyor…')}
                </Button>
                <p className="mt-4 mb-0 text-center text-sm text-muted">
                  Kod gelmedi mi?{' '}
                  <button type="button" className={linkBtn} disabled={busy || !f.email} onClick={() => resend()}>
                    Tekrar gönder
                  </button>
                </p>
              </form>
            )}

            {step === 'unuttum' && (
              <form className="mt-8" onSubmit={forgot} aria-busy={busy}>
                <Field label="E-posta">
                  <input className={authInput} type="email" required value={f.email} onChange={set('email')} autoComplete="email" placeholder="ornek@eposta.com" />
                </Field>
                <Button type="submit" size="lg" className={submitClass} disabled={busy}>
                  {submitLabel('Kod gönder', 'Gönderiliyor…')}
                </Button>
              </form>
            )}

            {step === 'sifirla' && (
              <form className="mt-8" onSubmit={reset} aria-busy={busy}>
                <Field label="Kod">
                  <input className={codeInput} required inputMode="numeric" value={f.code} onChange={set('code')} autoComplete="one-time-code" placeholder="······" />
                </Field>
                <Field label="Yeni şifre">
                  <PasswordInput value={f.password} onChange={set('password')} autoComplete="new-password" />
                </Field>
                <StrengthMeter value={f.password} />
                <Button type="submit" size="lg" className={submitClass} disabled={busy}>
                  {submitLabel('Şifreyi güncelle', 'Güncelleniyor…')}
                </Button>
              </form>
            )}

            {(step === 'dogrula' || step === 'unuttum' || step === 'sifirla') && (
              <button
                type="button"
                className={cn(linkBtn, 'mt-6 text-sm')}
                onClick={() => {
                  setStep('giris');
                  setError('');
                  setInfo('');
                }}
              >
                ← Girişe dön
              </button>
            )}
          </div>

          {/* Mobil: ekranın altını dolduran güven bloğu */}
          <div className="mx-auto mt-auto w-full max-w-[400px] pt-10 lg:hidden">
            <div className="rounded-2xl border border-brand/15 bg-brand-soft/60 p-5">
              <p className="m-0 mb-3 text-xs font-semibold tracking-wider text-brand-dark uppercase">Neden Gören Duyan?</p>
              <ul className="m-0 space-y-3 p-0">
                {perks.map((text) => (
                  <li key={text} className="flex list-none items-start gap-3 text-sm leading-snug text-ink">
                    <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white" aria-hidden>
                      ✓
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-5 mb-0 text-center text-xs text-muted">© {new Date().getFullYear()} Gören Duyan Yok Mu?</p>
          </div>
        </main>
      </div>
    </div>
  );
}
