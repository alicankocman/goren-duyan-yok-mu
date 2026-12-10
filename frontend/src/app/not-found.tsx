import Link from 'next/link';
import { buttonClass } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="mx-auto mt-16 max-w-[600px] px-4 text-center">
      <div className="text-[40px]">🔍</div>
      <h1 className="mt-2 mb-1 text-2xl font-semibold">Sayfa bulunamadı</h1>
      <p className="mb-4 text-muted">Aradığınız sayfa taşınmış ya da hiç var olmamış olabilir.</p>
      <Link href="/" className={buttonClass()}>Ana sayfaya dön</Link>
    </div>
  );
}
