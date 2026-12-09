'use client';

import { MapPin, Shield, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { AvisoDadosDemonstrativos } from '@/components/layout/aviso-dados-demonstrativos';
import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Button } from '@/components/ui/button';
import { useModoAplicacao } from '@/contexts/modo-aplicacao';
import { useSessao } from '@/hooks/use-sessao';
import { usePerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { campeonatosPublicosMock } from '@/mocks/publico/dados-publicos';
import type { EstadoCampeonato, Pagina } from '@/types/api/campeonatos';
import type { ItemHistoricoCampeonatoJogador } from '@/types/api/perfis-leaderboards';

const estadoPrototipoLabel = {
  EM_CONFIGURACAO: 'Em configuração',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
} as const;

const estadoIntegradoLabel: Record<EstadoCampeonato, string> = {
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};

function ListaCampeonatosIntegrada({ nomeUsuario }: { nomeUsuario: string }) {
  const perfisApi = usePerfisLeaderboardsApi();
  const [pagina, setPagina] = useState(1);
  const [tentativa, setTentativa] = useState(0);
  const chaveAtual = `${nomeUsuario}:${pagina}:${tentativa}`;

  const [estado, setEstado] = useState<{
    chave: string | null;
    resultado: Pagina<ItemHistoricoCampeonatoJogador> | null;
    falhou: boolean;
  }>({ chave: null, resultado: null, falhou: false });

  useEffect(() => {
    let ativo = true;
    void perfisApi.listarHistoricoCampeonatos(nomeUsuario, pagina, 20).then(
      (resultado) => {
        if (!ativo) return;
        setEstado({ chave: chaveAtual, resultado, falhou: false });
      },
      () => {
        if (!ativo) return;
        setEstado({ chave: chaveAtual, resultado: null, falhou: true });
      },
    );

    return () => {
      ativo = false;
    };
  }, [chaveAtual, nomeUsuario, pagina, perfisApi]);

  if (estado.chave !== chaveAtual) {
    return (
      <div
        role="status"
        className="rounded-md border border-border/70 bg-card px-6 py-10 text-center text-sm text-muted-foreground"
      >
        Carregando campeonatos...
      </div>
    );
  }

  if (estado.falhou || !estado.resultado) {
    return (
      <div className="space-y-4">
        <EstadoRecurso
          kind="error"
          title="Não foi possível carregar seus campeonatos"
          description="Ocorreu uma falha ao consultar o histórico de competições vinculadas ao seu perfil."
        />
        <div className="flex justify-center">
          <Button
            type="button"
            variant="campoOutline"
            onClick={() => setTentativa((valor) => valor + 1)}
          >
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  if (estado.resultado.itens.length === 0) {
    return (
      <EstadoRecurso
        kind="empty"
        title="Nenhum campeonato vinculado ainda"
        description="Quando seu time participar de campeonatos no CampoLivre, suas participações aparecerão aqui."
      />
    );
  }

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        {estado.resultado.itens.map((item) => (
          <article
            key={`${item.campeonato.id}-${item.time.id}-${item.inscritoEm}`}
            className="border-t-4 border-green-mid border-x border-b border-x-border/70 border-b-border/70 bg-card p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <Trophy className="h-6 w-6 text-green-mid" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wide text-green-dark uppercase">
                {estadoIntegradoLabel[item.campeonato.status]}
              </span>
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold uppercase">
              {item.campeonato.nome}
            </h2>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Shield className="h-4 w-4 text-green-mid" aria-hidden="true" />
              {item.time.nome} ({item.time.sigla})
            </p>
            <p className="mt-3 border-t border-border/70 pt-3 text-xs text-muted-foreground">
              {item.estatisticas.partidas} partidas · {item.estatisticas.gols}{' '}
              gols · {item.estatisticas.amarelos} CA ·{' '}
              {item.estatisticas.vermelhos} CV
            </p>
            <Button className="mt-5" variant="campoOutline" asChild>
              <Link href={`/campeonatos/${item.campeonato.id}`}>
                Consultar campeonato
              </Link>
            </Button>
          </article>
        ))}
      </div>

      {estado.resultado.totalPaginas > 1 ? (
        <nav
          aria-label="Paginação de campeonatos"
          className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4 text-sm"
        >
          <span className="text-muted-foreground">
            Página <strong className="text-foreground">{pagina}</strong> de{' '}
            <strong className="text-foreground">
              {estado.resultado.totalPaginas}
            </strong>
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="campoOutline"
              size="sm"
              disabled={pagina <= 1}
              onClick={() => setPagina((atual) => Math.max(1, atual - 1))}
            >
              Anterior
            </Button>
            <Button
              type="button"
              variant="campoOutline"
              size="sm"
              disabled={pagina >= estado.resultado.totalPaginas}
              onClick={() =>
                setPagina((atual) =>
                  Math.min(estado.resultado!.totalPaginas, atual + 1),
                )
              }
            >
              Próxima
            </Button>
          </div>
        </nav>
      ) : null}
    </>
  );
}

export function TelaCampeonatosAtleta() {
  const { session } = useSessao();
  const modo = useModoAplicacao();
  const usarDadosDemonstrativos = Boolean(
    session?.prototipo || modo === 'hibrido',
  );
  const campeonatos = campeonatosPublicosMock.filter(
    (campeonato) => campeonato.publicado && campeonato.timeIds.includes(1),
  );

  return (
    <>
      <CabecalhoPagina
        title="Meus campeonatos"
        subtitle={
          usarDadosDemonstrativos
            ? 'Competições vinculadas ao Vila Nova FC'
            : 'Competições vinculadas ao seu perfil esportivo'
        }
      />

      {usarDadosDemonstrativos ? (
        <>
          <AvisoDadosDemonstrativos className="mb-6" />
          <div className="grid gap-4 lg:grid-cols-2">
            {campeonatos.map((campeonato) => (
              <article
                key={campeonato.id}
                className="border-t-4 border-green-mid bg-card p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <Trophy
                    className="h-6 w-6 text-green-mid"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold tracking-wide text-green-dark uppercase">
                    {estadoPrototipoLabel[campeonato.estado]}
                  </span>
                </div>
                <h2 className="mt-5 font-display text-2xl font-bold uppercase">
                  {campeonato.nome}
                </h2>
                <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  {campeonato.municipio}/{campeonato.uf} · {campeonato.rodada}
                </p>
                <Button className="mt-5" variant="campoOutline" asChild>
                  <Link href={`/campeonatos/${campeonato.id}`}>
                    Consultar campeonato
                  </Link>
                </Button>
              </article>
            ))}
          </div>
        </>
      ) : !session ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando campeonatos...
        </p>
      ) : (
        <ListaCampeonatosIntegrada
          nomeUsuario={session.minhaConta.nomeUsuario}
        />
      )}
    </>
  );
}
