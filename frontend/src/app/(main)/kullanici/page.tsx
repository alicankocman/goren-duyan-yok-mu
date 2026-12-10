'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import ProfilePage from '@/components/pages/ProfilePage';

function UserProfile() {
  const id = useSearchParams().get('id');
  return <ProfilePage userId={id ?? undefined} />;
}

export default function Page() {
  return (
    <Suspense>
      <UserProfile />
    </Suspense>
  );
}
