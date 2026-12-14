'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { CommentType, Post, PostComment } from '@/lib/types';
import { cn, postHref, timeAgo, userHref } from '@/lib/utils';
import { Avatar } from './ui/Avatar';
import { Button, linkBtnClass } from './ui/Button';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { Spinner } from './ui/Spinner';
import { StatusNotice, useTimedNotice } from './ui/StatusNotice';

interface CommentsProps {
  post: Post;
  initial?: PostComment[];
  mode: CommentType;
  setMode: (m: CommentType) => void;
  onAdded?: (c: PostComment) => void;
  onDeleted?: (info: { id: string; type: PostComment['type']; commentCount: number; sightingCount: number }) => void;
}

const textField = 'w-full min-h-10 resize-y border px-3.5 py-[9px] outline-0 focus:ring-1 focus:ring-ink';

export default function Comments({ post, initial, mode, setMode, onAdded, onDeleted }: CommentsProps) {
  const { user, profile } = useAuth();
  const [comments, setComments] = useState<PostComment[] | null>(initial ?? null);
  const [text, setText] = useState('');
  const [where, setWhere] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editWhere, setEditWhere] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PostComment | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const feedback = useTimedNotice();

  const canEdit = (c: PostComment) => user?.id === c.authorId;
  const canDelete = (c: PostComment) => user && (user.id === c.authorId || user.id === post.authorId);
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

  const startEdit = (c: PostComment) => {
    setEditingId(c.id);
    setEditText(c.text);
    setEditWhere(c.location || '');
    setEditError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText('');
    setEditWhere('');
    setEditError('');
  };

  const saveEdit = async (c: PostComment) => {
    if (!editText.trim() || editBusy) return;
    setEditBusy(true);
    setEditError('');
    try {
      const { comment } = await api.updateComment(post.id, c.id, {
        text: editText,
        location: c.type === 'gordum' ? editWhere : undefined,
      });
      setComments((list) =>
        (list || []).map((x) =>
          x.id === c.id
            ? { ...comment, editedAt: comment.editedAt || new Date().toISOString() }
            : x,
        ),
      );
      cancelEdit();
      feedback.show('Yorumunuz kaydedildi.');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Bir hata oluştu');
    } finally {
      setEditBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      const res = await api.deleteComment(post.id, deleteTarget.id);
      setComments((list) => (list || []).filter((x) => x.id !== deleteTarget.id));
      if (editingId === deleteTarget.id) cancelEdit();
      onDeleted?.(res);
      setDeleteTarget(null);
      feedback.show('Yorumunuz başarıyla silindi.');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Bir hata oluştu');
    } finally {
      setDeleteBusy(false);
    }
  };

  const fieldRadius = isSighting ? 'rounded-lg border-danger' : 'rounded-[20px] border-black/40';

  return (
    <section className="px-4 pt-1 pb-3">
      <StatusNotice
        show={feedback.visible}
        onHide={feedback.hide}
        autoHideMs={feedback.autoHideMs}
        variant="toast"
        toastPlacement="bottom"
      >
        {feedback.message}
      </StatusNotice>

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
          <div key={c.id} className="mt-3 flex gap-2.5">
            <Link href={userHref(c.authorId)} className="shrink-0">
              <Avatar name={c.authorName} src={c.authorAvatar} size={40} />
            </Link>
            <div
              className={cn(
                'min-w-0 flex-1 rounded-xl px-3 py-2.5',
                c.type === 'gordum'
                  ? 'bg-danger-soft shadow-[inset_3px_0_0_var(--color-danger)]'
                  : 'bg-[#f2f2f2]',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={userHref(c.authorId)} className="text-sm font-semibold text-ink hover:underline">
                    {c.authorName}
                  </Link>
                  {c.authorId === post.authorId && (
                    <span className="ml-1.5 rounded-[3px] bg-[#5e5e5e] px-[5px] text-[11px] text-white">İlan sahibi</span>
                  )}
                  {c.authorHeadline && <div className="truncate text-xs text-muted">{c.authorHeadline}</div>}
                </div>
                <span
                  className="shrink-0 text-xs text-muted"
                  title={c.editedAt ? `İlk yorum: ${timeAgo(c.createdAt)}` : undefined}
                >
                  {timeAgo(c.editedAt || c.createdAt)}
                  {c.editedAt && <span className="text-muted/80"> · düzenlendi</span>}
                </span>
              </div>
              {editingId === c.id ? (
                <div className="mt-2">
                  {c.type === 'gordum' && post.type === 'kayip' && (
                    <input
                      className={cn(textField, 'mb-1.5 rounded-lg border-danger')}
                      value={editWhere}
                      onChange={(e) => setEditWhere(e.target.value)}
                      placeholder="Nerede gördünüz?"
                      maxLength={200}
                      aria-label="Görüldüğü yer"
                    />
                  )}
                  <textarea
                    className={cn(textField, c.type === 'gordum' ? 'rounded-lg border-danger' : 'rounded-lg border-black/40')}
                    rows={3}
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    maxLength={1000}
                    aria-label="Yorumu düzenle"
                  />
                  {editError && <p role="alert" className="mt-1 text-[13px] text-danger">{editError}</p>}
                  <div className="mt-2 flex flex-wrap justify-end gap-2">
                    <button type="button" className={linkBtnClass} onClick={cancelEdit} disabled={editBusy}>Vazgeç</button>
                    <Button type="button" size="sm" disabled={editBusy || !editText.trim()} onClick={() => saveEdit(c)}>
                      {editBusy ? 'Kaydediliyor…' : 'Kaydet'}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {c.type === 'gordum' && (
                    <div className="mt-1.5 text-xs font-bold text-danger">👀 Görme ihbarı{c.location ? ` · 📍 ${c.location}` : ''}</div>
                  )}
                  <p className="mt-2 mb-0 text-[15px] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">
                    {c.text}
                  </p>
                  {editingId !== c.id && (canEdit(c) || canDelete(c)) && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 text-xs">
                      {canEdit(c) && (
                        <>
                          <button type="button" className={cn(linkBtnClass, 'text-xs')} onClick={() => startEdit(c)}>
                            Düzenle
                          </button>
                          {canDelete(c) && <span className="text-black/25" aria-hidden>·</span>}
                        </>
                      )}
                      {canDelete(c) && (
                        <button
                          type="button"
                          className="text-xs font-semibold text-danger hover:underline"
                          onClick={() => setDeleteTarget(c)}
                        >
                          Sil
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ))
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Yorumu sil?"
        description={
          deleteError
            ? `${deleteError} Tekrar deneyebilir veya vazgeçebilirsiniz.`
            : 'Bu yorum kalıcı olarak kaldırılır; geri alınamaz.'
        }
        cancelLabel="Vazgeç"
        confirmLabel="Evet, sil"
        danger
        loading={deleteBusy}
        onCancel={() => !deleteBusy && (setDeleteTarget(null), setDeleteError(''))}
        onConfirm={confirmDelete}
      />
    </section>
  );
}
