'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ProfileCard, RightRail } from '@/components/Sidebars';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { PageLayout } from '@/components/ui/PageLayout';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { AppNotification } from '@/lib/types';
import { cn, postHref, timeAgo } from '@/lib/utils';

export default function NotificationsPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<AppNotification[] | null>(null);

  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setError('');
    api.getNotifications().then((r) => {
      setItems(r.items);
      if (r.unread) api.markNotificationsRead().catch(() => {});
    }).catch((e: Error) => setError(e.message));
  }, [user]);

  useEffect(() => {
    if (ready && !user) router.replace('/giris/?next=/bildirimler/');
  }, [ready, user, router]);

  return (
    <PageLayout left={<ProfileCard />} right={<RightRail />}>
      <Card className="overflow-hidden pb-1">
        <h2 className="m-0 px-4 pt-4 pb-2 text-base font-semibold">Bildirimler</h2>
        {items === null && !error && <Spinner />}
        {error && <p role="alert" className="px-4 py-8 text-center text-danger">Bildirimler yüklenemedi: {error}</p>}
        {items?.length === 0 && (
          <p className="px-4 py-8 text-center text-muted">Henüz bildiriminiz yok. İlanlarınıza yorum veya “Gördüm!” ihbarı geldiğinde burada göreceksiniz.</p>
        )}
        {items?.map((n) => (
          <Link
            key={n.id}
            href={postHref(n.postId)}
            className={cn(
              'flex items-start gap-3 border-t px-4 py-3 hover:bg-black/5 hover:no-underline',
              !n.read && (n.kind === 'sighting' ? 'bg-danger-soft' : 'bg-brand-soft'),
            )}
          >
            <Avatar name={n.actorName} src={n.actorAvatar} size={48} />
            <div className="min-w-0 flex-1">
              <p className="m-0">
                <b>{n.actorName}</b>{' '}
                {n.kind === 'sighting' ? <>ilanınız için <b className="text-danger">👀 görme ihbarında</b> bulundu:</> : 'ilanınıza yorum yaptı:'}{' '}
                <span className="text-muted">“{n.postTitle}”</span>
              </p>
              <p className="mt-1 mb-0 line-clamp-2 text-muted">{n.preview}</p>
            </div>
            <span className="text-xs text-muted">{timeAgo(n.createdAt)}</span>
          </Link>
        ))}
      </Card>
    </PageLayout>
  );
}