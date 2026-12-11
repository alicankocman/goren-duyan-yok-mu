'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import PostCard from '@/components/PostCard';
import { RightRail } from '@/components/Sidebars';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, inputClass } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { PageLayout } from '@/components/ui/PageLayout';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { CITIES } from '@/lib/config';
import type { Post, Profile, PostStatus } from '@/lib/types';
import { cn, formatDate } from '@/lib/utils';

interface Data {
  profile: Profile;
  posts: Post[];
}

/** `userId` verilmezse oturum açan kullanıcının kendi profili gösterilir */
export default function ProfilePage({ userId }: { userId?: string | null }) {
  const { user, ready, setProfile: setMyProfile } = useAuth();
  const router = useRouter();
  const isMe = !userId || userId === user?.id;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<PostStatus>('aktif');

  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ready || (isMe && !user)) return;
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
  }, [userId, isMe, user, ready]);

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

  const updateProfile = async (changes: () => Promise<Partial<Profile>>) => {
    setSaving(true);
    setActionError('');
    try {
      const r = await api.updateMe(await changes());
      setData((d) => d && { ...d, profile: r.profile });
      setMyProfile(r.profile);
      return true;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Profil güncellenemedi');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.currentTarget)) as Partial<Profile>;
    if (await updateProfile(async () => fd)) setEditing(false);
  };

  const changeAvatar = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) await updateProfile(async () => ({ avatar: await api.uploadImage(file) }));
  };

  const tabBtn = (on: boolean) =>
    cn('border-b-2 px-3 py-3.5 font-semibold', on ? 'border-success text-success' : 'border-transparent text-muted');

  return (
    <PageLayout right={<RightRail />}>
      <Card as="section" className="overflow-hidden">
        <div className="h-[120px] bg-linear-to-br from-[#c9d7e6] via-[#6e98c2] to-brand md:h-[200px]" />
        <div className="relative flow-root px-6 pb-6">
          <div className="relative -mt-[70px] w-max md:-mt-[100px]">
            <Avatar name={profile.name} src={profile.avatar} size={140} ring className="max-md:size-24! max-md:text-4xl!" />
            {isMe && (
              <label className="absolute right-2.5 bottom-2.5 flex size-[34px] items-center justify-center rounded-full bg-white text-muted shadow-[0_1px_4px_rgb(0_0_0/0.3)] focus-within:ring-2 focus-within:ring-ink" title="Profil fotoğrafını değiştir">
                <Icon name="photo" size={18} />
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Profil fotoğrafını değiştir" disabled={saving} onChange={changeAvatar} />
              </label>
            )}
          </div>
          {isMe && !editing && (
            <Button variant="outline" className="absolute top-4 right-6" onClick={() => setEditing(true)}>Profili düzenle</Button>
          )}
          {actionError && <p role="alert" className="mt-2 mb-0 text-[13px] text-danger">{actionError}</p>}
          {!editing ? (
            <>
              <h1 className="mt-2 mb-0 text-2xl font-semibold">{profile.name}</h1>
              {profile.headline && <p className="mt-0.5 mb-1 text-base">{profile.headline}</p>}
              <p className="text-xs text-muted">
                {profile.city && <><Icon name="pin" size={12} /> {profile.city} · </>}
                {profile.createdAt && `${formatDate(profile.createdAt)} tarihinden beri üye`}
              </p>
              {profile.bio && <p className="mt-3 whitespace-pre-wrap">{profile.bio}</p>}
              <div className="mt-3 flex gap-5 font-semibold text-brand">
                <span><b>{posts.length}</b> ilan</span>
                <span><b>{countBy('cozuldu')}</b> çözülen</span>
                <span><b>{posts.reduce((a, p) => a + (p.supportCount || 0), 0)}</b> destek</span>
              </div>
            </>
          ) : (
            <form className="mt-3 max-w-[520px]" onSubmit={save}>
              <Field label="Ad Soyad"><input className={inputClass} name="name" defaultValue={profile.name} required minLength={2} maxLength={60} /></Field>
              <Field label="Kısa açıklama"><input className={inputClass} name="headline" defaultValue={profile.headline} maxLength={120} placeholder="ör. Hayvansever · Kadıköy" /></Field>
              <Field label="Şehir">
                <select className={inputClass} name="city" defaultValue={profile.city}>
                  <option value="">Seçin</option>
                  {CITIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Hakkımda"><textarea className={inputClass} name="bio" rows={3} defaultValue={profile.bio} maxLength={500} /></Field>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setEditing(false)}>Vazgeç</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</Button>
              </div>
            </form>
          )}
        </div>
      </Card>

      <div className="mx-auto w-full max-w-[555px]">
        <Card className="mb-1 flex px-2">
          <button type="button" className={tabBtn(tab === 'aktif')} onClick={() => setTab('aktif')}>Aktif ilanlar ({countBy('aktif')})</button>
          <button type="button" className={tabBtn(tab === 'cozuldu')} onClick={() => setTab('cozuldu')}>Çözülenler ({countBy('cozuldu')})</button>
        </Card>
        {shown.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            galleryVariant="profile"
            onChange={(np) => setData((d) => d && { ...d, posts: d.posts.map((x) => (x.id === np.id ? np : x)) })}
            onDelete={(pid) => setData((d) => d && { ...d, posts: d.posts.filter((x) => x.id !== pid) })}
          />
        ))}
        {!shown.length && <Card className="px-4 py-8 text-center"><p className="m-0 text-muted">Burada henüz ilan yok.</p></Card>}
      </div>
    </PageLayout>
  );
}
