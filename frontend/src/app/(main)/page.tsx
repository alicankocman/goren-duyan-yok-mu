import { Suspense } from 'react';
import FeedPage from '@/components/pages/FeedPage';

export default function Page() {
  return (
    <Suspense>
      <FeedPage />
    </Suspense>
  );
}
