'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { CHAVE_REDIRECIONAMENTO_DESATIVACAO } from '@/components/autenticacao/guarda-sessao';
import { Button } from '@/components/ui/button';

function formatarDataBr(valor?: string | null): string | null {
  if (!valor) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor.trim());
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return null;
  return data.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

export default function Page() {
  const [eliminacaoPrevistaEm, setEliminacaoPrevistaEm] = useState<
    string | null
  >(null);
  const [prazoDias, setPrazoDias] = useState('90');

  useEffect(() => {
    window.sessionStorage.removeItem(CHAVE_REDIRECIONAMENTO_DESATIVACAO);
    const params = new URLSearchParams(window.location.search);
    const dataQuery = params.get('eliminacaoPrevistaEm');
    const prazoQuery = params.get('prazoDias');

    if (dataQuery || prazoQuery) {
      window.sessionStorage.removeItem('campolivre:conta-desativada');
      queueMicrotask(() => {
        setEliminacaoPrevistaEm(dataQuery);
        if (prazoQuery) setPrazoDias(prazoQuery);
      });
      return;
    }

    const salvo = window.sessionStorage.getItem('campolivre:conta-desativada');
    if (salvo) {
      window.sessionStorage.removeItem('campolivre:conta-desativada');
      try {
        const parsed = JSON.parse(salvo) as {
          eliminacaoPrevistaEm?: string;
          prazoDias?: number | string;
        };
        queueMicrotask(() => {
          if (parsed.eliminacaoPrevistaEm) {
            setEliminacaoPrevistaEm(parsed.eliminacaoPrevistaEm);
          }
          if (parsed.prazoDias) {
            setPrazoDias(String(parsed.prazoDias));
          }
        });
      } catch {
        // Fallback seguro para 90 dias.
      }
    }
  }, []);

  const dataFormatada = formatarDataBr(eliminacaoPrevistaEm);

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 py-12 sm:px-6">
      <section className="border-t-4 border-green-dark bg-card p-6 sm:p-8">
        <p className="text-xs font-semibold tracking-[0.16em] text-green-dark uppercase">
          Conta desativada
        </p>
        <h1 className="mt-3 font-display text-4xl font-bold uppercase">
          Suas sessões foram encerradas
        </h1>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          A eliminação ou anonimização está prevista para{' '}
          <strong>
            {dataFormatada ? dataFormatada : `após ${prazoDias} dias`}
          </strong>
          . Durante o prazo, você pode solicitar reativação se a eliminação
          ainda não tiver começado.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="campo">
            <Link href="/solicitar-reativacao">Solicitar reativação</Link>
          </Button>
          <Button asChild variant="campoOutline">
            <Link href="/">Voltar ao início</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
