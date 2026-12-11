'use client';

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { CATEGORIES, CITIES, DETAIL_FIELDS } from '@/lib/config';
import { ApiError, type CategoryId, type Post, type PostInput, type PostType } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Avatar } from './ui/Avatar';
import { Button, iconBtnClass } from './ui/Button';
import { Field, inputClass } from './ui/Field';
import { Icon } from './ui/Icon';
import { SelectMenu } from './ui/SelectMenu';

interface FormState {
  type: PostType;
  category: CategoryId;
  title: string;
  description: string;
  city: string;
  district: string;
  location: string;
  eventDate: string;
  reward: string;
  contactPhone: string;
  details: Record<string, string>;
  images: string[];
}

const empty: FormState = {
  type: 'kayip', category: 'evcil-hayvan', title: '', description: '', city: '', district: '',
  location: '', eventDate: '', reward: '', contactPhone: '', details: {}, images: [],
};

const chip = 'inline-flex items-center gap-1 rounded-full px-3 py-[5px] text-[13px] font-semibold';

interface Props {
  onClose: () => void;
  onCreated?: (post: Post) => void;
  initialType?: PostType;
}

export default function CreatePostModal({ onClose, onCreated, initialType }: Props) {
  const { user, profile } = useAuth();
  const [f, setF] = useState<FormState>({ ...empty, type: initialType || 'kayip', city: profile?.city || '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const [discardAsk, setDiscardAsk] = useState(false);

  const dirty = !!(f.title || f.description || f.district || f.location || f.reward || f.contactPhone || f.images.length || Object.values(f.details).some(Boolean));
  const requestClose = useCallback(() => {
    if (!dirty) onClose();
    else setDiscardAsk(true);
  }, [dirty, onClose]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (discardAsk) {
        setDiscardAsk(false);
        return;
      }
      requestClose();
    };
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = '';
    };
  }, [requestClose, discardAsk]);

  type Simple = 'title' | 'description' | 'city' | 'district' | 'location' | 'eventDate' | 'reward' | 'contactPhone';
  const set = (k: Simple) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value }));
  const setDetail = (k: string) => (e: ChangeEvent<HTMLInputElement>) =>
    setF((s) => ({ ...s, details: { ...s.details, [k]: e.target.value } }));

  const addImages = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])].slice(0, 6 - f.images.length);
    e.target.value = '';
    setUploading(true);
    setMsg('');
    try {
      for (const file of files) {
        const url = await api.uploadImage(file);
        setF((s) => ({ ...s, images: [...s.images, url] }));
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Fotoğraf yüklenemedi');
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (f.title.trim().length < 5) errs.title = 'Başlık en az 5 karakter olmalı';
    if (!f.description.trim()) errs.description = 'Açıklama gerekli';
    if (!f.city) errs.city = 'Şehir seçin';
    setErrors(errs);
    if (Object.keys(errs).length) {
      setMsg(Object.values(errs).join(' · '));
      return;
    }
    if (busy || uploading) return;
    setBusy(true);
    setMsg('');
    try {
      const details = Object.fromEntries(
        Object.entries(f.details).filter(([k, v]) => v && DETAIL_FIELDS[f.category].some(([fk]) => fk === k)),
      );
      const payload: PostInput = {
        type: f.type,
        category: f.category,
        title: f.title,
        description: f.description,
        city: f.city,
        district: f.district || undefined,
        location: f.location || undefined,
        eventDate: f.eventDate || undefined,
        reward: f.type !== 'kayip' || f.reward === '' ? undefined : Number(f.reward),
        contactPhone: f.contactPhone || undefined,
        details,
        images: f.images,
      };
      const { post } = await api.createPost(payload);
      onCreated?.(post);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      setMsg(err instanceof Error ? err.message : 'Bir hata oluştu');
    } finally {
      setBusy(false);
    }
  };

  const seg = (on: boolean, tone: 'danger' | 'success') =>
    cn(
      'rounded-lg p-2.5 font-semibold ring-inset hover:bg-black/5',
      on
        ? tone === 'danger'
          ? 'bg-danger-soft text-danger ring-2 ring-danger'
          : 'bg-success-soft text-success ring-2 ring-success'
        : 'text-muted ring-1 ring-line',
    );

  const photosFull = f.images.length >= 6;
  // toISOString UTC verir; Türkiye'de 00:00–03:00 arası bugün seçilemiyordu
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 md:px-4 md:py-10"
      onMouseDown={(e) => e.target === e.currentTarget && requestClose()}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-title"
        className="relative flex min-h-screen w-full max-w-[744px] flex-col bg-white shadow-[0_8px_32px_rgb(0_0_0/0.3)] md:max-h-[calc(100vh-80px)] md:min-h-0 md:rounded-lg"
      >
        <header className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Avatar name={profile?.name || user?.name || '?'} src={profile?.avatar} size={48} />
            <div>
              <b id="create-title">{profile?.name || user?.name}</b>
              <div className="text-xs text-muted">Herkese açık ilan oluştur</div>
            </div>
          </div>
          <button type="button" className={iconBtnClass} onClick={requestClose} aria-label="Kapat"><Icon name="close" /></button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 pb-3">
          <div className="mb-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="İlan türü">
            <button type="button" role="radio" aria-checked={f.type === 'kayip'} className={seg(f.type === 'kayip', 'danger')} onClick={() => setF((s) => ({ ...s, type: 'kayip' }))}>😢 Kaybettim</button>
            <button type="button" role="radio" aria-checked={f.type === 'bulundu'} className={seg(f.type === 'bulundu', 'success')} onClick={() => setF((s) => ({ ...s, type: 'bulundu' }))}>🙌 Buldum, sahibini arıyorum</button>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                type="button"
                key={c.id}
                aria-pressed={f.category === c.id}
                className={cn(chip, f.category === c.id ? 'bg-brand-soft text-brand-dark ring-1 ring-brand ring-inset' : 'bg-[#eef3f8] text-muted hover:bg-[#dce6f1]')}
                onClick={() => setF((s) => ({ ...s, category: c.id }))}
              >
                {c.icon} {c.label}
              </button>
            ))}
          </div>

          <Field label="Başlık *" error={errors.title}>
            <input className={inputClass} value={f.title} onChange={set('title')} maxLength={120} placeholder={f.type === 'kayip' ? 'ör. Beyaz Van kedimiz Pamuk kayıp' : "ör. Kadıköy'de kahverengi cüzdan buldum"} />
          </Field>
          <Field label="Açıklama *" error={errors.description}>
            <textarea className={inputClass} rows={4} value={f.description} onChange={set('description')} maxLength={3000} placeholder="Ne oldu, ne zaman, ayırt edici özellikler neler? Ne kadar ayrıntı, o kadar iyi." />
          </Field>

          <div className="grid grid-cols-1 gap-x-3 md:grid-cols-2">
            {DETAIL_FIELDS[f.category].map(([k, label]) => (
              <Field key={k} label={label}>
                <input className={inputClass} value={f.details[k] || ''} onChange={setDetail(k)} maxLength={100} />
              </Field>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-x-3 md:grid-cols-2">
            <Field label="Şehir *" error={errors.city}>
              <SelectMenu
                variant="field"
                portal
                placement="below"
                value={f.city}
                onChange={(city) => setF((s) => ({ ...s, city }))}
                placeholder="Seçin"
                aria-label="Şehir"
                searchable
                searchPlaceholder="Şehir ara…"
                invalid={!!errors.city}
                options={[{ value: '', label: 'Seçin' }, ...CITIES.map((c) => ({ value: c, label: c }))]}
              />
            </Field>
            <Field label="İlçe / Semt"><input className={inputClass} value={f.district} onChange={set('district')} maxLength={60} /></Field>
            <Field label={f.type === 'kayip' ? 'Son görüldüğü yer' : 'Bulunduğu yer'}>
              <input className={inputClass} value={f.location} onChange={set('location')} maxLength={200} placeholder="ör. Moda Sahili" />
            </Field>
            <Field label="Tarih">
              <input className={inputClass} type="date" value={f.eventDate} onChange={set('eventDate')} max={today} />
            </Field>
            {f.type === 'kayip' && (
              <Field label="Ödül (₺, isteğe bağlı)"><input className={inputClass} type="number" min="0" value={f.reward} onChange={set('reward')} /></Field>
            )}
            <Field label="Telefon (yalnızca üyelere görünür)">
              <input className={inputClass} value={f.contactPhone} onChange={set('contactPhone')} placeholder="05xx xxx xx xx" maxLength={20} />
            </Field>
          </div>

          {f.images.length > 0 && (
            <div className="my-2 flex flex-wrap gap-2">
              {f.images.map((src, i) => (
                <div className="relative size-24 overflow-hidden rounded-md" key={src.slice(-40) + i}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="size-full object-cover" />
                  <button
                    type="button"
                    className="absolute top-1 right-1 size-[22px] rounded-full bg-black/70 text-base leading-none text-white"
                    onClick={() => setF((s) => ({ ...s, images: s.images.filter((_, j) => j !== i) }))}
                    aria-label="Fotoğrafı kaldır"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        {msg && <p role="alert" className="m-0 px-6 py-1 text-[13px] text-danger">{msg}</p>}

        <footer className="flex items-center gap-2 border-t px-6 py-3">
          <label className={cn(iconBtnClass, 'rounded font-semibold text-brand focus-within:ring-2 focus-within:ring-ink', photosFull && 'pointer-events-none opacity-40')} title="Fotoğraf ekle (en fazla 6)">
            <Icon name="photo" /> <span>{uploading ? 'Yükleniyor…' : 'Fotoğraf'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={addImages} disabled={uploading || photosFull} />
          </label>
          <span className="flex-1" />
          <Button type="submit" disabled={busy || uploading}>{busy ? 'Yayınlanıyor…' : 'Yayınla'}</Button>
        </footer>

        {discardAsk && (
          <div
            className="absolute inset-0 z-[105] flex items-center justify-center bg-black/45 p-4 md:rounded-lg"
            role="presentation"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div
              role="alertdialog"
              aria-labelledby="discard-title"
              aria-describedby="discard-desc"
              className="w-full max-w-sm rounded-lg bg-white p-5 shadow-pop"
            >
              <h3 id="discard-title" className="m-0 text-base font-semibold text-ink">
                İlanı kapatılsın mı?
              </h3>
              <p id="discard-desc" className="mb-0 mt-2 text-sm text-muted">
                Yazdığın bilgiler kaybolur. Bu işlem geri alınamaz.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDiscardAsk(false)}>
                  Yazmaya devam et
                </Button>
                <Button type="button" onClick={onClose}>
                  Kapat
                </Button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
