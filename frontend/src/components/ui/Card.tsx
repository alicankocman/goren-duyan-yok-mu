import type { ElementType, HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type CardProps = HTMLAttributes<HTMLElement> & { as?: ElementType };

export function Card({ as: Tag = 'div', className, ...rest }: CardProps) {
  return <Tag className={cn('mb-2 bg-white shadow-card md:rounded-lg', className)} {...rest} />;
}
