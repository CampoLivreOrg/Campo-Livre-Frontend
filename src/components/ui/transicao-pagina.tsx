'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { cn } from '@/utils/classes';

export function TransicaoPagina({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <div key={pathname} className={cn('cl-pagina-entrada', className)}>
      {children}
    </div>
  );
}
