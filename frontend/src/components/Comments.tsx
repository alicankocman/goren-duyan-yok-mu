'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { CommentType, Post, PostComment } from '@/lib/types';
import { cn, postHref, timeAgo, userHref } from '@/lib/utils';
import { Avatar } from './ui/Avatar';
import { Button, linkBtnClass } from './ui/Button';
import { Spinner } from './ui/Spinner';

interface CommentsProps {
  post: Post;
  initial?: PostComment[];
  mode: CommentType;
  setMode: (m: CommentType) => void;
  onAdded?: (c: PostComment) => void;
}

const textField = 'w-full min-h-10 resize-y border px-3.5 py-[9px] outline-0 focus:ring-1 focus:ring-ink';

export default function Comments({ post, initial, mode, setMode, onAdded }: CommentsProps) {
  const { user, profile } = useAuth();
  const [comments, setComments] = useState<PostComment[] | null>(initial ?? null);
  const [text, setText] = useState('');
  const [where, setWhere] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Detay sayfası açılır açılmaz odaklanma: sayfa kayar, mobilde klavye açılır
  const skipFocus = useRef(!!initial);
  const isSighting = mode === 'gordum';

  useEffect(() => {
    if (!initial) api.getPost(post.id).then((r) => setComments(r.comments)).catch(() => {
      setLoadError(true);
      setComments([]);
    });
  }, [post.id, initial]);

  useEffect(() => {
    if (skipFocus.current && mode === 'yorum') return;
    skipFocus.current = false;
    if (user) inputRef.current?.focus();
  }, [mode, user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const { comment } = await api.addComment(post.id, { text, type: mode, location: isSighting ? where : undefined });
      setComments((c) => [...(c || []), comment]);
      setText('');
      setWhere('');
      setMode('yorum');
      onAdded?.(comment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bir hata oluştu');
    } finally {
      setBusy(false);
    }
  };

  const fieldRadius = isSighting ? 'rounded-lg border-danger' : 'rounded-[20px] border-black/40';

  return (
    <section className="px-4 pt-1 pb-3">
      {user ? (
        <form onSubmit={submit} className="mb-3">
          {isSighting && (
            <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">
              <b>👀 {post.type === 'kayip' ? 'Gördüm ihbarı' : 'Bu benim!'}</b>
              <span className="min-w-50 flex-1 text-ink">
                {post.type === 'kayip'
                  ? 'Nerede ve ne zaman gördüğünüzü olabildiğince ayrıntılı yazın.'
                  : 'Size ait olduğunu kanıtlayacak ayırt edici bir bilgi yazın.'}
              </span>
              <button type="button" className={linkBtnClass} onClick={() => setMode('yorum')}>Normal yoruma dön</button>
            </div>
          )}
          <div className="flex items-start gap-2">
            <Avatar name={profile?.name || user.name || '?'} src={profile?.avatar} size={40} />
            <div className="flex flex-1 flex-col gap-1.5">
              {isSighting && post.type === 'kayip' && (
                <input className={cn(textField, fieldRadius)} value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Nerede gördünüz? (ör. Moda Parkı girişi)" maxLength={200} aria-label="Görüldüğü yer" />
              )}
              <textarea
                ref={inputRef}
                className={cn(textField, fieldRadius)}
                rows={isSighting ? 3 : 1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={isSighting ? 'Ayrıntıları yazın…' : 'Yorum ekleyin…'}
                maxLength={1000}
                aria-label={isSighting ? 'İhbar ayrıntıları' : 'Yorum'}
              />
            </div>
          </div>
          {error && <p role="alert" className="my-1 text-[13px] text-danger">{error}</p>}
          {text.trim() && (
            <div className="mt-2 flex justify-end">
              <Button type="submit" size="sm" disabled={busy}>{busy ? 'Gönderiliyor…' : isSighting ? 'İhbarı gönder' : 'Gönder'}</Button>
            </div>
          )}
        </form>
      ) : (
        <p className="text-xs text-muted">
          <Link href={`/giris/?next=${encodeURIComponent(postHref(post.id))}`} className="font-semibold text-brand">Giriş yapın</Link>, yorum yazın veya “Gördüm!” ihbarında bulunun.
        </p>
      )}

      {loadError && <p role="alert" className="my-2 text-[13px] text-danger">Yorumlar yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>}
      {comments === null ? (
        <Spinner />
      ) : (
        comments.map((c) => (
          <div key={c.id} className="mt-2.5 flex gap-2">
            <Link href={userHref(c.authorId)}><Avatar name={c.authorName} src={c.authorAvatar} size={40} /></Link>
            <div
              className={cn(
                'min-w-0 flex-1 rounded-[0_8px_8px_8px] px-3 py-2',
                c.type === 'gordum' ? 'bg-danger-soft shadow-[inset_3px_0_0_var(--color-danger)]' : 'bg-[#f2f2f2]',
              )}
            >
              <div className="flex justify-between gap-2">
                <div className="min-w-0">
                  <Link href={userHref(c.authorId)} className="text-sm font-semibold text-ink">{c.authorName}</Link>
                  {c.authorId === post.authorId && <span className="ml-1.5 rounded-[3px] bg-[#5e5e5e] px-[5px] text-[11px] text-white">İlan sahibi</span>}
                  {c.authorHeadline && <div className="truncate text-xs text-muted">{c.authorHeadline}</div>}
                </div>
                <span className="text-xs text-muted">{timeAgo(c.createdAt)}</span>
              </div>
              {c.type === 'gordum' && (
                <div className="mt-1.5 text-xs font-bold text-danger">👀 Görme ihbarı{c.location ? ` · 📍 ${c.location}` : ''}</div>
              )}
              <p className="mt-1.5 mb-0 [overflow-wrap:anywhere] whitespace-pre-wrap">{c.text}</p>
            </div>
          </div>
        ))
      )}
    </section>
  );
}
