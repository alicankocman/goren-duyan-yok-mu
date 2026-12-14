'use client';

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { useRouter } from 'next/navigation';
import PostCard from '@/components/PostCard';
import { RightRail } from '@/components/Sidebars';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, inputClass } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { PageLayout } from '@/components/ui/PageLayout';
import { ImageCropPreview } from '@/components/ui/ImageCropPreview';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { CITIES } from '@/lib/config';
import { cropAvatarToJpeg, cropCoverToJpeg } from '@/lib/profileImageCrop';
import { ApiError, type Post, type Profile, type PostStatus } from '@/lib/types';
import { cn, formatDate } from '@/lib/utils';

interface Data {
  profile: Profile;
  posts: Post[];
}

type DraftImage = { file: File; preview: string; focusY: number };

function profileMediaError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 400 && /güncellenecek alan yok/i.test(err.message)) {
      return 'Profil güncellenemedi (sunucu bu alanı henüz kabul etmiyor olabilir). Backend’i son sürümle deploy etmeyi dene.';
    }
    return err.message;
  }
  return err instanceof Error ? err.message : fallback;
}

/** `userId` verilmezse oturum açan kullanıcının kendi profili gösterilir */
export default function ProfilePage({ userId }: { userId?: string | null }) {
  const { user, ready, setProfile: setMyProfile } = useAuth();
  const router = useRouter();
  const myId = user?.id;
  const isMe = !userId || userId === myId;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<PostStatus>('aktif');

  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState(false);
  const [draftCover, setDraftCover] = useState<DraftImage | null>(null);
  const [draftAvatar, setDraftAvatar] = useState<DraftImage | null>(null);
  const [removeCoverOnSave, setRemoveCoverOnSave] = useState(false);
  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const revokeDraft = (d: DraftImage | null) => {
    if (d?.preview.startsWith('blob:')) URL.revokeObjectURL(d.preview);
  };

  const clearDraftMedia = () => {
    setDraftCover((d) => {
      revokeDraft(d);
      return null;
    });
    setDraftAvatar((d) => {
      revokeDraft(d);
      return null;
    });
    setRemoveCoverOnSave(false);
  };

  useEffect(() => {
    if (!ready || (isMe && !myId)) return;
    let cancelled = false;
    setEditing(false);
    setActionError('');
    setData(null);
    setError('');
    (isMe ? api.getMe() : api.getUser(userId as string))
      .then((r) => {
        if (!cancelled) setData(r);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, isMe, myId, ready]);

  useEffect(() => {
    if (ready && isMe && !user) router.replace('/giris/?next=/profil/');
  }, [ready, isMe, user, router]);

  if (error) {
    return (
      <PageLayout single>
        <Card className="px-4 py-8 text-center"><h3 className="m-0 font-semibold">{error}</h3></Card>
      </PageLayout>
    );
  }
  if (!data) return <Spinner />;

  const { profile, posts } = data;
  const shown = posts.filter((p) => p.status === tab);
  const countBy = (s: PostStatus) => posts.filter((p) => p.status === s).length;
  const supportTotal = posts.reduce((a, p) => a + (p.supportCount || 0), 0);

  const openEditor = () => {
    setActionError('');
    clearDraftMedia();
    setEditing(true);
  };

  const closeEditor = () => {
    setActionError('');
    clearDraftMedia();
    setEditing(false);
  };

  const pickDraftImage = (
    e: ChangeEvent<HTMLInputElement>,
    setDraft: Dispatch<SetStateAction<DraftImage | null>>,
    onPicked?: () => void,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setActionError('');
    onPicked?.();
    setDraft((prev) => {
      revokeDraft(prev);
      return { file, preview: URL.createObjectURL(file), focusY: 50 };
    });
  };

  const queueRemoveCover = () => {
    setDraftCover((prev) => {
      revokeDraft(prev);
      return null;
    });
    setRemoveCoverOnSave(true);
  };

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setActionError('');
    try {
      const fd = Object.fromEntries(new FormData(e.currentTarget)) as Partial<Profile>;
      const payload: Partial<Profile> = { ...fd };
      if (removeCoverOnSave) payload.cover = '';
      else if (draftCover) {
        const blob = await cropCoverToJpeg(draftCover.file, draftCover.focusY);
        payload.cover = await api.uploadImage(new File([blob], 'cover.jpg', { type: 'image/jpeg' }));
      }
      if (draftAvatar) {
        const blob = await cropAvatarToJpeg(draftAvatar.file, draftAvatar.focusY);
        payload.avatar = await api.uploadImage(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }));
      }
      const r = await api.updateMe(payload);
      setData((d) => d && { ...d, profile: r.profile });
      setMyProfile(r.profile);
      clearDraftMedia();
      setEditing(false);
    } catch (err) {
      setActionError(profileMediaError(err, 'Profil kaydedilemedi'));
    } finally {
      setSaving(false);
    }
  };

  const coverPreviewSrc = draftCover?.preview ?? (removeCoverOnSave ? undefined : profile.cover);
  const avatarPreviewSrc = draftAvatar?.preview ?? profile.avatar;

  const solved = countBy('cozuldu');
  const solvedRate = posts.length ? Math.round((solved / posts.length) * 100) : 0;

  const steps = [
    { label: 'Kapak fotoğrafı ekle', done: !!profile.cover, action: openEditor },
    { label: 'Profil fotoğrafı ekle', done: !!profile.avatar, action: openEditor },
    { label: 'Kısa açıklama yaz', done: !!profile.headline, action: openEditor },
    { label: 'Şehir seç', done: !!profile.city, action: openEditor },
    { label: 'Hakkında bölümünü doldur', done: !!profile.bio, action: openEditor },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  const chip = (on: boolean) =>
    cn(
      'rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors',
      on ? 'border-success bg-success text-white' : 'border-muted/40 text-muted hover:border-muted hover:bg-black/5',
    );

  return (
    <PageLayout right={<RightRail />}>
      <div className="flex flex-col gap-2">
        {/* Üst kart: kapak, fotoğraf, kimlik bilgileri */}
        <Card as="section" className="overflow-hidden">
          <div className="relative h-[110px] overflow-hidden md:h-[200px]">
            {profile.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.cover} alt="" className="absolute inset-0 size-full object-cover" />
            ) : (
              <div aria-hidden className="absolute inset-0 bg-linear-to-br from-[#c9d7e6] via-[#6e98c2] to-brand">
                <div className="absolute -top-24 -right-10 size-72 rounded-full bg-white/10" />
                <div className="absolute -bottom-32 left-1/3 size-80 rounded-full bg-white/10" />
                <div className="absolute top-6 left-10 size-24 rounded-full border-[14px] border-white/15" />
              </div>
            )}
          </div>
          <div className="relative flow-root px-4 pb-5 md:px-6">
            <div className="relative -mt-16 w-max md:-mt-[108px]">
              <Avatar name={profile.name} src={profile.avatar} size={152} ring className="max-md:size-28! max-md:text-4xl!" />
            </div>

            {isMe && (
              <IconButton label="Profili düzenle" className="absolute top-3 right-3" onClick={openEditor}>
                <PencilIcon />
              </IconButton>
            )}

            <h1 className="mt-3 mb-0 text-2xl leading-tight font-semibold">{profile.name}</h1>
            {profile.headline && <p className="mt-1 mb-0 text-base">{profile.headline}</p>}
            <p className="mt-1 mb-0 text-sm text-muted">
              {profile.city && <><Icon name="pin" size={12} /> {profile.city}</>}
              {profile.city && profile.createdAt && ' · '}
              {profile.createdAt && `${formatDate(profile.createdAt)} tarihinden beri üye`}
            </p>
            <p className="mt-2 mb-0 text-sm font-semibold text-brand">
              {posts.length} ilan · {supportTotal} destek
            </p>

            {actionError && !editing && <p role="alert" className="mt-2 mb-0 text-[13px] text-danger">{actionError}</p>}
          </div>
        </Card>

        {/* Profil gücü: yalnızca kendi profilinde ve eksik alan varken */}
        {isMe && doneCount < steps.length && (
          <Card as="section" className="px-4 py-5 md:px-6">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="m-0 text-base font-semibold">Profilini tamamla</h2>
              <span className="text-sm text-muted">{doneCount}/{steps.length} adım</span>
            </div>
            <div role="progressbar" aria-label="Profil doluluk oranı" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount} className="mt-3 h-2 overflow-hidden rounded-full bg-black/10">
              <div className="h-full rounded-full bg-success transition-[width] duration-500" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {steps.filter((s) => !s.done).map((s) => (
                <button key={s.label} type="button" onClick={s.action} disabled={saving} className="rounded-full border border-dashed border-brand/60 px-3 py-1 text-sm font-semibold text-brand hover:bg-brand/10">
                  + {s.label}
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Hakkında */}
        {(profile.bio || isMe) && (
          <Card as="section" className="px-4 py-5 md:px-6">
            <h2 className="m-0 text-xl font-semibold">Hakkında</h2>
            {profile.bio ? (
              <Bio key={profile.bio} text={profile.bio} />
            ) : (
              <p className="mt-2 mb-0 text-sm text-muted">Kendinden birkaç cümleyle bahset.</p>
            )}
          </Card>
        )}

        {/* Özet */}
        <Card as="section" className="px-4 py-5 md:px-6">
          <h2 className="m-0 text-xl font-semibold">Özet</h2>
          <dl className="mt-3 mb-0 grid grid-cols-3 gap-2 md:gap-3">
            <Stat label="Toplam ilan" value={posts.length} />
            <Stat label="Çözülen" value={solved} />
            <Stat label="Destek" value={supportTotal} />
          </dl>
          {posts.length > 0 && (
            <p className="mt-3 mb-0 text-sm text-muted">İlanların <b className="text-success">%{solvedRate}</b> kadarı çözüldü.</p>
          )}
        </Card>

        {/* Etkinlik */}
        <section>
          <Card className="px-4 py-5 md:px-6">
            <h2 className="m-0 text-xl font-semibold">Etkinlik</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" aria-pressed={tab === 'aktif'} className={chip(tab === 'aktif')} onClick={() => setTab('aktif')}>Aktif ilanlar ({countBy('aktif')})</button>
              <button type="button" aria-pressed={tab === 'cozuldu'} className={chip(tab === 'cozuldu')} onClick={() => setTab('cozuldu')}>Çözülenler ({countBy('cozuldu')})</button>
            </div>
            {!shown.length && (
              <div className="mt-4 rounded-lg border border-dashed border-muted/40 px-4 py-8 text-center">
                <p className="m-0 font-semibold">Burada henüz ilan yok.</p>
                <p className="mt-1 mb-0 text-sm text-muted">{tab === 'aktif' ? 'Yeni ilanlar burada listelenir.' : 'Çözülen ilanlar burada listelenir.'}</p>
              </div>
            )}
          </Card>
          <div className="mt-2">
            {shown.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                galleryVariant="profile"
                onChange={(np) => setData((d) => d && { ...d, posts: d.posts.map((x) => (x.id === np.id ? np : x)) })}
                onDelete={(pid) => setData((d) => d && { ...d, posts: d.posts.filter((x) => x.id !== pid) })}
              />
            ))}
          </div>
        </section>
      </div>

      {isMe && editing && (
        <EditDialog onClose={closeEditor}>
          <form onSubmit={save}>
            <div className="max-h-[65vh] overflow-y-auto px-6 py-4">
              {actionError && (
                <p role="alert" className="mt-0 mb-4 rounded-md bg-danger/10 px-3 py-2 text-[13px] text-danger">
                  {actionError}
                </p>
              )}
              <fieldset className="m-0 mb-5 border-0 p-0">
                <legend className="mb-3 text-sm font-semibold text-ink">Görseller</legend>
                <div className="space-y-4">
                  <div>
                    <span className="text-xs font-medium text-muted">Kapak fotoğrafı</span>
                    <p className="mt-0.5 mb-2 text-[11px] text-muted">
                      Görseli seç, konumu kaydır; değişiklikler <b className="font-semibold text-ink">Kaydet</b> ile uygulanır.
                    </p>
                    {draftCover ? (
                      <ImageCropPreview
                        src={draftCover.preview}
                        focusY={draftCover.focusY}
                        aspect={4}
                        onFocusYChange={(focusY) => setDraftCover((d) => d && { ...d, focusY })}
                      />
                    ) : coverPreviewSrc ? (
                      <div className="relative w-full overflow-hidden rounded-lg border border-black/10 bg-[#eef3f8]" style={{ aspectRatio: '4' }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={coverPreviewSrc} alt="" className="size-full object-cover" />
                      </div>
                    ) : (
                      <div
                        className="flex w-full items-center justify-center rounded-lg border border-black/10 bg-linear-to-br from-[#c9d7e6] via-[#6e98c2] to-brand text-xs text-white/90"
                        style={{ aspectRatio: '4' }}
                      >
                        Kapak yok
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => coverRef.current?.click()}>
                        {draftCover ? 'Başka kapak seç' : 'Kapak yükle'}
                      </Button>
                      {(profile.cover || draftCover) && !removeCoverOnSave && (
                        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={queueRemoveCover}>
                          Kapağı kaldır
                        </Button>
                      )}
                    </div>
                    <input
                      ref={coverRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      aria-label="Kapak fotoğrafı seç"
                      onChange={(e) => pickDraftImage(e, setDraftCover, () => setRemoveCoverOnSave(false))}
                    />
                  </div>
                  <div className="flex flex-wrap items-start gap-4 border-t border-black/10 pt-4">
                    {draftAvatar ? (
                      <div className="w-[88px] shrink-0">
                        <ImageCropPreview
                          src={draftAvatar.preview}
                          focusY={draftAvatar.focusY}
                          aspect={1}
                          round
                          onFocusYChange={(focusY) => setDraftAvatar((d) => d && { ...d, focusY })}
                        />
                      </div>
                    ) : (
                      <Avatar name={profile.name} src={avatarPreviewSrc} size={72} ring className="shrink-0 shadow-sm" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-medium text-muted">Profil fotoğrafı</span>
                      <div className="mt-2">
                        <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => avatarRef.current?.click()}>
                          {draftAvatar ? 'Başka fotoğraf seç' : 'Fotoğraf yükle'}
                        </Button>
                      </div>
                      <input
                        ref={avatarRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        aria-label="Profil fotoğrafı seç"
                        onChange={(e) => pickDraftImage(e, setDraftAvatar)}
                      />
                    </div>
                  </div>
                </div>
              </fieldset>
              <Field label="Ad Soyad"><input className={inputClass} name="name" defaultValue={profile.name} required minLength={2} maxLength={60} /></Field>
              <Field label="Kısa açıklama"><input className={inputClass} name="headline" defaultValue={profile.headline} maxLength={120} placeholder="ör. Hayvansever · Kadıköy" /></Field>
              <Field label="Şehir">
                <select className={inputClass} name="city" defaultValue={profile.city}>
                  <option value="">Seçin</option>
                  {CITIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Hakkımda"><textarea className={inputClass} name="bio" rows={5} defaultValue={profile.bio} maxLength={500} /></Field>
            </div>
            <div className="flex justify-end gap-2 border-t border-black/10 px-6 py-3">
              <Button variant="ghost" onClick={closeEditor}>Vazgeç</Button>
              <Button type="submit" className="rounded-full!" disabled={saving}>
                {saving ? 'Kaydediliyor…' : 'Kaydet'}
              </Button>
            </div>
          </form>
        </EditDialog>
      )}
    </PageLayout>
  );
}

/** Üç satıra sığmayan metni kısaltır; düğme yalnızca gerçekten taşma varsa görünür */
function Bio({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const observer = new ResizeObserver(() => setClipped(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);

  return (
    <>
      <p ref={ref} className={cn('mt-2 mb-0 text-sm leading-relaxed break-words whitespace-pre-wrap', !open && 'line-clamp-3')}>{text}</p>
      {(clipped || open) && (
        <button type="button" aria-expanded={open} className="mt-1 text-sm font-semibold text-muted hover:text-brand hover:underline" onClick={() => setOpen((v) => !v)}>
          {open ? 'Daha az göster' : '…devamını gör'}
        </button>
      )}
    </>
  );
}

/** Tarayıcının yerleşik modal penceresi: odak hapsi ve Esc ile kapanma hazır gelir */
function EditDialog({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="profil-duzenle-baslik"
      className="m-auto w-[calc(100%-32px)] max-w-[744px] rounded-lg bg-white p-0 text-ink shadow-xl backdrop:bg-black/60"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="flex items-center justify-between border-b border-black/10 px-6 py-3">
        <h2 id="profil-duzenle-baslik" className="m-0 text-xl font-semibold">Profili düzenle</h2>
        <IconButton label="Kapat" onClick={onClose}>
          <span aria-hidden className="text-2xl leading-none">×</span>
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}

function IconButton({ label, className, onClick, children }: { label: string; className?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn('flex size-10 items-center justify-center rounded-full text-muted hover:bg-black/5', className)}
    >
      {children}
    </button>
  );
}

function PencilIcon() {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse rounded-lg bg-black/[0.03] px-3 py-3 md:px-4">
      <dt className="text-xs text-muted md:text-sm">{label}</dt>
      <dd className="m-0 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}