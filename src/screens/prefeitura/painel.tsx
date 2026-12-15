'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Secao } from '@/components/layout/secao';
import { Button } from '@/components/ui/button';
import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { usePrefeiturasApi } from '@/contexts/prefeituras-api';
import { useSessao } from '@/hooks/use-sessao';
import type {
  CampeonatoAdministrado,
  EstadoCampeonato,
} from '@/types/api/campeonatos';
import type { PaginaPrefeiturasDaConta } from '@/types/api/prefeituras';

const ROTULOS_STATUS_CAMPEONATO: Record<EstadoCampeonato, string> = {
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};

const ROTULOS_STATUS_PREFEITURA: Record<string, string> = {
  EM_CONFIGURACAO: 'Em configuração',
  ATIVA: 'Ativa',
  INATIVA: 'Inativa',
  BLOQUEADA: 'Bloqueada',
};

export function TelaPainelPrefeitura() {
  const api = usePrefeiturasApi();
  const campeonatosApi = useCampeonatosApi();
  const { session, executarAutenticado } = useSessao();
  const identidade = session?.account.id ?? null;
  const [estado, setEstado] = useState<{
    identidade: string | null;
    pagina: PaginaPrefeiturasDaConta | null;
    falhou: boolean;
  }>({ identidade: null, pagina: null, falhou: false });
  const [estadoCampeonatos, setEstadoCampeonatos] = useState<{
    identidade: string | null;
    itens: CampeonatoAdministrado[];
  }>({ identidade: null, itens: [] });

  useEffect(() => {
    if (!session) return;
    let ativo = true;
    void executarAutenticado((accessToken) =>
      api.listarMinhasPrefeituras(accessToken, 1, 100),
    ).then(
      (resultado) => {
        if (ativo) {
          setEstado({ identidade, pagina: resultado, falhou: false });
        }
      },
      () => {
        if (ativo) {
          setEstado({ identidade, pagina: null, falhou: true });
        }
      },
    );

    if (typeof campeonatosApi?.listarCampeonatosAdministrados === 'function') {
      void executarAutenticado((accessToken) =>
        campeonatosApi.listarCampeonatosAdministrados(accessToken, 1, 100),
      ).then(
        (paginaCampeonatos) => {
          if (!ativo) return;
          setEstadoCampeonatos({
            identidade,
            itens: paginaCampeonatos.itens.filter(
              (item) => item.contexto === 'PREFEITURA',
            ),
          });
        },
        () => {
          if (ativo) setEstadoCampeonatos({ identidade, itens: [] });
        },
      );
    }

    return () => {
      ativo = false;
    };
  }, [api, campeonatosApi, executarAutenticado, identidade, session]);

  const pagina = estado.identidade === identidade ? estado.pagina : null;
  const falhou = estado.identidade === identidade && estado.falhou;
  const carregandoCampeonatos =
    Boolean(identidade) &&
    typeof campeonatosApi?.listarCampeonatosAdministrados === 'function' &&
    estadoCampeonatos.identidade !== identidade;
  const campeonatosPrefeitura =
    estadoCampeonatos.identidade === identidade ? estadoCampeonatos.itens : [];

  return (
    <>
      <CabecalhoPagina
        title="Gestão municipal"
        subtitle="Vínculos institucionais confirmados pela API do CampoLivre"
      />

      {!pagina && !falhou ? (
        <p role="status">Carregando seus vínculos institucionais...</p>
      ) : null}

      {falhou ? (
        <EstadoRecurso
          kind="error"
          title="Não foi possível carregar seus vínculos"
          description="Tente novamente em alguns instantes."
        />
      ) : null}

      {pagina?.itens.length === 0 ? (
        <EstadoRecurso
          kind="empty"
          title="Nenhuma Prefeitura vinculada"
          description="Sua conta está ativa, mas não possui vínculo institucional municipal."
        />
      ) : null}

      {pagina && pagina.itens.length > 0 ? (
        <div className="space-y-8">
          <Secao title="Prefeituras vinculadas">
            <div className="divide-y divide-border border-y border-border">
              {pagina.itens.map((vinculo) => (
                <article key={vinculo.membroId} className="py-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-foreground">
                        {vinculo.prefeitura.nomeOficial}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {vinculo.prefeitura.municipio.nome}/
                        {vinculo.prefeitura.municipio.uf}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-navy-mid">
                      {vinculo.papel === 'RESPONSAVEL'
                        ? 'Responsável institucional'
                        : 'Membro institucional'}
                    </span>
                  </div>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">Situação</dt>
                      <dd className="font-medium">
                        {ROTULOS_STATUS_PREFEITURA[vinculo.prefeitura.status] ??
                          vinculo.prefeitura.status}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Contato público</dt>
                      <dd className="font-medium">
                        {vinculo.prefeitura.emailContatoPublico}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          </Secao>

          <Secao title="Campeonatos da Prefeitura">
            <div className="mb-4 flex flex-wrap gap-2">
              <Button asChild variant="campo" tone="navy">
                <Link href="/organizador/novo">Criar campeonato municipal</Link>
              </Button>
              <Button asChild variant="campoOutline" tone="navy">
                <Link href="/organizador/campeonatos">
                  Abrir gestão de campeonatos
                </Link>
              </Button>
            </div>
            {carregandoCampeonatos ? (
              <p role="status" className="text-sm text-muted-foreground">
                Carregando campeonatos municipais...
              </p>
            ) : campeonatosPrefeitura.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-5 text-sm text-muted-foreground">
                Nenhum campeonato vinculado à Prefeitura encontrado no momento.
                Use os atalhos acima para criar ou gerenciar competições
                municipais.
              </p>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {campeonatosPrefeitura.map((campeonato) => (
                  <article
                    key={campeonato.campeonatoId}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-xl font-semibold text-foreground">
                        {campeonato.nome}
                      </h3>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {campeonato.prefeitura?.nome ?? 'Contexto municipal'} ·{' '}
                        <span className="font-semibold text-navy-mid">
                          {ROTULOS_STATUS_CAMPEONATO[campeonato.status] ??
                            campeonato.status}
                        </span>
                      </p>
                    </div>
                    <Button asChild variant="campoOutline" tone="navy">
                      <Link
                        href={`/organizador/campeonato/${campeonato.campeonatoId}`}
                      >
                        Gerenciar campeonato
                      </Link>
                    </Button>
                  </article>
                ))}
              </div>
            )}
          </Secao>
        </div>
      ) : null}
    </>
  );
}
