'use client';

import { MapPin, Shield, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import { AvisoDadosDemonstrativos } from '@/components/layout/aviso-dados-demonstrativos';
import { BarraBusca } from '@/components/layout/barra-busca';
import { DestaquePagina } from '@/components/layout/destaque-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Iniciais } from '@/components/layout/iniciais';
import { CarregandoCampo } from '@/components/ui/animacoes-futebol';
import { Button } from '@/components/ui/button';
import { ImagemSuave } from '@/components/ui/imagem-suave';
import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import { usePerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { atletasPublicosMock } from '@/mocks/publico/dados-publicos';
import type { CampeonatoPublicoResumo } from '@/types/api/campeonatos';
import type { Municipio } from '@/types/api/municipios';
import type {
  PaginaLeaderboardAtletas,
  PaginaLeaderboardTimes,
  RecorteLeaderboard,
} from '@/types/api/perfis-leaderboards';
import { normalizarUrlMidia } from '@/utils/url-midia';

type AbaRanking = 'ATLETAS' | 'TIMES';

const selectClass =
  'h-11 min-w-0 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const recorteLabel: Record<RecorteLeaderboard, string> = {
  GLOBAL: 'Global',
  MUNICIPIO: 'Por município',
  CAMPEONATO: 'Por campeonato',
};

function TelaAtletasPrototipo() {
  const [busca, setBusca] = useState('');
  const atletas = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    return atletasPublicosMock.filter(
      (atleta) =>
        !termo ||
        atleta.nome.toLocaleLowerCase('pt-BR').includes(termo) ||
        atleta.posicao.toLocaleLowerCase('pt-BR').includes(termo),
    );
  }, [busca]);

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <DestaquePagina
        eyebrow="Descoberta esportiva"
        title="Atletas"
        description="Conheça atletas do futebol local por meio de perfis, vínculos e estatísticas esportivas publicadas."
      />

      <AvisoDadosDemonstrativos className="mb-7" />

      <section
        aria-label="Busca de atletas"
        className="mb-7 rounded-md border border-border/70 bg-card p-4 sm:p-5"
      >
        <BarraBusca
          placeholder="Buscar por atleta ou posição..."
          value={busca}
          onChange={setBusca}
        />
        <p className="mt-4 text-sm text-muted-foreground">
          <strong className="text-foreground">{atletas.length}</strong> atletas
          com perfil público
        </p>
      </section>

      {atletas.length ? (
        <div className="cl-anim-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {atletas.map((atleta) => (
            <Link
              key={atleta.id}
              href={`/atletas/${atleta.id}`}
              className="group border-t-4 border-green-mid bg-card p-5 transition hover:bg-green-pale/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-start gap-4">
                <Iniciais name={atleta.nome} className="h-14 w-14 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-[0.12em] text-green-mid uppercase">
                    {atleta.posicao}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold uppercase">
                    {atleta.nome}
                  </h2>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    {atleta.municipio}/{atleta.uf}
                  </p>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 text-sm">
                <span className="flex items-center gap-2">
                  <Trophy
                    className="h-4 w-4 text-green-mid"
                    aria-hidden="true"
                  />
                  {atleta.golsPublicados} gols
                </span>
                <span className="flex items-center gap-2">
                  <Shield
                    className="h-4 w-4 text-green-mid"
                    aria-hidden="true"
                  />
                  {atleta.partidasPublicadas} partidas
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <EstadoRecurso
          kind="empty"
          title="Nenhum atleta encontrado"
          description="Tente buscar por outro nome ou posição."
        />
      )}
    </div>
  );
}

function TelaAtletasIntegrado() {
  const perfisApi = usePerfisLeaderboardsApi();
  const municipiosApi = useMunicipiosApi();
  const campeonatosApi = useCampeonatosApi();

  const [aba, setAba] = useState<AbaRanking>('ATLETAS');
  const [recorte, setRecorte] = useState<RecorteLeaderboard>('GLOBAL');
  const [municipioId, setMunicipioId] = useState('');
  const [campeonatoId, setCampeonatoId] = useState('');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [tentativa, setTentativa] = useState(0);

  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [campeonatos, setCampeonatos] = useState<CampeonatoPublicoResumo[]>([]);
  const [rankingAtletas, setRankingAtletas] =
    useState<PaginaLeaderboardAtletas | null>(null);
  const [rankingTimes, setRankingTimes] =
    useState<PaginaLeaderboardTimes | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);

  const geracao = useRef(0);

  useEffect(() => {
    let ativo = true;
    void Promise.all([
      municipiosApi
        .listarMunicipios({ pagina: 1, tamanho: 100 })
        .then((resposta) => resposta.itens)
        .catch(() => []),
      campeonatosApi
        .listarCampeonatosPublicos({ pagina: 1, tamanho: 50 })
        .then((resposta) => resposta.itens)
        .catch(() => []),
    ]).then(([listaMunicipios, listaCampeonatos]) => {
      if (!ativo) return;
      setMunicipios(listaMunicipios);
      setCampeonatos(listaCampeonatos);
    });
    return () => {
      ativo = false;
    };
  }, [campeonatosApi, municipiosApi]);

  const precisaSelecionarCampeonato = recorte === 'CAMPEONATO' && !campeonatoId;
  const filtroPendente = precisaSelecionarCampeonato;
  const recorteConsulta: RecorteLeaderboard =
    recorte === 'MUNICIPIO' && !municipioId ? 'GLOBAL' : recorte;

  useEffect(() => {
    const geracaoAtual = ++geracao.current;

    const timer = window.setTimeout(
      () => {
        if (filtroPendente) {
          setCarregando(false);
          setFalhou(false);
          setRankingAtletas(null);
          setRankingTimes(null);
          return;
        }

        setCarregando(true);
        setFalhou(false);

        const filtros = {
          recorte: recorteConsulta,
          pagina,
          tamanho: 20,
          ...(recorteConsulta === 'MUNICIPIO' && municipioId
            ? { municipioId }
            : {}),
          ...(recorteConsulta === 'CAMPEONATO' && campeonatoId
            ? { campeonatoId }
            : {}),
          ...(busca.trim() ? { busca: busca.trim() } : {}),
        };

        if (aba === 'ATLETAS') {
          void perfisApi.consultarLeaderboardAtletas(filtros).then(
            (resposta) => {
              if (geracao.current !== geracaoAtual) return;
              setRankingAtletas(resposta);
              setCarregando(false);
            },
            () => {
              if (geracao.current !== geracaoAtual) return;
              setRankingAtletas(null);
              setFalhou(true);
              setCarregando(false);
            },
          );
        } else {
          void perfisApi.consultarLeaderboardTimes(filtros).then(
            (resposta) => {
              if (geracao.current !== geracaoAtual) return;
              setRankingTimes(resposta);
              setCarregando(false);
            },
            () => {
              if (geracao.current !== geracaoAtual) return;
              setRankingTimes(null);
              setFalhou(true);
              setCarregando(false);
            },
          );
        }
      },
      busca ? 250 : 0,
    );

    return () => {
      geracao.current += 1;
      window.clearTimeout(timer);
    };
  }, [
    aba,
    busca,
    campeonatoId,
    filtroPendente,
    municipioId,
    pagina,
    perfisApi,
    recorteConsulta,
    tentativa,
  ]);

  function alterarRecorte(novoRecorte: RecorteLeaderboard) {
    setRecorte(novoRecorte);
    setPagina(1);
    if (novoRecorte === 'CAMPEONATO' && !campeonatoId && campeonatos[0]) {
      setCampeonatoId(campeonatos[0].id);
    }
  }

  const paginaAtual = aba === 'ATLETAS' ? rankingAtletas : rankingTimes;

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <DestaquePagina
        eyebrow="Rankings e descoberta esportiva"
        title="Atletas e rankings"
        description="Consulte os leaderboards públicos de atletas e times por recorte global, municipal ou de campeonato."
      />

      <div
        role="tablist"
        aria-label="Tipo de ranking"
        className="mb-6 flex flex-wrap gap-2 border-b border-border pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'ATLETAS'}
          onClick={() => {
            setAba('ATLETAS');
            setPagina(1);
          }}
          className={`min-h-11 rounded-md border px-4 py-2 text-sm font-semibold transition md:min-h-0 ${
            aba === 'ATLETAS'
              ? 'border-green-dark bg-green-dark text-white'
              : 'border-border bg-card text-foreground hover:bg-green-pale/40'
          }`}
        >
          Ranking de atletas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'TIMES'}
          onClick={() => {
            setAba('TIMES');
            setPagina(1);
          }}
          className={`min-h-11 rounded-md border px-4 py-2 text-sm font-semibold transition md:min-h-0 ${
            aba === 'TIMES'
              ? 'border-green-dark bg-green-dark text-white'
              : 'border-border bg-card text-foreground hover:bg-green-pale/40'
          }`}
        >
          Ranking de times
        </button>
      </div>

      <section
        aria-label="Filtros do ranking"
        className="mb-7 rounded-md border border-border/70 bg-card p-4 sm:p-5"
      >
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_13rem_16rem]">
          <label className="grid gap-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Pesquisar
            <BarraBusca
              placeholder={
                aba === 'ATLETAS'
                  ? 'Buscar atleta por nome ou usuário...'
                  : 'Buscar time por nome ou sigla...'
              }
              value={busca}
              onChange={(valor) => {
                setBusca(valor);
                setPagina(1);
              }}
            />
          </label>

          <label
            htmlFor="recorte-leaderboard"
            className="grid gap-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"
          >
            Recorte
            <select
              id="recorte-leaderboard"
              value={recorte}
              onChange={(event) =>
                alterarRecorte(event.target.value as RecorteLeaderboard)
              }
              className={selectClass}
            >
              {(Object.keys(recorteLabel) as RecorteLeaderboard[]).map(
                (chave) => (
                  <option key={chave} value={chave}>
                    {recorteLabel[chave]}
                  </option>
                ),
              )}
            </select>
          </label>

          {recorte === 'MUNICIPIO' ? (
            <label
              htmlFor="filtro-municipio-leaderboard"
              className="grid gap-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"
            >
              Município
              <select
                id="filtro-municipio-leaderboard"
                value={municipioId}
                onChange={(event) => {
                  setMunicipioId(event.target.value);
                  setPagina(1);
                }}
                className={selectClass}
              >
                <option value="">Todos os municípios</option>
                {municipios.map((municipio) => (
                  <option key={municipio.id} value={municipio.id}>
                    {municipio.nome}/{municipio.uf}
                  </option>
                ))}
              </select>
            </label>
          ) : recorte === 'CAMPEONATO' ? (
            <label
              htmlFor="filtro-campeonato-leaderboard"
              className="grid gap-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground"
            >
              Campeonato
              <select
                id="filtro-campeonato-leaderboard"
                value={campeonatoId}
                onChange={(event) => {
                  setCampeonatoId(event.target.value);
                  setPagina(1);
                }}
                className={selectClass}
              >
                <option value="">Selecione um campeonato</option>
                {campeonatos.map((campeonato) => (
                  <option key={campeonato.id} value={campeonato.id}>
                    {campeonato.nome}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="flex items-end pb-2 text-xs text-muted-foreground">
              Classificação consolidada em todas as competições públicas.
            </div>
          )}
        </div>

        {paginaAtual && !carregando && !falhou ? (
          <p className="mt-4 text-sm text-muted-foreground">
            <strong className="text-foreground">
              {paginaAtual.totalItens}
            </strong>{' '}
            {aba === 'ATLETAS'
              ? 'atletas classificados'
              : 'times classificados'}{' '}
            · Recorte {recorteLabel[paginaAtual.recorte].toLowerCase()}
          </p>
        ) : null}
        <p className="mt-3 border-t border-border/70 pt-3 text-xs leading-5 text-muted-foreground">
          <strong className="text-foreground">Pontuação do ranking:</strong>{' '}
          Vitória +1 · Gol +3 · Pênalti defendido +3 · Defesa +1 · Derrota -1 ·
          Amarelo -2 · Vermelho -3. Esta pontuação reflete o desempenho nos
          rankings e é diferente da tabela de classificação do campeonato
          (3/1/0).
        </p>
      </section>

      {filtroPendente ? (
        <EstadoRecurso
          kind="empty"
          title="Selecione um campeonato"
          description="Escolha um campeonato público acima para consultar o ranking da competição."
        />
      ) : carregando ? (
        <CarregandoCampo mensagem="Carregando ranking..." compacto />
      ) : falhou ? (
        <div className="space-y-4">
          <EstadoRecurso
            kind="error"
            title="Não foi possível carregar o ranking"
            description="Verifique os filtros selecionados ou tente novamente em instantes."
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
      ) : aba === 'ATLETAS' ? (
        rankingAtletas && rankingAtletas.itens.length > 0 ? (
          <div
            key={`atletas-${recorteConsulta}-${municipioId}-${campeonatoId}-${pagina}`}
            role="tabpanel"
            aria-label="Ranking de atletas"
            className="cl-aba-entrada overflow-x-auto border-y border-border bg-card"
          >
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-navy-dark text-xs font-semibold tracking-[0.08em] text-white uppercase">
                  <th scope="col" className="w-16 px-4 py-3">
                    Pos.
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Atleta
                  </th>
                  {recorte === 'CAMPEONATO' ? (
                    <th scope="col" className="px-4 py-3">
                      Time
                    </th>
                  ) : null}
                  <th scope="col" className="w-32 px-4 py-3 text-right">
                    Pontos
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {rankingAtletas.itens.map((item) => {
                  const linkPerfil =
                    !item.jogador.anonimo && item.jogador.nomeUsuario
                      ? `/atletas/${encodeURIComponent(item.jogador.nomeUsuario)}`
                      : null;
                  const fotoUrl = !item.jogador.anonimo
                    ? normalizarUrlMidia(item.jogador.fotoUrl)
                    : null;

                  return (
                    <tr
                      key={`${item.posicao}-${item.jogador.nomeUsuario ?? item.jogador.nome}`}
                      className="transition hover:bg-green-pale/30"
                    >
                      <td className="px-4 py-3 font-display text-2xl font-bold text-green-dark">
                        #{item.posicao}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {fotoUrl ? (
                            <ImagemSuave
                              src={fotoUrl}
                              alt={`Foto de ${item.jogador.nome}`}
                              className="h-10 w-10 shrink-0 rounded-md border border-border object-cover"
                            />
                          ) : (
                            <Iniciais
                              name={item.jogador.nome}
                              className="h-10 w-10 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            {linkPerfil ? (
                              <Link
                                href={linkPerfil}
                                className="font-display text-xl font-bold uppercase text-foreground hover:text-green-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                {item.jogador.nome}
                              </Link>
                            ) : (
                              <span className="font-display text-xl font-bold uppercase text-muted-foreground">
                                {item.jogador.nome}
                              </span>
                            )}
                            <p className="text-xs text-muted-foreground">
                              {linkPerfil
                                ? `@${item.jogador.nomeUsuario}`
                                : 'Perfil anônimo'}
                            </p>
                          </div>
                        </div>
                      </td>
                      {recorte === 'CAMPEONATO' ? (
                        <td className="px-4 py-3 text-muted-foreground">
                          {item.timeContextual ? (
                            <Link
                              href={`/times/${item.timeContextual.id}`}
                              className="hover:text-green-dark hover:underline"
                            >
                              {item.timeContextual.nome} (
                              {item.timeContextual.sigla})
                            </Link>
                          ) : (
                            '—'
                          )}
                        </td>
                      ) : null}
                      <td className="px-4 py-3 text-right font-display text-2xl font-bold text-foreground">
                        {item.pontosTotais}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EstadoRecurso
            kind="empty"
            title="Nenhum atleta encontrado neste recorte"
            description="Ajuste a busca ou altere o recorte para consultar outros atletas classificados."
          />
        )
      ) : rankingTimes && rankingTimes.itens.length > 0 ? (
        <div
          key={`times-${recorteConsulta}-${municipioId}-${campeonatoId}-${pagina}`}
          role="tabpanel"
          aria-label="Ranking de times"
          className="cl-aba-entrada overflow-x-auto border-y border-border bg-card"
        >
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-navy-dark text-xs font-semibold tracking-[0.08em] text-white uppercase">
                <th scope="col" className="w-16 px-4 py-3">
                  Pos.
                </th>
                <th scope="col" className="px-4 py-3">
                  Time
                </th>
                <th scope="col" className="w-32 px-4 py-3">
                  Situação
                </th>
                <th scope="col" className="w-32 px-4 py-3 text-right">
                  Pontos
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {rankingTimes.itens.map((item) => (
                <tr
                  key={`${item.posicao}-${item.time.id}`}
                  className="transition hover:bg-green-pale/30"
                >
                  <td className="px-4 py-3 font-display text-2xl font-bold text-green-dark">
                    #{item.posicao}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Iniciais
                        name={item.time.sigla}
                        tone="navy"
                        className="h-10 w-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/times/${item.time.id}`}
                          className="font-display text-xl font-bold uppercase text-foreground hover:text-green-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {item.time.nome}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {item.time.sigla}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {item.time.status === 'ATIVO' ? 'Ativo' : 'Desativado'}
                  </td>
                  <td className="px-4 py-3 text-right font-display text-2xl font-bold text-foreground">
                    {item.pontosTotais}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EstadoRecurso
          kind="empty"
          title="Nenhum time encontrado neste recorte"
          description="Ajuste a busca ou altere o recorte para consultar outros times classificados."
        />
      )}

      {paginaAtual &&
      !carregando &&
      !falhou &&
      !filtroPendente &&
      paginaAtual.totalPaginas > 1 ? (
        <nav
          aria-label="Paginação do ranking"
          className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4 text-sm"
        >
          <span className="text-muted-foreground">
            Página <strong className="text-foreground">{pagina}</strong> de{' '}
            <strong className="text-foreground">
              {paginaAtual.totalPaginas}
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
              disabled={pagina >= paginaAtual.totalPaginas}
              onClick={() =>
                setPagina((atual) =>
                  Math.min(paginaAtual.totalPaginas, atual + 1),
                )
              }
            >
              Próxima
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

export function TelaAtletas({ prototipo = false }: { prototipo?: boolean }) {
  if (prototipo) {
    return <TelaAtletasPrototipo />;
  }
  return <TelaAtletasIntegrado />;
}
