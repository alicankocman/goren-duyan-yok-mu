import { Suspense } from 'react';
import PostDetailPage from '@/components/pages/PostDetailPage';

export default function Page() {
  return (
    <Suspense>
      <PostDetailPage />
    </Suspense>
  );
}
