'use client';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/utils/classes';

const styles: Record<string, string> = {
  'Em andamento': 'bg-green-pale text-green-dark',
  'Ao vivo': 'bg-green-pale text-green-dark',
  Confirmado: 'bg-green-pale text-green-dark',
  Aprovado: 'bg-green-pale text-success',
  Encerrado: 'bg-muted text-muted-foreground',
  Cancelado: 'bg-[oklch(0.94_0.04_25)] text-danger',
  'Fase Final': 'bg-[oklch(0.95_0.08_95)] text-[oklch(0.45_0.11_70)]',
  'Inscrições abertas': 'bg-[oklch(0.93_0.05_255)] text-[oklch(0.48_0.19_264)]',
  Pendente: 'bg-[oklch(0.95_0.08_95)] text-warning',
  Reprovado: 'bg-[oklch(0.94_0.04_25)] text-danger',
};

const statusAtivos = new Set(['EM_ANDAMENTO', 'AO_VIVO']);

function formatarStatus(status: string) {
  if (!/^[A-Z_]+$/.test(status)) return status;

  const texto = status.replaceAll('_', ' ').toLocaleLowerCase('pt-BR');
  return texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1);
}

function ehStatusAtivo(status: string, label: string) {
  const normalizado = status
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  return (
    statusAtivos.has(normalizado) ||
    label === 'Em andamento' ||
    label === 'Ao vivo'
  );
}

export function IndicadorSituacao({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const label = formatarStatus(status);
  const ativo = ehStatusAtivo(status, label);

  return (
    <Badge
      variant="secondary"
      className={cn(
        'cl-cartao-badge inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-display text-xs font-semibold hover:bg-inherit',
        styles[label] ?? 'bg-muted text-muted-foreground',
        className,
      )}
    >
      {ativo ? (
        <span
          aria-hidden="true"
          className="cl-ponto-ativo inline-block h-1.5 w-1.5 rounded-full bg-[#2D8A56]"
        />
      ) : null}
      {label}
    </Badge>
  );
}
