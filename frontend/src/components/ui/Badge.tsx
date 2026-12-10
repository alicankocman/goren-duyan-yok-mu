import type { Post } from '@/lib/types';
import { Icon } from './Icon';

const base = 'inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-xs font-bold uppercase tracking-[0.3px]';

export function Badge({ post }: { post: Pick<Post, 'status' | 'type'> }) {
  if (post.status === 'cozuldu') {
    return (
      <span className={`${base} bg-success-soft text-success`}>
        <Icon name="check" size={14} /> {post.type === 'kayip' ? 'Bulundu' : 'Sahibine ulaştı'}
      </span>
    );
  }
  return post.type === 'kayip' ? (
    <span className={`${base} bg-danger text-white`}>Kayıp</span>
  ) : (
    <span className={`${base} bg-success text-white`}>Bulundu · Sahibi aranıyor</span>
  );
}
