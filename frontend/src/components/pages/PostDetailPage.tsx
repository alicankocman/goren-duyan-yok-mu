'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import PostCard from '@/components/PostCard';
import { ProfileCard, RightRail } from '@/components/Sidebars';
import { buttonClass } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageLayout } from '@/components/ui/PageLayout';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';
import type { Post, PostComment } from '@/lib/types';

const SITE = 'Gören Duyan Yok Mu?';

export default function PostDetailPage() {
  const id = useSearchParams().get('id');
  const [data, setData] = useState<{ post: Post; comments: PostComment[] } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    setError('');
    if (!id) {
      setError('İlan bulunamadı');
      return;
    }
    let cancelled = false;
    api
      .getPost(id)
      .then((r) => {
        if (!cancelled) setData(r);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (data) document.title = `${data.post.title} · ${SITE}`;
    return () => {
      document.title = SITE;
    };
  }, [data]);

  return (
    <PageLayout left={<ProfileCard />} right={<RightRail />}>
      <Link href="/" className="mb-2 ml-3 inline-block text-xs font-semibold text-muted md:ml-0">← Akışa dön</Link>
      {error && (
        <Card className="px-4 py-8 text-center">
          <h3 className="mt-2 mb-1 font-semibold">{error}</h3>
          <Link href="/" className={buttonClass({ className: 'mt-3' })}>Ana sayfaya dön</Link>
        </Card>
      )}
      {!data && !error && <Spinner />}
      {data && <PostCard key={data.post.id} post={data.post} initialComments={data.comments} full />}
    </PageLayout>
  );
}