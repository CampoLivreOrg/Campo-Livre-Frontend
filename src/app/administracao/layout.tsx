import type { ReactNode } from 'react';
import Link from 'next/link';

import { BotaoSairSessao } from '@/components/autenticacao/botao-sair';
import { ControleAcessoAdministracao } from '@/components/layout/controle-acesso-administracao';
import { TransicaoPagina } from '@/components/ui/transicao-pagina';

export default function AdministracaoLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ControleAcessoAdministracao>
      <div className="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <nav
            aria-label="Administração Global"
            className="flex flex-wrap items-center gap-4 text-sm font-semibold"
          >
            <Link
              href="/administracao/administradores"
              className="hover:text-green-dark hover:underline"
            >
              Administradores
            </Link>
            <Link
              href="/administracao/contas"
              className="hover:text-green-dark hover:underline"
            >
              Contas
            </Link>
            <Link
              href="/administracao/prefeituras"
              className="hover:text-green-dark hover:underline"
            >
              Prefeituras
            </Link>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/minha-area"
              className="inline-flex min-h-11 items-center rounded-md border border-border px-3 text-sm font-semibold text-green-dark transition-colors hover:border-green-dark"
            >
              Voltar para Minha área
            </Link>
            <BotaoSairSessao label="Sair" />
          </div>
        </header>
        <TransicaoPagina>{children}</TransicaoPagina>
      </div>
    </ControleAcessoAdministracao>
  );
}
