import type { ReactNode } from 'react';
import { Card as UICard } from '@/components/ui/card';
import { cn } from '@/utils/classes';

export function Cartao({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <UICard
      className={cn(
        'cl-anim-entrada cl-hover-campo rounded-md border-border/80 bg-card p-4 shadow-none',
        className,
      )}
    >
      {children}
    </UICard>
  );
}
