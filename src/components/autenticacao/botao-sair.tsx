'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useSessao } from '@/hooks/use-sessao';
import { cn } from '@/utils/classes';

export function BotaoSair({
  onConfirm,
  label = 'Sair',
  ariaLabel = 'Sair da conta',
  className,
}: {
  onConfirm: () => void | Promise<void>;
  label?: string;
  ariaLabel?: string;
  className?: string | undefined;
}) {
  const [aberto, setAberto] = useState(false);
  const [saindo, setSaindo] = useState(false);

  async function confirmar() {
    if (saindo) return;
    setSaindo(true);
    try {
      await onConfirm();
      setAberto(false);
    } finally {
      setSaindo(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label={ariaLabel}
        className={cn(
          'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm font-semibold text-foreground transition-colors duration-150 hover:border-danger hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          className,
        )}
      >
        <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sair da conta?</DialogTitle>
            <DialogDescription>
              Sua sessão atual será encerrada. Você precisará entrar novamente
              para acessar suas áreas privadas.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="campoOutline"
              disabled={saindo}
              onClick={() => setAberto(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="campo"
              tone="danger"
              disabled={saindo}
              onClick={() => void confirmar()}
            >
              {saindo ? 'Saindo…' : 'Confirmar saída'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function BotaoSairSessao({
  label = 'Sair',
  className,
}: {
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const { signOut } = useSessao();

  return (
    <BotaoSair
      label={label}
      className={className}
      onConfirm={async () => {
        await signOut();
        router.replace('/login');
      }}
    />
  );
}
