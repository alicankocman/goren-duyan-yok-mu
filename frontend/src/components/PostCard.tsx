'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useShell } from '@/components/Shell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { categoryOf, DETAIL_LABELS } from '@/lib/config';
import type { CommentType, Post, PostComment } from '@/lib/types';
import { cn, formatDate, formatMoney, postHref, timeAgo, userHref } from '@/lib/utils';
import Comments from './Comments';
import { PostImages, type PostGalleryVariant } from './PostImages';
import { Avatar } from './ui/Avatar';
import { Badge } from './ui/Badge';
import { iconBtnClass, linkBtnClass } from './ui/Button';
import { PostSupportersList } from './PostSupportersList';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { Card } from './ui/Card';
import { Icon } from './ui/Icon';

interface PostCardProps {
  post: Post;
  /** İlan detay sayfası: yorumlar açık, açıklama tam, telefon görünür */
  full?: boolean;
  /** Profilde tek önizleme; akışta kolaj; detayda galeri (`full` ile de olur) */
  galleryVariant?: PostGalleryVariant;
  initialComments?: PostComment[];
  onChange?: (p: Post) => void;
  onDelete?: (id: string) => void;
  className?: string;
}

const chip = 'inline-flex items-center gap-1 rounded-full bg-[#eef3f8] px-2.5 py-0.5 text-xs font-semibold text-muted hover:bg-[#dce6f1] hover:no-underline';
const action = 'flex flex-1 items-center justify-center gap-1.5 rounded px-1 py-2.5 font-semibold text-muted hover:bg-black/5 hover:text-ink';
const dropdownLink = 'block w-full rounded p-2 text-left text-sm text-muted hover:bg-black/5 hover:text-ink';

export default function PostCard({
  post: initial,
  full = false,
  galleryVariant,
  initialComments,
  onChange,
  onDelete,
  className,
}: PostCardProps) {
  const { refreshStats } = useShell();
  const [post, setPost] = useState(initial);
  const [showComments, setShowComments] = useState(full);
  const [commentMode, setCommentMode] = useState<CommentType>('yorum');
  const [expanded, setExpanded] = useState(full);
  const [menu, setMenu] = useState(false);
  const [deleteAsk, setDeleteAsk] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showSupporters, setShowSupporters] = useState(false);
  const { user, supports, markSupport } = useAuth();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const supporting = useRef(false);
  const supported = supports.has(post.id);
  const isOwner = user?.id === post.authorId;
  const cat = categoryOf(post.category);

  const update = (p: Post) => {
    setPost(p);
    onChange?.(p);
  };

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);

  const login = () => router.push(`/giris/?next=${encodeURIComponent(postHref(post.id))}`);

  const support = async () => {
    if (!user) return login();
    if (supporting.current) return;
    supporting.current = true;
    markSupport(post.id, !supported);
    update({ ...post, supportCount: post.supportCount + (supported ? -1 : 1) });
    try {
      const r = await api.toggleSupport(post.id);
      markSupport(post.id, r.supported);
      update({ ...post, supportCount: r.supportCount });
    } catch {
      markSupport(post.id, supported);
      update(post);
    } finally {
      supporting.current = false;
    }
  };

  const share = async () => {
    const url = `${location.origin}${postHref(post.id)}`;
    const text = `${post.type === 'kayip' ? 'KAYIP' : 'BULUNDU'}: ${post.title} — ${post.city}. Gören duyan yok mu?`;
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, text, url });
      } catch {
        /* iptal */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt('Bağlantıyı kopyalayın:', url);
    }
  };

  const openComments = (mode: CommentType) => {
    if (!user && mode === 'gordum') return login();
    setCommentMode(mode);
    setShowComments(true);
  };

  const setStatus = async (status: Post['status']) => {
    setMenu(false);
    try {
      const r = await api.updatePost(post.id, { status });
      update(r.post);
      refreshStats();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'İlan güncellenemedi');
    }
  };
  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.deletePost(post.id);
      setDeleteAsk(false);
      onDelete?.(post.id);
      refreshStats();
      if (full) router.push('/');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'İlan silinemedi');
    } finally {
      setDeleting(false);
    }
  };

  const long = post.description.length > 260;
  const details = Object.entries(post.details || {}).filter(([, v]) => v);
  const resolved = post.status === 'cozuldu';
  const showPhone = full && !!post.contactPhone && !!user;

  return (
    <Card as="article" className={cn('overflow-visible', className)}>
      <header className="relative flex gap-2 px-4 pt-3">
        <Link href={userHref(post.authorId)}><Avatar name={post.authorName} src={post.authorAvatar} size={48} /></Link>
        <div className="min-w-0 flex-1 leading-[1.33]">
          <Link href={userHref(post.authorId)} className="text-sm font-semibold text-ink">{post.authorName}</Link>
          {post.authorHeadline && <div className="truncate text-xs text-muted">{post.authorHeadline}</div>}
          <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs text-muted">
            <span>{timeAgo(post.createdAt)}</span>
            <span aria-hidden className="text-muted/70">·</span>
            <span className="inline-flex items-center gap-0.5">
              <Icon name="pin" size={12} className="text-muted" />
              <span>
                {post.district ? `${post.district}, ` : ''}
                {post.city}
              </span>
            </span>
          </div>
        </div>
        {isOwner && (
          <div className="relative" ref={menuRef}>
            <button type="button" className={iconBtnClass} onClick={() => setMenu((m) => !m)} aria-label="İlan seçenekleri" aria-expanded={menu}><Icon name="more" /></button>
            {menu && (
              <div className="absolute top-[calc(100%+4px)] right-0 z-[60] w-60 rounded-[8px_0_8px_8px] bg-white p-1.5 text-left shadow-pop">
                {post.status === 'aktif' ? (
                  <button type="button" className={dropdownLink} onClick={() => setStatus('cozuldu')}>
                    ✅ {post.type === 'kayip' ? 'Buldum, ilanı kapat' : 'Sahibine teslim ettim'}
                  </button>
                ) : (
                  <button type="button" className={dropdownLink} onClick={() => setStatus('aktif')}>↩️ İlanı tekrar aç</button>
                )}
                <button
                  type="button"
                  className={cn(dropdownLink, 'hover:text-danger')}
                  onClick={() => {
                    setMenu(false);
                    setDeleteAsk(true);
                  }}
                >
                  🗑️ İlanı sil
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <div className="px-4 py-2">
        <div className="mt-1 mb-2 flex flex-wrap gap-1.5">
          <Badge post={post} />
          <Link href={`/?category=${post.category}`} className={chip}>{cat.icon} {cat.label}</Link>
          {post.reward != null && post.reward > 0 && post.status === 'aktif' && (
            <span className={cn(chip, 'bg-warn-soft text-warn hover:bg-warn-soft')}><Icon name="gift" size={14} /> {formatMoney(post.reward)} ödül</span>
          )}
        </div>
        <h2 className="mb-1 text-base leading-[1.35] font-semibold">
          {resolved && '🎉 '}
          {full ? post.title : <Link href={postHref(post.id)}>{post.title}</Link>}
        </h2>
        <div className="mb-2 [overflow-wrap:anywhere] whitespace-pre-wrap">
          {expanded || !long ? post.description : `${post.description.slice(0, 260)}… `}
          {long && !expanded && (
            <button type="button" className={linkBtnClass} onClick={() => setExpanded(true)}>
              …devamını gör
            </button>
          )}
        </div>
        {(details.length > 0 || post.location || post.eventDate || showPhone) && (
          <dl className="mt-2 mb-1 grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-md border bg-slate-50 px-3 py-2.5 md:grid-cols-2">
            {post.location && <Fact label={<><Icon name="pin" size={14} /> {post.type === 'kayip' ? 'Son görüldüğü yer' : 'Bulunduğu yer'}</>}>{post.location}</Fact>}
            {post.eventDate && <Fact label={<><Icon name="calendar" size={14} /> Tarih</>}>{formatDate(post.eventDate)}</Fact>}
            {details.map(([k, v]) => <Fact key={k} label={DETAIL_LABELS[k] || k}>{v}</Fact>)}
            {showPhone && (
              <Fact label="📞 İletişim"><a className="text-brand" href={`tel:${post.contactPhone}`}>{post.contactPhone}</a></Fact>
            )}
          </dl>
        )}
      </div>

      <PostImages
        postId={post.id}
        title={post.title}
        images={post.images ?? []}
        variant={galleryVariant ?? (full ? 'detail' : 'feed')}
        full={full}
      />

      <div className="flex flex-wrap items-center gap-2 px-4 py-2 text-xs text-muted">
        {post.supportCount > 0 && (
          <button
            type="button"
            className="text-left hover:text-brand hover:underline"
            onClick={() => setShowSupporters(true)}
          >
            💙 {post.supportCount.toLocaleString('tr-TR')} kişi destek oldu
          </button>
        )}
        <span className="flex-1" />
        {post.sightingCount > 0 && <span className="font-semibold text-danger">👀 {post.sightingCount} görme ihbarı</span>}
        {post.commentCount > 0 && <button type="button" className="hover:text-brand hover:underline" onClick={() => setShowComments(true)}>{post.commentCount} yorum</button>}
      </div>

      <div className="mx-3 flex border-t py-1">
        <button type="button" className={cn(action, supported && 'text-brand')} onClick={support} aria-label="Destek ol" aria-pressed={supported}>
          <Icon name={supported ? 'heart' : 'heartOutline'} size={20} /><span className="hidden md:inline">Destek ol</span>
        </button>
        <button type="button" className={action} onClick={() => openComments('yorum')} aria-label="Yorum yap">
          <Icon name="comment" size={20} /><span className="hidden md:inline">Yorum yap</span>
        </button>
        {post.status === 'aktif' && !isOwner && (
          <button type="button" className={cn(action, 'text-danger hover:bg-danger-soft hover:text-danger')} onClick={() => openComments('gordum')} aria-label={post.type === 'kayip' ? 'Gördüm!' : 'Benim!'}>
            <Icon name="eye" size={20} /><span className="hidden md:inline">{post.type === 'kayip' ? 'Gördüm!' : 'Benim!'}</span>
          </button>
        )}
        <button type="button" className={action} onClick={share} aria-label="Paylaş">
          <Icon name="share" size={20} /><span className="hidden md:inline">{copied ? 'Kopyalandı' : 'Paylaş'}</span>
        </button>
      </div>

      {showComments && (
        <Comments
          post={post}
          initial={initialComments}
          mode={commentMode}
          setMode={setCommentMode}
          onAdded={(c) => update({ ...post, commentCount: post.commentCount + 1, sightingCount: (post.sightingCount || 0) + (c.type === 'gordum' ? 1 : 0) })}
          onDeleted={(info) => update({ ...post, commentCount: info.commentCount, sightingCount: info.sightingCount })}
        />
      )}

      <PostSupportersList
        open={showSupporters}
        postId={post.id}
        supportCount={post.supportCount}
        onClose={() => setShowSupporters(false)}
      />

      <ConfirmDialog
        open={deleteAsk}
        title="İlanı sil?"
        description="Bu ilan kalıcı olarak kaldırılır. Yorumlar ve destekler de silinir; geri alınamaz."
        cancelLabel="Vazgeç"
        confirmLabel="Evet, sil"
        danger
        loading={deleting}
        onCancel={() => !deleting && setDeleteAsk(false)}
        onConfirm={confirmDelete}
      />
    </Card>
  );
}

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="m-0 text-[13px] font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
