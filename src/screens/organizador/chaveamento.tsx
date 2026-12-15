'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { useModoAplicacao } from '@/contexts/modo-aplicacao';
import { useSessao } from '@/hooks/use-sessao';
import {
  criarFasesPadrao,
  type OpcoesEstruturaCampeonato,
} from '@/services/campeonatos/estrutura-campeonato';
import {
  criteriosDesempateConfiguraveisPadrao,
  rotulosCriterioDesempate,
  rotulosFormatoCampeonato,
  rotulosStatusMaterializacao,
  rotulosTipoFase,
} from '@/services/campeonatos/rotulos-dominio';
import type {
  CriterioDesempate,
  DetalheAdministrativoCampeonato,
  DistribuicaoCampeonato,
  EstruturaMaterializadaCampeonato,
  FasesPersistidasCampeonato,
  FormatoCampeonato,
  PaginaTimesParticipantes,
} from '@/types/api/campeonatos';
import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { BannerCelebracaoCampo } from '@/components/ui/animacoes-futebol';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const rotulosFormato = rotulosFormatoCampeonato;

const TAMANHO_PAGINA = 100;

function formatoCanonico(formato: string): FormatoCampeonato {
  return formato === 'GRUPOS_MATA_MATA'
    ? 'GRUPOS_E_MATA_MATA'
    : (formato as FormatoCampeonato);
}

function fasesComParametrosCompletos(
  fases: FasesPersistidasCampeonato['fases'],
): boolean {
  return (
    fases.length > 0 &&
    fases.every((fase) => {
      if (fase.tipo === 'PONTOS_CORRIDOS') {
        return (
          fase.turnos != null &&
          fase.pontosVitoria != null &&
          fase.pontosEmpate != null &&
          fase.pontosDerrota != null
        );
      }
      if (fase.tipo === 'GRUPOS') {
        return (
          fase.turnos != null &&
          fase.pontosVitoria != null &&
          fase.pontosEmpate != null &&
          fase.pontosDerrota != null &&
          fase.quantidadeGrupos != null &&
          fase.classificadosPorGrupo != null
        );
      }
      return (
        fase.numeroPartidasConfronto != null &&
        typeof fase.permiteProrrogacao === 'boolean' &&
        typeof fase.permitePenaltis === 'boolean' &&
        typeof fase.golDeOuro === 'boolean'
      );
    })
  );
}

function extrairOpcoesDasFases(
  fases: FasesPersistidasCampeonato['fases'],
  atuais: OpcoesEstruturaCampeonato,
): OpcoesEstruturaCampeonato {
  const faseClassificatoria = fases.find((fase) => fase.tipo !== 'MATA_MATA');
  const faseGrupos = fases.find((fase) => fase.tipo === 'GRUPOS');
  const faseMataMata = fases.find((fase) => fase.tipo === 'MATA_MATA');
  return {
    ...atuais,
    turnos:
      faseClassificatoria?.turnos ??
      (faseClassificatoria?.quantidadeTurnos === 2
        ? 'TURNO_E_RETORNO'
        : faseClassificatoria?.quantidadeTurnos === 1
          ? 'TURNO_UNICO'
          : atuais.turnos),
    quantidadeGrupos:
      faseGrupos?.quantidadeGrupos ??
      (faseGrupos?.grupos.length
        ? faseGrupos.grupos.length
        : atuais.quantidadeGrupos),
    classificadosPorGrupo:
      faseGrupos?.classificadosPorGrupo ?? atuais.classificadosPorGrupo,
    numeroPartidasConfronto:
      faseMataMata?.numeroPartidasConfronto === 2
        ? 2
        : faseMataMata?.numeroPartidasConfronto === 1
          ? 1
          : atuais.numeroPartidasConfronto,
    pontosVitoria:
      faseClassificatoria?.pontosVitoria ?? atuais.pontosVitoria ?? 3,
    pontosEmpate: faseClassificatoria?.pontosEmpate ?? atuais.pontosEmpate ?? 1,
    pontosDerrota:
      faseClassificatoria?.pontosDerrota ?? atuais.pontosDerrota ?? 0,
    permiteProrrogacao:
      faseMataMata?.permiteProrrogacao ?? atuais.permiteProrrogacao ?? true,
    permitePenaltis:
      faseMataMata?.permitePenaltis ?? atuais.permitePenaltis ?? true,
    golDeOuro: faseMataMata?.golDeOuro ?? atuais.golDeOuro ?? false,
  };
}

export function TelaChaveamento({
  campeonatoId,
  incorporada = false,
}: {
  campeonatoId: string;
  incorporada?: boolean;
}) {
  const modoAplicacao = useModoAplicacao();
  const { hydrated, session, executarAutenticado } = useSessao();
  const experienciaDemonstrativa =
    session?.prototipo || modoAplicacao === 'hibrido';
  const campeonatosApi = useCampeonatosApi();
  const [campeonato, setCampeonato] =
    useState<DetalheAdministrativoCampeonato | null>(null);
  const [fasesPersistidas, setFasesPersistidas] =
    useState<FasesPersistidasCampeonato | null>(null);
  const [distribuicao, setDistribuicao] =
    useState<DistribuicaoCampeonato | null>(null);
  const [estruturaPersistida, setEstruturaPersistida] =
    useState<EstruturaMaterializadaCampeonato | null>(null);
  const [formato, setFormato] = useState<FormatoCampeonato>('PONTOS_CORRIDOS');
  const [opcoes, setOpcoes] = useState<OpcoesEstruturaCampeonato>({
    turnos: 'TURNO_UNICO',
    quantidadeGrupos: 2,
    classificadosPorGrupo: 2,
    numeroPartidasConfronto: 1,
  });
  const [modo, setModo] = useState<'AUTOMATICA' | 'MANUAL'>('AUTOMATICA');
  const [participantes, setParticipantes] = useState<
    PaginaTimesParticipantes['itens']
  >([]);
  const [ordemManual, setOrdemManual] = useState<string[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [editorFasesAberto, setEditorFasesAberto] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [faseDesempateId, setFaseDesempateId] = useState('');
  const [criteriosOrdenados, setCriteriosOrdenados] = useState<
    Array<Exclude<CriterioDesempate, 'ORDEM_INSCRICAO'>>
  >(criteriosDesempateConfiguraveisPadrao);
  const [criteriosAtivos, setCriteriosAtivos] = useState<
    Set<Exclude<CriterioDesempate, 'ORDEM_INSCRICAO'>>
  >(() => new Set(criteriosDesempateConfiguraveisPadrao));
  const [salvandoCriterios, setSalvandoCriterios] = useState(false);
  const chavesEtapas = useRef<
    Partial<Record<'distribuicao' | 'pontosCorridos' | 'mataMata', string>>
  >({});
  const identidadeSessao = `${campeonatoId}:${session?.sessionId ?? ''}:${session?.account.id ?? ''}`;
  const identidadeSessaoAtual = useRef(identidadeSessao);
  useLayoutEffect(() => {
    identidadeSessaoAtual.current = identidadeSessao;
  }, [identidadeSessao]);

  useEffect(() => {
    if (!hydrated) return;
    let ativo = true;
    void Promise.resolve().then(() => {
      if (!ativo) return;
      setCampeonato(null);
      setFasesPersistidas(null);
      setDistribuicao(null);
      setEstruturaPersistida(null);
      setParticipantes([]);
      setEditorFasesAberto(true);
      setFeedback('');
      setCarregando(true);
    });
    chavesEtapas.current = {};
    Promise.all([
      (async () => {
        const primeira = await executarAutenticado((token) =>
          campeonatosApi.listarTimesParticipantes(
            campeonatoId,
            token,
            1,
            TAMANHO_PAGINA,
          ),
        );
        const itens = [...primeira.itens];
        for (let pagina = 2; pagina <= primeira.totalPaginas; pagina += 1) {
          const proxima = await executarAutenticado((token) =>
            campeonatosApi.listarTimesParticipantes(
              campeonatoId,
              token,
              pagina,
              TAMANHO_PAGINA,
            ),
          );
          itens.push(...proxima.itens);
        }
        return itens;
      })(),
      executarAutenticado((token) =>
        campeonatosApi.consultarAdministracao(campeonatoId, token),
      ),
      executarAutenticado((token) =>
        campeonatosApi.consultarFases(campeonatoId, token),
      ),
      executarAutenticado((token) =>
        campeonatosApi.consultarDistribuicao(campeonatoId, token),
      ),
      executarAutenticado((token) =>
        campeonatosApi.consultarEstrutura(campeonatoId, token),
      ),
    ])
      .then(
        ([times, detalhe, fasesSalvas, distribuicaoSalva, estruturaSalva]) => {
          if (!ativo) return;
          setParticipantes(times);
          setOrdemManual(times.map((time) => time.timeId));
          setCampeonato(detalhe);
          setFormato(formatoCanonico(detalhe.formato));
          setFasesPersistidas(fasesSalvas);
          setEditorFasesAberto(
            fasesSalvas.fases.length === 0 ||
              fasesComParametrosCompletos(fasesSalvas.fases) ||
              Boolean(experienciaDemonstrativa),
          );
          if (fasesSalvas.fases.length > 0) {
            setOpcoes((atuais) =>
              extrairOpcoesDasFases(fasesSalvas.fases, atuais),
            );
            const primeiraClassificatoria = fasesSalvas.fases.find(
              (item) =>
                item.tipo === 'PONTOS_CORRIDOS' || item.tipo === 'GRUPOS',
            );
            setFaseDesempateId(primeiraClassificatoria?.faseId ?? '');
            if (primeiraClassificatoria?.criteriosDesempate?.length) {
              const configuraveis =
                primeiraClassificatoria.criteriosDesempate.filter(
                  (
                    item,
                  ): item is Exclude<CriterioDesempate, 'ORDEM_INSCRICAO'> =>
                    item !== 'ORDEM_INSCRICAO' &&
                    criteriosDesempateConfiguraveisPadrao.includes(item),
                );
              const ativos = new Set(configuraveis);
              setCriteriosAtivos(ativos);
              setCriteriosOrdenados([
                ...configuraveis,
                ...criteriosDesempateConfiguraveisPadrao.filter(
                  (item) => !ativos.has(item),
                ),
              ]);
            }
          }
          setDistribuicao(distribuicaoSalva);
          setEstruturaPersistida(estruturaSalva);
        },
      )
      .catch(
        () =>
          ativo &&
          setFeedback('Não foi possível carregar a estrutura persistida.'),
      )
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
    // A identidade do Campeonato dirige a recuperação das projeções.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campeonatoId, hydrated, session?.sessionId, session?.account.id]);

  const fases = useMemo(
    () => criarFasesPadrao(formato, opcoes),
    [formato, opcoes],
  );

  if (!hydrated || carregando)
    return <p role="status">Carregando estrutura...</p>;
  if (!campeonato) return <h1>Sem acesso administrativo</h1>;

  const estado = campeonato.status;
  const configuravel = estado === 'EM_INSCRICOES';
  const aguardandoGeracao = estado === 'AGUARDANDO_SORTEIO';
  const gerado = Boolean(
    estruturaPersistida &&
    (formato === 'MATA_MATA' ||
      estruturaPersistida.pontosCorridos.length > 0) &&
    (formato === 'PONTOS_CORRIDOS' || estruturaPersistida.mataMata.length > 0),
  );
  const responsavel = campeonato.autoridade.funcao === 'RESPONSAVEL';
  const podeConfigurar =
    campeonato.autoridade.permissoes.includes('CONFIGURAR_ESTRUTURA') &&
    (responsavel ||
      campeonato.operacoesPermitidas.includes('CONFIGURAR_ESTRUTURA'));
  const podeGerar =
    campeonato.autoridade.permissoes.includes('CONFIGURAR_ESTRUTURA') &&
    (responsavel || campeonato.operacoesPermitidas.includes('GERAR_ESTRUTURA'));
  const parametrosPersistidosIncompletos = Boolean(
    fasesPersistidas?.fases.length &&
    !fasesComParametrosCompletos(fasesPersistidas.fases),
  );
  const fasesClassificatorias = (fasesPersistidas?.fases ?? []).filter(
    (fase) => fase.tipo === 'PONTOS_CORRIDOS' || fase.tipo === 'GRUPOS',
  );

  return (
    <>
      {!incorporada ? (
        <CabecalhoPagina
          title={`Estrutura · ${campeonato.nome}`}
          subtitle="Fases, distribuição e confrontos da competição"
        />
      ) : (
        <div className="mb-6">
          <h2 className="font-display text-2xl font-semibold">Estrutura</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure as fases antes de finalizar as inscrições; depois
            distribua os Times e gere todos os confrontos.
          </p>
          {!responsavel ? (
            <p
              role="note"
              className="mt-3 border-l-4 border-warning bg-card px-3 py-2 text-sm text-muted-foreground"
            >
              Somente o organizador responsável pode configurar a estrutura de
              fases e gerar o chaveamento.
            </p>
          ) : null}
        </div>
      )}

      <section aria-labelledby="participantes-estrutura" className="mb-7">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
          <div>
            <h3
              id="participantes-estrutura"
              className="font-display text-xl font-semibold"
            >
              Participantes da estrutura
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {carregando
                ? 'Carregando Times confirmados...'
                : `${participantes.length} Times confirmados`}
            </p>
          </div>
          <span className="text-sm font-semibold text-green-dark">
            {rotulosFormato[formato]}
          </span>
        </div>
        {participantes.length ? (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {participantes.map((time) => (
              <Card key={time.timeId} className="p-3">
                <p className="font-display text-sm font-semibold">
                  {time.nome}
                </p>
                <p className="text-xs text-muted-foreground">
                  {time.sigla} · {time.ordemInscricao}º inscrito
                </p>
              </Card>
            ))}
          </div>
        ) : null}
      </section>

      {fasesPersistidas?.fases.length ? (
        <section aria-labelledby="estrutura-persistida" className="mb-7">
          <h3
            id="estrutura-persistida"
            className="font-display text-xl font-semibold"
          >
            Estrutura persistida
          </h3>
          <div className="mt-3 divide-y divide-border border-y border-border">
            {fasesPersistidas.fases.map((fase) => (
              <div key={fase.faseId} className="py-4">
                <p className="font-semibold">
                  Fase {fase.ordem} · {fase.nome}
                </p>
                <p className="text-sm text-muted-foreground">
                  {rotulosTipoFase[fase.tipo]} ·{' '}
                  {rotulosStatusMaterializacao[fase.statusMaterializacao]}
                </p>
                {fase.grupos.length ? (
                  <p className="mt-1 text-sm">
                    {fase.grupos.map((grupo) => grupo.nome).join(' · ')}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {distribuicao?.estado === 'EXECUTADA'
              ? `Distribuição ${distribuicao.modo === 'AUTOMATICA' ? 'automática' : 'manual'} confirmada.`
              : 'Distribuição ainda não executada.'}
          </p>
          {estruturaPersistida?.mataMata.length ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {estruturaPersistida.mataMata.map((confronto) => {
                const timeA = participantes.find(
                  (time) => time.timeId === confronto.timeAId,
                );
                const timeB = participantes.find(
                  (time) => time.timeId === confronto.timeBId,
                );
                return (
                  <Card key={confronto.confrontoId} className="p-4">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Rodada {confronto.rodada} · Confronto {confronto.ordem}
                    </p>
                    <p className="mt-2 font-display text-lg font-semibold">
                      {timeA?.nome ?? 'A definir'} ×{' '}
                      {timeB?.nome ?? 'A definir'}
                    </p>
                    {confronto.tipo === 'BYE' ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Avanço automático por chave incompleta
                      </p>
                    ) : null}
                  </Card>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : null}

      {configuravel &&
      podeConfigurar &&
      editorFasesAberto &&
      (!parametrosPersistidosIncompletos || experienciaDemonstrativa) ? (
        <section aria-labelledby="configuracao-fases" className="space-y-6">
          <div>
            <h3
              id="configuracao-fases"
              className="font-display text-xl font-semibold"
            >
              Formato e fases
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              A alteração substitui integralmente a configuração anterior.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Formato da competição
              <select
                className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                value={formato}
                onChange={(event) =>
                  setFormato(event.target.value as FormatoCampeonato)
                }
              >
                {Object.entries(rotulosFormato).map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </label>

            {formato !== 'MATA_MATA' ? (
              <label className="text-sm font-semibold">
                Turnos
                <select
                  className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                  value={opcoes.turnos}
                  onChange={(event) =>
                    setOpcoes((atual) => ({
                      ...atual,
                      turnos: event.target
                        .value as OpcoesEstruturaCampeonato['turnos'],
                    }))
                  }
                >
                  <option value="TURNO_UNICO">Turno único</option>
                  <option value="TURNO_E_RETORNO">Turno e returno</option>
                </select>
              </label>
            ) : null}

            {formato === 'GRUPOS_E_MATA_MATA' ? (
              <>
                <label className="text-sm font-semibold">
                  Quantidade de grupos
                  <input
                    className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                    type="number"
                    min={1}
                    value={opcoes.quantidadeGrupos}
                    onChange={(event) =>
                      setOpcoes((atual) => ({
                        ...atual,
                        quantidadeGrupos: Number(event.target.value),
                      }))
                    }
                  />
                </label>
                <label className="text-sm font-semibold">
                  Classificados por grupo
                  <input
                    className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                    type="number"
                    min={1}
                    max={2}
                    value={opcoes.classificadosPorGrupo}
                    onChange={(event) =>
                      setOpcoes((atual) => ({
                        ...atual,
                        classificadosPorGrupo: Number(event.target.value),
                      }))
                    }
                  />
                </label>
              </>
            ) : null}

            {formato !== 'PONTOS_CORRIDOS' ? (
              <label className="text-sm font-semibold">
                Partidas por confronto eliminatório
                <select
                  className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                  value={opcoes.numeroPartidasConfronto}
                  onChange={(event) =>
                    setOpcoes((atual) => ({
                      ...atual,
                      numeroPartidasConfronto: Number(event.target.value) as
                        1 | 2,
                    }))
                  }
                >
                  <option value={1}>Jogo único</option>
                  <option value={2}>Ida e volta</option>
                </select>
              </label>
            ) : null}
          </div>

          <div className="border-t border-border pt-5">
            <h4 className="font-display text-lg font-semibold">
              Prévia das fases
            </h4>
            <ol className="mt-3 space-y-2">
              {fases.map((fase) => (
                <li
                  key={`${fase.ordem}-${fase.tipo}`}
                  className="border-l-4 border-green-mid pl-4"
                >
                  <p className="font-semibold">
                    Fase {fase.ordem} · {fase.nome}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {fase.tipo === 'GRUPOS'
                      ? `${fase.quantidadeGrupos} grupos · ${fase.classificadosPorGrupo} classificados por grupo`
                      : fase.tipo === 'MATA_MATA'
                        ? `${fase.numeroPartidasConfronto} partida(s) por confronto`
                        : fase.turnos === 'TURNO_E_RETORNO'
                          ? 'Turno e returno'
                          : 'Turno único'}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <Button
            variant="campo"
            disabled={salvando}
            onClick={async () => {
              const identidadeDaOperacao = identidadeSessao;
              setSalvando(true);
              setFeedback('');
              try {
                await executarAutenticado((accessToken) =>
                  campeonatosApi.selecionarEstruturaFases(
                    campeonatoId,
                    accessToken,
                    { formato, fases },
                  ),
                );
                if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                  return;
                setEditorFasesAberto(false);
                setFeedback('Estrutura de fases salva.');
                try {
                  const fasesAtualizadas = await executarAutenticado(
                    (accessToken) =>
                      campeonatosApi.consultarFases(campeonatoId, accessToken),
                  );
                  if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                    return;
                  setFasesPersistidas(fasesAtualizadas);
                  if (fasesAtualizadas.fases.length > 0) {
                    setOpcoes((atuais) =>
                      extrairOpcoesDasFases(fasesAtualizadas.fases, atuais),
                    );
                    const primeiraClassificatoria = fasesAtualizadas.fases.find(
                      (item) =>
                        item.tipo === 'PONTOS_CORRIDOS' ||
                        item.tipo === 'GRUPOS',
                    );
                    setFaseDesempateId(primeiraClassificatoria?.faseId ?? '');
                  }
                } catch {
                  if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                    setFeedback(
                      'Estrutura de fases salva, mas não foi possível atualizar a leitura.',
                    );
                  }
                }
              } catch {
                if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                  setFeedback('Não foi possível salvar a estrutura de fases.');
                }
              } finally {
                if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                  setSalvando(false);
                }
              }
            }}
          >
            {salvando ? 'Salvando estrutura...' : 'Salvar estrutura de fases'}
          </Button>
        </section>
      ) : null}

      {configuravel &&
      podeConfigurar &&
      !editorFasesAberto &&
      (!parametrosPersistidosIncompletos || experienciaDemonstrativa) ? (
        <Button
          variant="campoOutline"
          className="mb-7"
          onClick={() => setEditorFasesAberto(true)}
        >
          Reeditar estrutura de fases
        </Button>
      ) : null}

      {configuravel &&
      podeConfigurar &&
      parametrosPersistidosIncompletos &&
      !experienciaDemonstrativa ? (
        <Card className="mb-7 border-warning p-5">
          <h3 className="font-display text-lg font-semibold">
            Substituição bloqueada
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            A leitura persistida não contém todos os parâmetros necessários para
            reconstruir a configuração sem perda. A substituição integral fica
            bloqueada até a API publicar esses dados.
          </p>
        </Card>
      ) : null}

      {configuravel &&
      podeConfigurar &&
      fasesClassificatorias.length > 0 &&
      typeof campeonatosApi.configurarCriteriosDesempate === 'function' ? (
        <section
          aria-labelledby="criterios-desempate-estrutura"
          className="mb-7 border-t border-border pt-6"
        >
          <h3
            id="criterios-desempate-estrutura"
            className="font-display text-xl font-semibold"
          >
            Critérios de desempate
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Defina a ordem de desempate das fases classificatórias antes de
            validar a configuração. A ordem de inscrição permanece sempre por
            último.
          </p>
          <div className="mt-4 divide-y divide-border border-y border-border">
            {criteriosOrdenados.map((criterio, indice) => {
              const ativo = criteriosAtivos.has(criterio);
              return (
                <div
                  key={criterio}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={ativo}
                      onChange={(event) => {
                        setCriteriosAtivos((atual) => {
                          const proximo = new Set(atual);
                          if (event.target.checked) proximo.add(criterio);
                          else proximo.delete(criterio);
                          return proximo;
                        });
                      }}
                    />
                    {indice + 1}. {rotulosCriterioDesempate[criterio]}
                  </label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="campoOutline"
                      disabled={indice === 0}
                      onClick={() =>
                        setCriteriosOrdenados((atual) => {
                          const proximo = [...atual];
                          const [item] = proximo.splice(indice, 1);
                          if (!item) return atual;
                          proximo.splice(indice - 1, 0, item);
                          return proximo;
                        })
                      }
                    >
                      Subir
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="campoOutline"
                      disabled={indice === criteriosOrdenados.length - 1}
                      onClick={() =>
                        setCriteriosOrdenados((atual) => {
                          const proximo = [...atual];
                          const [item] = proximo.splice(indice, 1);
                          if (!item) return atual;
                          proximo.splice(indice + 1, 0, item);
                          return proximo;
                        })
                      }
                    >
                      Descer
                    </Button>
                  </div>
                </div>
              );
            })}
            <div className="flex items-center justify-between py-3 text-sm text-muted-foreground">
              <span>Último · {rotulosCriterioDesempate.ORDEM_INSCRICAO}</span>
            </div>
          </div>
          <Button
            className="mt-4"
            variant="campo"
            disabled={salvandoCriterios || !faseDesempateId}
            onClick={async () => {
              const identidadeDaOperacao = identidadeSessao;
              const selecionados: CriterioDesempate[] = [
                ...criteriosOrdenados.filter((item) =>
                  criteriosAtivos.has(item),
                ),
                'ORDEM_INSCRICAO',
              ];
              setSalvandoCriterios(true);
              setFeedback('');
              try {
                await executarAutenticado((token) =>
                  campeonatosApi.configurarCriteriosDesempate(
                    campeonatoId,
                    faseDesempateId,
                    token,
                    selecionados,
                  ),
                );
                if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                  setFeedback('Critérios de desempate salvos.');
                }
              } catch {
                if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                  setFeedback(
                    'Não foi possível salvar os critérios de desempate.',
                  );
                }
              } finally {
                if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                  setSalvandoCriterios(false);
                }
              }
            }}
          >
            {salvandoCriterios
              ? 'Salvando critérios...'
              : 'Salvar critérios de desempate'}
          </Button>
        </section>
      ) : null}

      {aguardandoGeracao && podeGerar ? (
        <section aria-labelledby="geracao-confrontos" className="space-y-5">
          <div>
            <h3
              id="geracao-confrontos"
              className="font-display text-xl font-semibold"
            >
              Sorteio do chaveamento
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              As inscrições estão encerradas. Escolha um modo integral para
              distribuir os Times e materializar os confrontos.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant={modo === 'AUTOMATICA' ? 'campo' : 'campoOutline'}
              disabled={gerado}
              onClick={() => setModo('AUTOMATICA')}
            >
              Sortear automaticamente
            </Button>
            <Button
              variant={modo === 'MANUAL' ? 'campo' : 'campoOutline'}
              disabled={gerado || formato !== 'MATA_MATA'}
              onClick={() => setModo('MANUAL')}
            >
              Definir manualmente
            </Button>
          </div>
          {modo === 'MANUAL' ? (
            <div className="space-y-2 border-y border-border py-4">
              <h4 className="font-display text-lg font-semibold">
                Ordem manual das sementes
              </h4>
              <p className="text-sm text-muted-foreground">
                Ajuste a ordem dos times. A primeira semente enfrenta a última.
              </p>
              {ordemManual.map((timeId, indice) => {
                const time = participantes.find(
                  (item) => item.timeId === timeId,
                );
                return (
                  <div
                    key={timeId}
                    className="flex items-center justify-between gap-3 border-b border-border/70 py-2"
                  >
                    <span className="text-sm font-semibold">
                      {indice + 1}. {time?.nome ?? 'Time'}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="campoOutline"
                        disabled={indice === 0}
                        onClick={() =>
                          setOrdemManual((atual) => {
                            const proxima = [...atual];
                            const [movido] = proxima.splice(indice, 1);
                            if (!movido) return atual;
                            proxima.splice(indice - 1, 0, movido);
                            return proxima;
                          })
                        }
                      >
                        Subir
                      </Button>
                      <Button
                        type="button"
                        variant="campoOutline"
                        disabled={indice === ordemManual.length - 1}
                        onClick={() =>
                          setOrdemManual((atual) => {
                            const proxima = [...atual];
                            const [movido] = proxima.splice(indice, 1);
                            if (!movido) return atual;
                            proxima.splice(indice + 1, 0, movido);
                            return proxima;
                          })
                        }
                      >
                        Descer
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
          <Button
            variant="campo"
            disabled={gerado || gerando || participantes.length < 2}
            onClick={async () => {
              const identidadeDaOperacao = identidadeSessao;
              setGerando(true);
              setFeedback('');
              try {
                await executarAutenticado(async (accessToken) => {
                  const distribuicaoAtual =
                    await campeonatosApi.consultarDistribuicao(
                      campeonatoId,
                      accessToken,
                    );
                  if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                    return;
                  if (distribuicaoAtual.estado !== 'EXECUTADA') {
                    chavesEtapas.current.distribuicao ??= crypto.randomUUID();
                    const faseId =
                      fasesPersistidas?.fases[0]?.faseId ??
                      `${campeonatoId}-fase-1`;
                    await campeonatosApi.distribuirTimes(
                      campeonatoId,
                      accessToken,
                      modo,
                      modo === 'MANUAL'
                        ? ordemManual.map((timeId, indice) => ({
                            timeId,
                            faseId,
                            grupoId: null,
                            posicao: indice + 1,
                            semente: indice + 1,
                          }))
                        : [],
                      chavesEtapas.current.distribuicao,
                    );
                    if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                      return;
                    delete chavesEtapas.current.distribuicao;
                  }

                  const estruturaAtual =
                    await campeonatosApi.consultarEstrutura(
                      campeonatoId,
                      accessToken,
                    );
                  if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                    return;
                  if (
                    formato !== 'MATA_MATA' &&
                    estruturaAtual.pontosCorridos.length === 0
                  ) {
                    chavesEtapas.current.pontosCorridos ??= crypto.randomUUID();
                    await campeonatosApi.materializarPontosCorridos(
                      campeonatoId,
                      accessToken,
                      'AUTOMATICA',
                      [],
                      chavesEtapas.current.pontosCorridos,
                    );
                    if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                      return;
                    delete chavesEtapas.current.pontosCorridos;
                  }
                  if (
                    formato !== 'PONTOS_CORRIDOS' &&
                    estruturaAtual.mataMata.length === 0
                  ) {
                    chavesEtapas.current.mataMata ??= crypto.randomUUID();
                    await campeonatosApi.materializarMataMata(
                      campeonatoId,
                      accessToken,
                      modo,
                      modo === 'MANUAL' ? ordemManual : [],
                      chavesEtapas.current.mataMata,
                    );
                    if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                      return;
                    delete chavesEtapas.current.mataMata;
                  }
                });
                if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                  return;
                setFeedback(
                  modo === 'AUTOMATICA'
                    ? 'Chaveamento sorteado e confrontos gerados.'
                    : 'Chaveamento manual confirmado.',
                );
                try {
                  const [distribuicaoAtualizada, estruturaAtualizada] =
                    await executarAutenticado((accessToken) =>
                      Promise.all([
                        campeonatosApi.consultarDistribuicao(
                          campeonatoId,
                          accessToken,
                        ),
                        campeonatosApi.consultarEstrutura(
                          campeonatoId,
                          accessToken,
                        ),
                      ]),
                    );
                  if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                    return;
                  setDistribuicao(distribuicaoAtualizada);
                  setEstruturaPersistida(estruturaAtualizada);
                } catch {
                  if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                    setFeedback(
                      'Distribuição e confrontos gerados, mas não foi possível atualizar a leitura.',
                    );
                  }
                }
              } catch {
                if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                  setFeedback('Não foi possível gerar a estrutura.');
                }
              } finally {
                if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                  setGerando(false);
                }
              }
            }}
          >
            {gerando
              ? 'Gerando estrutura...'
              : modo === 'AUTOMATICA'
                ? 'Sortear e gerar chaveamento'
                : 'Confirmar confrontos manuais'}
          </Button>
        </section>
      ) : null}

      {aguardandoGeracao && gerado ? (
        <Card className="mt-7 border-green-dark/25 p-5 sm:p-6">
          <p className="text-xs font-semibold tracking-[0.16em] text-green-dark uppercase">
            Próxima etapa
          </p>
          <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h3 className="font-display text-xl font-semibold">
                Chaveamento pronto para começar
              </h3>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
                Ao iniciar, o campeonato entra em andamento e as partidas
                sorteadas ficam disponíveis para operação e registro de
                resultados.
              </p>
            </div>
            <Button
              variant="campo"
              disabled={iniciando}
              onClick={async () => {
                const identidadeDaOperacao = identidadeSessao;
                setIniciando(true);
                setFeedback('');
                try {
                  await executarAutenticado((accessToken) =>
                    campeonatosApi.iniciarCampeonato(campeonatoId, accessToken),
                  );
                  if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                    return;
                  const detalheAtualizado = await executarAutenticado(
                    (accessToken) =>
                      campeonatosApi.consultarAdministracao(
                        campeonatoId,
                        accessToken,
                      ),
                  );
                  if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                    return;
                  setCampeonato(detalheAtualizado);
                  setFeedback('Campeonato iniciado.');
                } catch {
                  if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                    setFeedback('Não foi possível iniciar o campeonato.');
                  }
                } finally {
                  if (identidadeSessaoAtual.current === identidadeDaOperacao) {
                    setIniciando(false);
                  }
                }
              }}
            >
              {iniciando ? 'Iniciando...' : 'Iniciar campeonato'}
            </Button>
          </div>
        </Card>
      ) : null}

      {!configuravel && !aguardandoGeracao ? (
        <Card className="p-5">
          <h3 className="font-display text-lg font-semibold">
            Estrutura confirmada
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            O formato e as fases estão bloqueados neste estado do Campeonato.
          </p>
        </Card>
      ) : null}

      {feedback === 'Campeonato iniciado.' ? (
        <BannerCelebracaoCampo
          tipo="campeonato"
          titulo={feedback}
          descricao="A bola vai rolar: as partidas já podem receber súmulas e resultados."
          className="mt-5"
        />
      ) : feedback ? (
        <p role="status" className="mt-5 text-sm font-semibold text-green-dark">
          {feedback}
        </p>
      ) : null}
    </>
  );
}
