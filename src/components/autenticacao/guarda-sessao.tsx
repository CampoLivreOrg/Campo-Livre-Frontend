'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import { useSessao } from '@/hooks/use-sessao';

export const CHAVE_REDIRECIONAMENTO_DESATIVACAO =
  'campolivre:redirecionando-desativacao';

export function GuardaSessao({
  children,
  autorizado = true,
  destinoSemPermissao = '/minha-area',
  mensagem = 'Validando sua sessão...',
}: {
  children: ReactNode;
  autorizado?: boolean;
  destinoSemPermissao?: string;
  mensagem?: string;
}) {
  const router = useRouter();
  const { status, session, erroSessao } = useSessao();

  useEffect(() => {
    if (
      status === 'carregando' ||
      status === 'autenticando' ||
      status === 'indisponivel'
    )
      return;
    if (!session) {
      if (typeof window !== 'undefined') {
        const redirecionandoDesativacao =
          window.sessionStorage.getItem(CHAVE_REDIRECIONAMENTO_DESATIVACAO) ===
          '1';
        if (
          redirecionandoDesativacao &&
          window.location.pathname === '/minha-conta/desativar'
        ) {
          return;
        }
        const destino = `${window.location.pathname}${window.location.search}`;
        if (
          destino &&
          destino !== '/' &&
          destino !== '/login' &&
          !destino.startsWith('/login?')
        ) {
          router.replace(`/login?returnTo=${encodeURIComponent(destino)}`);
          return;
        }
      }
      router.replace('/login');
      return;
    }
    if (!autorizado) router.replace(destinoSemPermissao);
  }, [autorizado, destinoSemPermissao, router, session, status]);

  if (
    status === 'carregando' ||
    status === 'autenticando' ||
    !session ||
    !autorizado
  ) {
    return (
      <p role="status">
        {status === 'indisponivel' && erroSessao ? erroSessao : mensagem}
      </p>
    );
  }

  return children;
}
