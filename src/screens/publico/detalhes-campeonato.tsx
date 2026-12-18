'use client';

import { ArrowUpRight, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { DestaquePagina } from '@/components/layout/destaque-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import {
  CarregandoCampo,
  IndicadorEtapasCampeonato,
} from '@/components/ui/animacoes-futebol';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { usePartidasApi } from '@/contexts/partidas-api';
import type {
  CampeonatoConsultado,
  FasesPersistidasCampeonato,
  HistoricoCampeonato,
} from '@/types/api/campeonatos';
import type {
  ClassificacaoCampeonato,
  ConfrontoClassificacao,
  DetalhePublicoPartida,
  ItemAgendaPartida,
} from '@/types/api/partidas';

const estadoLabel: Record<CampeonatoConsultado['status'], string> = {
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};

const formatoLabel: Record<CampeonatoConsultado['formato'], string> = {
  PONTOS_CORRIDOS: 'Pontos corridos',
  MATA_MATA: 'Mata-mata',
  GRUPOS_E_MATA_MATA: 'Grupos e mata-mata',
};

const tipoFaseLabel: Record<
  FasesPersistidasCampeonato['fases'][number]['tipo'],
  string
> = {
  PONTOS_CORRIDOS: 'Pontos corridos',
  GRUPOS: 'Fase de grupos',
  MATA_MATA: 'Mata-mata',
};

const estadoPartidaLabel: Record<ItemAgendaPartida['estado'], string> = {
  PENDENTE_AGENDAMENTO: 'A definir',
  AGENDADA: 'Agendada',
  ADIADA: 'Adiada',
  CANCELADA: 'Cancelada',
  ENCERRADA_SUMULA: 'Resultado publicado',
  ENCERRADA_WO: 'Encerrada por W.O.',
};

const estadoConfrontoLabel: Record<ConfrontoClassificacao['estado'], string> = {
  AGUARDANDO_PARTICIPANTES: 'Aguardando participantes',
  AGUARDANDO_PARTIDA: 'Aguardando partida',
  EM_DISPUTA: 'Em disputa',
  DEFINIDO: 'Definido',
  BYE: 'Avanço direto (BYE)',
};

export function TelaDetalhesCampeonato() {
  const { id } = useParams<{ id: string }>();
  const campeonatosApi = useCampeonatosApi();
  const partidasApi = usePartidasApi();
  const [campeonato, setCampeonato] = useState<CampeonatoConsultado | null>(
    null,
  );
  const [partidas, setPartidas] = useState<ItemAgendaPartida[]>([]);
  const [fases, setFases] = useState<FasesPersistidasCampeonato['fases']>([]);
  const [faseSelecionadaId, setFaseSelecionadaId] = useState('');
  const [grupoSelecionadoId, setGrupoSelecionadoId] = useState('');
  const [classificacao, setClassificacao] =
    useState<ClassificacaoCampeonato | null>(null);
  const [carregandoProjecao, setCarregandoProjecao] = useState(false);
  const [historico, setHistorico] = useState<HistoricoCampeonato | null>(null);
  const [resultados, setResultados] = useState<
    Record<string, DetalhePublicoPartida>
  >({});
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const carregar = async () => {
      await Promise.resolve();
      if (controller.signal.aborted)
        throw new DOMException('Aborted', 'AbortError');
      setCarregando(true);
      setFalhou(false);
      setCampeonato(null);
      setPartidas([]);
      setFases([]);
      setFaseSelecionadaId('');
      setGrupoSelecionadoId('');
      setClassificacao(null);
      setHistorico(null);
      setResultados({});

      const [detalhe, primeiraPaginaAgenda, estrutura] = await Promise.all([
        campeonatosApi.consultarCampeonato(id),
        partidasApi.listarAgenda(
          { campeonatoId: id, pagina: 1, tamanho: 20 },
          { signal: controller.signal },
        ),
        campeonatosApi.consultarFases(id),
      ]);
      const itensAgenda = [...primeiraPaginaAgenda.itens];
      for (
        let pagina = 2;
        pagina <= primeiraPaginaAgenda.totalPaginas;
        pagina += 1
      ) {
        const proxima = await partidasApi.listarAgenda(
          { campeonatoId: id, pagina, tamanho: 20 },
          { signal: controller.signal },
        );
        itensAgenda.push(...proxima.itens);
      }
      const agenda = { ...primeiraPaginaAgenda, itens: itensAgenda };
      const fasePrincipal = estrutura.fases[0];
      const grupoInicial =
        fasePrincipal?.tipo === 'GRUPOS'
          ? (fasePrincipal.grupos[0]?.grupoId ?? '')
          : '';
      const encerradas = agenda.itens.filter(
        (partida) =>
          partida.estado === 'ENCERRADA_SUMULA' ||
          partida.estado === 'ENCERRADA_WO',
      );
      const historicoPromise =
        (detalhe.status === 'ENCERRADO' || detalhe.status === 'CANCELADO') &&
        typeof campeonatosApi.consultarHistoricoCampeonato === 'function'
          ? campeonatosApi.consultarHistoricoCampeonato(id).catch(() => null)
          : Promise.resolve(null);

      const [projecao, detalhesEncerradas, historicoCarregado] =
        await Promise.all([
          fasePrincipal
            ? partidasApi.consultarClassificacao(
                id,
                fasePrincipal.faseId,
                grupoInicial || undefined,
                { signal: controller.signal },
              )
            : Promise.resolve(null),
          Promise.all(
            encerradas.map((partida) =>
              partidasApi.consultarPartida(partida.partidaId, {
                signal: controller.signal,
              }),
            ),
          ),
          historicoPromise,
        ]);
      return {
        detalhe,
        agenda,
        estrutura,
        fasePrincipalId: fasePrincipal?.faseId ?? '',
        grupoInicial,
        projecao,
        detalhesEncerradas,
        historicoCarregado,
      };
    };
    void carregar().then(
      ({
        detalhe,
        agenda,
        estrutura,
        fasePrincipalId,
        grupoInicial,
        projecao,
        detalhesEncerradas,
        historicoCarregado,
      }) => {
        if (controller.signal.aborted) return;
        setCampeonato(detalhe);
        setPartidas(agenda.itens);
        setFases(estrutura.fases);
        setFaseSelecionadaId(fasePrincipalId);
        setGrupoSelecionadoId(grupoInicial);
        setClassificacao(projecao);
        setHistorico(historicoCarregado);
        setResultados(
          Object.fromEntries(
            detalhesEncerradas.map((partida) => [partida.partidaId, partida]),
          ),
        );
        setCarregando(false);
      },
      (erro: unknown) => {
        if (controller.signal.aborted) return;
        if (erro instanceof DOMException && erro.name === 'AbortError') return;
        setFalhou(true);
        setCarregando(false);
      },
    );
    return () => controller.abort();
  }, [campeonatosApi, id, partidasApi, tentativa]);

  async function selecionarProjecao(faseId: string, grupoId?: string) {
    setFaseSelecionadaId(faseId);
    setGrupoSelecionadoId(grupoId ?? '');
    setCarregandoProjecao(true);
    try {
      const projecao = await partidasApi.consultarClassificacao(
        id,
        faseId,
        grupoId || undefined,
      );
      setClassificacao(projecao);
    } catch {
      setClassificacao(null);
    } finally {
      setCarregandoProjecao(false);
    }
  }

  if (carregando)
    return <CarregandoCampo mensagem="Carregando campeonato..." />;
  if (falhou || !campeonato) {
    return (
      <div className="mx-auto w-full max-w-[1100px] space-y-4 px-4 py-10">
        <EstadoRecurso
          kind="error"
          title="Campeonato não encontrado"
          description="O link pode estar incorreto, a competição pode não estar pública ou a API está indisponível."
        />
        <Button
          variant="campoOutline"
          onClick={() => setTentativa((valor) => valor + 1)}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  const faseSelecionada = fases.find(
    (fase) => fase.faseId === faseSelecionadaId,
  );
  const ehChaveamento = classificacao?.tipoProjecao === 'CHAVEAMENTO';
  const rodadasChaveamento = ehChaveamento
    ? Array.from(
        classificacao.confrontos.reduce((mapa, confronto) => {
          const lista = mapa.get(confronto.rodada) ?? [];
          lista.push(confronto);
          mapa.set(confronto.rodada, lista);
          return mapa;
        }, new Map<number, ConfrontoClassificacao[]>()),
      ).sort(([rodadaA], [rodadaB]) => rodadaA - rodadaB)
    : [];

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <DestaquePagina
        eyebrow={`${formatoLabel[campeonato.formato]} · ${campeonato.municipio.nome}/${campeonato.municipio.uf}`}
        title={campeonato.nome}
        description="Classificação, estrutura e fatos esportivos publicados pela competição."
        action={
          <span className="border border-accent bg-accent px-3 py-1.5 text-xs font-bold uppercase">
            {estadoLabel[campeonato.status]}
          </span>
        }
      />

      {campeonato.status !== 'CANCELADO' ? (
        <IndicadorEtapasCampeonato
          etapaAtual={campeonato.status}
          className="mb-8"
        />
      ) : null}

      <section aria-labelledby="classificacao-campeonato">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-green-dark pb-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.15em] text-green-dark uppercase">
              Desempenho oficial
            </p>
            <h2
              id="classificacao-campeonato"
              className="font-display text-3xl font-bold uppercase"
            >
              {ehChaveamento ? 'Chaveamento' : 'Classificação'}
            </h2>
          </div>
          <span className="text-xs font-semibold text-muted-foreground uppercase">
            {classificacao?.estadoProjecao === 'DEFINITIVA'
              ? 'Definitiva'
              : 'Parcial'}
          </span>
        </div>

        {fases.length > 1 ? (
          <div
            role="tablist"
            aria-label="Fases da competição"
            className="mt-4 flex flex-wrap gap-2"
          >
            {fases.map((fase) => {
              const ativa = fase.faseId === faseSelecionadaId;
              const primeiroGrupo =
                fase.tipo === 'GRUPOS' ? fase.grupos[0]?.grupoId : undefined;
              return (
                <Button
                  key={fase.faseId}
                  type="button"
                  role="tab"
                  aria-selected={ativa}
                  size="sm"
                  variant={ativa ? 'campo' : 'campoOutline'}
                  onClick={() =>
                    void selecionarProjecao(fase.faseId, primeiroGrupo)
                  }
                >
                  {fase.nome}
                </Button>
              );
            })}
          </div>
        ) : null}

        {faseSelecionada?.tipo === 'GRUPOS' &&
        faseSelecionada.grupos.length > 0 ? (
          <div
            role="tablist"
            aria-label="Grupos da fase"
            className="mt-3 flex flex-wrap gap-2"
          >
            {faseSelecionada.grupos.map((grupo) => {
              const ativo = grupo.grupoId === grupoSelecionadoId;
              return (
                <Button
                  key={grupo.grupoId}
                  type="button"
                  role="tab"
                  aria-selected={ativo}
                  size="sm"
                  variant={ativo ? 'campo' : 'campoOutline'}
                  onClick={() =>
                    void selecionarProjecao(
                      faseSelecionada.faseId,
                      grupo.grupoId,
                    )
                  }
                >
                  {grupo.nome}
                </Button>
              );
            })}
          </div>
        ) : null}

        {carregandoProjecao ? (
          <CarregandoCampo
            mensagem="Carregando projeção..."
            compacto
            className="mt-4"
          />
        ) : ehChaveamento ? (
          rodadasChaveamento.length > 0 ? (
            <div
              key={`${faseSelecionadaId}-${grupoSelecionadoId}`}
              className="cl-aba-entrada mt-4 space-y-6"
            >
              {rodadasChaveamento.map(([rodada, confrontos]) => (
                <div key={rodada}>
                  <h3 className="font-display text-xl font-bold uppercase">
                    Rodada eliminatória {rodada}
                  </h3>
                  <div className="cl-anim-stagger mt-3 grid gap-3 md:grid-cols-2">
                    {confrontos
                      .slice()
                      .sort((a, b) => a.ordem - b.ordem)
                      .map((confronto) => {
                        const vencedorNome =
                          confronto.classificadoTimeId &&
                          confronto.timeA?.timeId ===
                            confronto.classificadoTimeId
                            ? confronto.timeA.nome
                            : confronto.classificadoTimeId &&
                                confronto.timeB?.timeId ===
                                  confronto.classificadoTimeId
                              ? confronto.timeB.nome
                              : null;
                        return (
                          <article
                            key={confronto.confrontoId}
                            className="border border-border bg-card p-4"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground uppercase">
                              <span>Confronto {confronto.ordem}</span>
                              <span>
                                {estadoConfrontoLabel[confronto.estado]}
                              </span>
                            </div>
                            <p className="mt-2 font-display text-xl font-bold">
                              {confronto.timeA?.nome ?? 'A definir'} ×{' '}
                              {confronto.timeB?.nome ?? 'A definir'}
                            </p>
                            {confronto.partidas.length > 0 ? (
                              <ul className="mt-3 divide-y divide-border border-t border-border text-sm">
                                {confronto.partidas.map((jogo) => (
                                  <li
                                    key={jogo.partidaId}
                                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                                  >
                                    <Link
                                      href={`/partidas/${jogo.partidaId}`}
                                      className="font-semibold text-green-dark underline-offset-4 hover:underline"
                                    >
                                      Ver partida
                                    </Link>
                                    <span className="font-display text-base font-bold">
                                      {jogo.placarRegulamentar
                                        ? `${jogo.placarRegulamentar.mandante} × ${jogo.placarRegulamentar.visitante}`
                                        : estadoPartidaLabel[jogo.estado]}
                                      {jogo.placarProrrogacao
                                        ? ` (Pro. ${jogo.placarProrrogacao.mandante} × ${jogo.placarProrrogacao.visitante})`
                                        : ''}
                                      {jogo.placarPenaltis
                                        ? ` (Pên. ${jogo.placarPenaltis.mandante} × ${jogo.placarPenaltis.visitante})`
                                        : ''}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                            {vencedorNome ? (
                              <p className="mt-2 text-xs font-semibold text-green-dark uppercase">
                                Classificado: {vencedorNome}
                              </p>
                            ) : null}
                          </article>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EstadoRecurso
              kind="empty"
              title="Chaveamento ainda sem confrontos"
              description="Os confrontos eliminatórios serão exibidos assim que definidos."
            />
          )
        ) : classificacao?.linhas.length ? (
          <div
            key={`${faseSelecionadaId}-${grupoSelecionadoId}`}
            className="cl-aba-entrada mt-3"
          >
            <p className="mb-2 text-xs text-muted-foreground sm:hidden">
              Deslize a tabela para ver todas as estatísticas.
            </p>
            <div className="overflow-x-auto border border-border bg-card">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead className="bg-muted/60 text-xs uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">Pos.</th>
                    <th className="px-3 py-3 text-left">Time</th>
                    <th className="px-3 py-3 text-center">J</th>
                    <th className="px-3 py-3 text-center">V</th>
                    <th className="px-3 py-3 text-center">E</th>
                    <th className="px-3 py-3 text-center">D</th>
                    <th className="px-3 py-3 text-center">GP</th>
                    <th className="px-3 py-3 text-center">GC</th>
                    <th className="px-3 py-3 text-center">SG</th>
                    <th className="px-3 py-3 text-center">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {classificacao.linhas.map((linha) => (
                    <tr key={linha.timeId} className="border-t border-border">
                      <td className="px-3 py-3 font-display text-lg font-bold">
                        {linha.posicao}º
                      </td>
                      <td className="px-3 py-3 font-semibold">{linha.nome}</td>
                      <td className="px-3 py-3 text-center">{linha.jogos}</td>
                      <td className="px-3 py-3 text-center">
                        {linha.vitorias}
                      </td>
                      <td className="px-3 py-3 text-center">{linha.empates}</td>
                      <td className="px-3 py-3 text-center">
                        {linha.derrotas}
                      </td>
                      <td className="px-3 py-3 text-center">{linha.golsPro}</td>
                      <td className="px-3 py-3 text-center">
                        {linha.golsContra}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {linha.saldoGols}
                      </td>
                      <td className="bg-green-dark px-3 py-3 text-center font-bold text-white">
                        {linha.pontos}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EstadoRecurso
            kind="empty"
            title="Classificação ainda sem resultados"
            description="A tabela será atualizada após a publicação das primeiras súmulas definitivas."
          />
        )}
      </section>

      {historico ? (
        <section className="mt-10" aria-labelledby="historico-campeonato">
          <h2
            id="historico-campeonato"
            className="border-b-2 border-green-dark pb-3 font-display text-3xl font-bold uppercase"
          >
            Histórico oficial
          </h2>
          <div className="mt-4 border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">
              Situação final:{' '}
              <strong className="text-foreground">
                {estadoLabel[historico.status]}
              </strong>
              {historico.resultadosDerivados
                ? ' · Resultados oficiais consolidados.'
                : ''}
            </p>
            {historico.participantes.length > 0 ? (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                {historico.participantes.map((participante) => (
                  <li
                    key={participante.timeId}
                    className="border-l-2 border-green-mid pl-3 text-sm font-semibold"
                  >
                    <Link
                      href={`/times/${participante.timeId}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {participante.nome}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Nenhum participante registrado no histórico.
              </p>
            )}
          </div>
        </section>
      ) : null}

      <section className="mt-10" aria-labelledby="estrutura-campeonato">
        <h2
          id="estrutura-campeonato"
          className="border-b-2 border-green-dark pb-3 font-display text-3xl font-bold uppercase"
        >
          Estrutura da competição
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {fases.map((fase) => (
            <div
              key={fase.faseId}
              className="border-l-4 border-accent bg-card p-5"
            >
              <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Fase {fase.ordem} · {tipoFaseLabel[fase.tipo]}
              </p>
              <p className="mt-1 font-display text-2xl font-bold uppercase">
                {fase.nome}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {fase.quantidadeTurnos
                  ? `${fase.quantidadeTurnos} turno${fase.quantidadeTurnos > 1 ? 's' : ''}`
                  : 'Confrontos definidos pela organização'}
                {fase.grupos.length > 0
                  ? ` · ${fase.grupos.length} grupo${fase.grupos.length > 1 ? 's' : ''}`
                  : ''}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="partidas-campeonato">
        <h2
          id="partidas-campeonato"
          className="border-b-2 border-green-dark pb-3 font-display text-3xl font-bold uppercase"
        >
          Partidas e resultados
        </h2>
        {partidas.length === 0 ? (
          <EstadoRecurso
            kind="empty"
            title="Nenhuma partida publicada"
            description="Agenda e resultados aparecerão quando forem disponibilizados pela organização."
          />
        ) : (
          <div className="cl-anim-stagger mt-4 grid gap-3 md:grid-cols-2">
            {partidas.map((partida) => (
              <Card key={partida.partidaId} className="p-5">
                <Link href={`/partidas/${partida.partidaId}`} className="block">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-display text-lg font-semibold">
                      {partida.mandante.nome} × {partida.visitante.nome}
                    </p>
                    <span className="text-[11px] font-bold text-green-dark uppercase">
                      {estadoPartidaLabel[partida.estado]}
                    </span>
                  </div>
                  {resultados[partida.partidaId]?.resultado ? (
                    <p className="mt-3 font-display text-3xl font-extrabold text-green-dark">
                      {
                        resultados[partida.partidaId]?.resultado
                          ?.placarRegulamentar.mandante
                      }{' '}
                      ×{' '}
                      {
                        resultados[partida.partidaId]?.resultado
                          ?.placarRegulamentar.visitante
                      }
                    </p>
                  ) : null}
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    {partida.campo?.nome ?? 'Campo a definir'} · Rodada{' '}
                    {partida.rodada}
                  </p>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </section>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {[
          {
            href: `/campeonatos/${id}/participantes`,
            titulo: 'Times participantes',
            descricao: 'Consulte os times e seus elencos publicados.',
          },
          {
            href: `/campeonatos/${id}/artilharia`,
            titulo: 'Artilharia',
            descricao:
              'Veja gols derivados exclusivamente de súmulas definitivas.',
          },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group border-t-2 border-green-dark bg-card p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase">
                  {item.titulo}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {item.descricao}
                </p>
              </div>
              <ArrowUpRight
                className="h-5 w-5 text-green-dark"
                aria-hidden="true"
              />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
