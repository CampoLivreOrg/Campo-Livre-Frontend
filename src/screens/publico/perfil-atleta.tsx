'use client';

import { Award, MapPin, Shield, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AvisoDadosDemonstrativos } from '@/components/layout/aviso-dados-demonstrativos';
import { DestaquePagina } from '@/components/layout/destaque-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Button } from '@/components/ui/button';
import { usePerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { atletasPublicosMock } from '@/mocks/publico/dados-publicos';
import { ErroApi } from '@/services/api/problem-details';
import type { PosicaoPrincipal } from '@/types/api/autenticacao';
import type { EstadoCampeonato, Pagina } from '@/types/api/campeonatos';
import type {
  ItemHistoricoCampeonatoJogador,
  ItemHistoricoTimeJogador,
  PerfilEsportivoJogador,
  RecorteLeaderboard,
} from '@/types/api/perfis-leaderboards';
import { normalizarUrlMidia } from '@/utils/url-midia';

const posicaoLabel: Record<PosicaoPrincipal, string> = {
  GOLEIRO: 'Goleiro',
  ZAGUEIRO: 'Zagueiro',
  LATERAL: 'Lateral',
  MEIO_CAMPO: 'Meio-campo',
  ATACANTE: 'Atacante',
};

const recorteLabel: Record<RecorteLeaderboard, string> = {
  GLOBAL: 'Global',
  MUNICIPIO: 'Municipal',
  CAMPEONATO: 'Campeonato',
};

const statusCampeonatoLabel: Record<EstadoCampeonato, string> = {
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};

function formatarAno(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    month: '2-digit',
    year: 'numeric',
  }).format(data);
}

function TelaPerfilAtletaPrototipo({ id }: { id: string }) {
  const atleta = atletasPublicosMock.find((item) => item.id === Number(id));

  if (!atleta) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EstadoRecurso
          kind="empty"
          title="Perfil esportivo ainda indisponível"
          description="Este atleta não existe no catálogo público da demonstração."
        />
        <div className="mt-4 flex justify-center">
          <Button variant="campoOutline" asChild>
            <Link href="/atletas">Voltar para atletas</Link>
          </Button>
        </div>
      </div>
    );
  }

  const vinculoAtual = atleta.historicoTimes.find((vinculo) => !vinculo.fim);

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <DestaquePagina
        eyebrow={`${atleta.posicao} · Perfil esportivo`}
        title={atleta.nome}
        description={
          atleta.bio ??
          `Atleta de ${atleta.municipio}/${atleta.uf} com histórico esportivo publicado no CampoLivre.`
        }
      />

      <AvisoDadosDemonstrativos className="mb-6" />

      <div className="grid gap-6 lg:grid-cols-[0.75fr_1.25fr]">
        <aside className="space-y-5">
          <section className="border-t-4 border-accent bg-green-dark p-5 text-white">
            <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">
              Números publicados
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-white/70">Partidas</dt>
                <dd className="font-display text-4xl font-bold">
                  {atleta.partidasPublicadas}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-white/70">Gols</dt>
                <dd className="font-display text-4xl font-bold">
                  {atleta.golsPublicados}
                </dd>
              </div>
            </dl>
          </section>

          <section className="border border-border/70 bg-card p-5">
            <h2 className="font-display text-2xl font-bold uppercase">
              Perfil atual
            </h2>
            <div className="mt-4 space-y-3 text-sm">
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-green-mid" aria-hidden="true" />
                {atleta.municipio}/{atleta.uf}
              </p>
              <p className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-green-mid" aria-hidden="true" />
                {vinculoAtual
                  ? `${vinculoAtual.time} · ${vinculoAtual.funcao}`
                  : 'Sem vínculo atual publicado'}
              </p>
            </div>
          </section>
        </aside>

        <div className="space-y-6">
          <section className="border-y border-border bg-card py-5 sm:p-6">
            <h2 className="font-display text-2xl font-bold uppercase">
              Trajetória nos times
            </h2>
            <div className="mt-5 space-y-4">
              {atleta.historicoTimes.map((vinculo) => (
                <article
                  key={`${vinculo.time}-${vinculo.inicio}`}
                  className="border-l-2 border-green-mid pl-4"
                >
                  <h3 className="font-semibold">{vinculo.time}</h3>
                  <p className="text-sm text-muted-foreground">
                    {vinculo.funcao} · {vinculo.inicio}
                    {vinculo.fim ? `–${vinculo.fim}` : '–atual'}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="border-y border-border bg-card py-5 sm:p-6">
            <h2 className="font-display text-2xl font-bold uppercase">
              Campeonatos
            </h2>
            {atleta.campeonatos.length ? (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {atleta.campeonatos.map((participacao) => (
                  <article
                    key={`${participacao.campeonato}-${participacao.ano}`}
                    className="border border-border/70 p-4"
                  >
                    <Trophy
                      className="h-5 w-5 text-green-mid"
                      aria-hidden="true"
                    />
                    <h3 className="mt-3 font-semibold">
                      {participacao.campeonato}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {participacao.resultado} · {participacao.ano}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Nenhuma participação adicional publicada.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

type EstadoPerfilIntegrado = {
  chave: string | null;
  perfil: PerfilEsportivoJogador | null;
  historicoTimes: Pagina<ItemHistoricoTimeJogador> | null;
  historicoCampeonatos: Pagina<ItemHistoricoCampeonatoJogador> | null;
  naoEncontrado: boolean;
  erro: boolean;
};

function TelaPerfilAtletaIntegrado({ nomeUsuario }: { nomeUsuario: string }) {
  const api = usePerfisLeaderboardsApi();
  const [paginaTimes, setPaginaTimes] = useState(1);
  const [paginaCampeonatos, setPaginaCampeonatos] = useState(1);
  const [tentativa, setTentativa] = useState(0);
  const chaveAtual = `${nomeUsuario}:${paginaTimes}:${paginaCampeonatos}:${tentativa}`;

  const [estado, setEstado] = useState<EstadoPerfilIntegrado>({
    chave: null,
    perfil: null,
    historicoTimes: null,
    historicoCampeonatos: null,
    naoEncontrado: false,
    erro: false,
  });

  useEffect(() => {
    let ativo = true;
    void Promise.all([
      api.consultarPerfilEsportivo(nomeUsuario),
      api.listarHistoricoTimes(nomeUsuario, paginaTimes, 10),
      api.listarHistoricoCampeonatos(nomeUsuario, paginaCampeonatos, 10),
    ]).then(
      ([perfil, historicoTimes, historicoCampeonatos]) => {
        if (!ativo) return;
        setEstado({
          chave: chaveAtual,
          perfil,
          historicoTimes,
          historicoCampeonatos,
          naoEncontrado: false,
          erro: false,
        });
      },
      (motivo: unknown) => {
        if (!ativo) return;
        const ehNaoEncontrado =
          motivo instanceof ErroApi &&
          (motivo.problem.status === 404 || motivo.problem.status === 400);
        setEstado({
          chave: chaveAtual,
          perfil: null,
          historicoTimes: null,
          historicoCampeonatos: null,
          naoEncontrado: ehNaoEncontrado,
          erro: !ehNaoEncontrado,
        });
      },
    );

    return () => {
      ativo = false;
    };
  }, [api, chaveAtual, nomeUsuario, paginaCampeonatos, paginaTimes]);

  if (estado.chave !== chaveAtual) {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-4 py-10 sm:px-6">
        <p role="status" className="text-sm text-muted-foreground">
          Carregando perfil esportivo...
        </p>
      </div>
    );
  }

  if (estado.naoEncontrado) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EstadoRecurso
          kind="empty"
          title="Atleta não encontrado"
          description="O perfil esportivo solicitado não está disponível publicamente ou o nome de usuário informado não existe."
        />
        <div className="mt-4 flex justify-center">
          <Button variant="campoOutline" asChild>
            <Link href="/atletas">Voltar para atletas</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (
    estado.erro ||
    !estado.perfil ||
    !estado.historicoTimes ||
    !estado.historicoCampeonatos
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EstadoRecurso
          kind="error"
          title="Não foi possível carregar o perfil esportivo"
          description="Ocorreu uma falha ao consultar os dados públicos deste atleta. Tente novamente."
        />
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Button
            type="button"
            variant="campo"
            onClick={() => setTentativa((valor) => valor + 1)}
          >
            Tentar novamente
          </Button>
          <Button variant="campoOutline" asChild>
            <Link href="/atletas">Voltar para atletas</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { perfil, historicoTimes, historicoCampeonatos } = estado;
  const vinculoAtual = historicoTimes.itens.find(
    (vinculo) => vinculo.encerradoEm === null,
  );
  const rotuloPosicao = perfil.posicaoPrincipal
    ? posicaoLabel[perfil.posicaoPrincipal]
    : 'Atleta';
  const municipioTexto = perfil.municipio
    ? `${perfil.municipio.nome}/${perfil.municipio.uf}`
    : 'Município não informado';
  const mostrarDefesas =
    perfil.posicaoPrincipal === 'GOLEIRO' ||
    perfil.estatisticas.defesasNormais > 0 ||
    perfil.estatisticas.penaltisDefendidos > 0;
  const fotoUrl = normalizarUrlMidia(perfil.fotoUrl);

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <DestaquePagina
        eyebrow={`${rotuloPosicao} · @${perfil.nomeUsuario}${perfil.idade !== null ? ` · ${perfil.idade} anos` : ''}`}
        title={perfil.nome}
        description={
          perfil.biografia ??
          `Perfil esportivo público de ${perfil.nome} no CampoLivre.`
        }
        action={
          fotoUrl ? (
            <img
              src={fotoUrl}
              alt={`Foto de ${perfil.nome}`}
              className="h-16 w-16 rounded-md border border-white/25 bg-card object-cover sm:h-20 sm:w-20"
            />
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <aside className="space-y-5">
          <section
            aria-label="Métricas esportivas"
            className="border-t-4 border-accent bg-green-dark p-5 text-white"
          >
            <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">
              Números publicados
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
                  Partidas
                </dt>
                <dd className="font-display text-4xl font-bold">
                  {perfil.estatisticas.partidas}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
                  Gols
                </dt>
                <dd className="font-display text-4xl font-bold">
                  {perfil.estatisticas.gols}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
                  Vitórias
                </dt>
                <dd className="font-display text-3xl font-bold">
                  {perfil.estatisticas.vitorias}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
                  Empates / Derrotas
                </dt>
                <dd className="font-display text-3xl font-bold">
                  {perfil.estatisticas.empates} / {perfil.estatisticas.derrotas}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
                  Cartões amarelos
                </dt>
                <dd className="font-display text-2xl font-bold">
                  {perfil.estatisticas.amarelos}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
                  Cartões vermelhos
                </dt>
                <dd className="font-display text-2xl font-bold">
                  {perfil.estatisticas.vermelhos}
                </dd>
              </div>
              {mostrarDefesas ? (
                <>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
                      Defesas normais
                    </dt>
                    <dd className="font-display text-2xl font-bold">
                      {perfil.estatisticas.defesasNormais}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
                      Pênaltis defendidos
                    </dt>
                    <dd className="font-display text-2xl font-bold">
                      {perfil.estatisticas.penaltisDefendidos}
                    </dd>
                  </div>
                </>
              ) : null}
            </dl>
          </section>

          <section className="border border-border/70 bg-card p-5">
            <h2 className="font-display text-2xl font-bold uppercase">
              Perfil atual
            </h2>
            <div className="mt-4 space-y-3 text-sm">
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-green-mid" aria-hidden="true" />
                {municipioTexto}
              </p>
              <p className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-green-mid" aria-hidden="true" />
                {vinculoAtual ? (
                  <Link
                    href={`/times/${vinculoAtual.time.id}`}
                    className="hover:text-green-dark hover:underline"
                  >
                    {vinculoAtual.time.nome} ({vinculoAtual.time.sigla}) ·{' '}
                    {vinculoAtual.funcao === 'CAPITAO' ? 'Capitão' : 'Atleta'}
                  </Link>
                ) : (
                  'Sem vínculo ativo publicado'
                )}
              </p>
            </div>
          </section>

          <section
            aria-label="Posições em leaderboards"
            className="border border-border/70 bg-card p-5"
          >
            <h2 className="font-display text-2xl font-bold uppercase">
              Leaderboards
            </h2>
            {perfil.posicoesLeaderboard.length ? (
              <ul className="mt-4 divide-y divide-border/70 text-sm">
                {perfil.posicoesLeaderboard.map((pos, index) => (
                  <li
                    key={`${pos.recorte}-${pos.referenciaId ?? 'global'}-${index}`}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-semibold text-foreground">
                        <Award
                          className="h-4 w-4 shrink-0 text-green-mid"
                          aria-hidden="true"
                        />
                        <span>{recorteLabel[pos.recorte]}</span>
                      </p>
                      {pos.referenciaNome ? (
                        <p className="text-xs text-muted-foreground">
                          {pos.referenciaNome}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <p className="font-display text-2xl font-bold text-green-dark">
                        #{pos.posicao}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {pos.pontosTotais} pts
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Ainda sem posição consolidada nos rankings públicos.
              </p>
            )}
          </section>
        </aside>

        <div className="space-y-6">
          <section
            aria-label="Trajetória nos times"
            className="border-y border-border bg-card py-5 sm:p-6"
          >
            <h2 className="font-display text-2xl font-bold uppercase">
              Trajetória nos times
            </h2>
            {historicoTimes.itens.length ? (
              <>
                <div className="mt-5 space-y-4">
                  {historicoTimes.itens.map((vinculo) => (
                    <article
                      key={`${vinculo.time.id}-${vinculo.iniciadoEm}`}
                      className="border-l-2 border-green-mid pl-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold">
                          <Link
                            href={`/times/${vinculo.time.id}`}
                            className="hover:text-green-dark hover:underline"
                          >
                            {vinculo.time.nome} ({vinculo.time.sigla})
                          </Link>
                        </h3>
                        {vinculo.time.status === 'DESATIVADO' ? (
                          <span className="text-xs font-semibold uppercase text-muted-foreground">
                            Time desativado
                          </span>
                        ) : null}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {vinculo.funcao === 'CAPITAO' ? 'Capitão' : 'Atleta'} ·{' '}
                        {formatarAno(vinculo.iniciadoEm)}–
                        {vinculo.encerradoEm
                          ? formatarAno(vinculo.encerradoEm)
                          : 'atual'}
                      </p>
                    </article>
                  ))}
                </div>
                {historicoTimes.totalPaginas > 1 ? (
                  <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                    <span className="text-muted-foreground">
                      Página {paginaTimes} de {historicoTimes.totalPaginas}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="campoOutline"
                        size="sm"
                        disabled={paginaTimes <= 1}
                        onClick={() =>
                          setPaginaTimes((atual) => Math.max(1, atual - 1))
                        }
                      >
                        Anterior
                      </Button>
                      <Button
                        type="button"
                        variant="campoOutline"
                        size="sm"
                        disabled={paginaTimes >= historicoTimes.totalPaginas}
                        onClick={() =>
                          setPaginaTimes((atual) =>
                            Math.min(historicoTimes.totalPaginas, atual + 1),
                          )
                        }
                      >
                        Próxima
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Nenhum vínculo em time publicado até o momento.
              </p>
            )}
          </section>

          <section
            aria-label="Histórico de campeonatos"
            className="border-y border-border bg-card py-5 sm:p-6"
          >
            <h2 className="font-display text-2xl font-bold uppercase">
              Campeonatos
            </h2>
            {historicoCampeonatos.itens.length ? (
              <>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {historicoCampeonatos.itens.map((item) => (
                    <article
                      key={`${item.campeonato.id}-${item.time.id}-${item.inscritoEm}`}
                      className="border border-border/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Trophy
                          className="h-5 w-5 text-green-mid"
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-green-dark">
                          {statusCampeonatoLabel[item.campeonato.status]}
                        </span>
                      </div>
                      <h3 className="mt-3 font-semibold">
                        <Link
                          href={`/campeonatos/${item.campeonato.id}`}
                          className="hover:text-green-dark hover:underline"
                        >
                          {item.campeonato.nome}
                        </Link>
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.time.nome} ({item.time.sigla})
                      </p>
                      <p className="mt-3 border-t border-border/70 pt-2 text-xs text-muted-foreground">
                        {item.estatisticas.partidas}{' '}
                        {item.estatisticas.partidas === 1
                          ? 'partida'
                          : 'partidas'}{' '}
                        · {item.estatisticas.gols}{' '}
                        {item.estatisticas.gols === 1 ? 'gol' : 'gols'} ·
                        Cartões amarelos: {item.estatisticas.amarelos} · Cartões
                        vermelhos: {item.estatisticas.vermelhos}
                      </p>
                    </article>
                  ))}
                </div>
                {historicoCampeonatos.totalPaginas > 1 ? (
                  <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                    <span className="text-muted-foreground">
                      Página {paginaCampeonatos} de{' '}
                      {historicoCampeonatos.totalPaginas}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="campoOutline"
                        size="sm"
                        disabled={paginaCampeonatos <= 1}
                        onClick={() =>
                          setPaginaCampeonatos((atual) =>
                            Math.max(1, atual - 1),
                          )
                        }
                      >
                        Anterior
                      </Button>
                      <Button
                        type="button"
                        variant="campoOutline"
                        size="sm"
                        disabled={
                          paginaCampeonatos >= historicoCampeonatos.totalPaginas
                        }
                        onClick={() =>
                          setPaginaCampeonatos((atual) =>
                            Math.min(
                              historicoCampeonatos.totalPaginas,
                              atual + 1,
                            ),
                          )
                        }
                      >
                        Próxima
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Nenhuma participação em campeonato publicada até o momento.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export function TelaPerfilAtleta({
  prototipo = false,
}: {
  prototipo?: boolean;
}) {
  const { id } = useParams<{ id: string }>();
  if (prototipo) {
    return <TelaPerfilAtletaPrototipo id={id} />;
  }
  return <TelaPerfilAtletaIntegrado nomeUsuario={decodeURIComponent(id)} />;
}
