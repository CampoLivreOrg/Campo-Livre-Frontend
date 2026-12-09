'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import { useSessao } from '@/hooks/use-sessao';
import { TelaChaveamento } from '@/screens/organizador/chaveamento';
import { TelaGerenciarPartidas } from '@/screens/organizador/gerenciar-partidas';
import { TelaGerenciarTimes } from '@/screens/organizador/gerenciar-times';
import type {
  ConfiguracaoRegulamento,
  CriterioDesempate,
  DetalheAdministrativoCampeonato,
  FasesPersistidasCampeonato,
  OrganizadorCampeonato,
  UsuarioElegivelOrganizador,
} from '@/types/api/campeonatos';
import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/utils/classes';

export type SecaoCampeonato =
  | 'geral'
  | 'regulamento'
  | 'participantes'
  | 'estrutura'
  | 'partidas'
  | 'equipe';

const secoes: Array<{ valor: SecaoCampeonato; rotulo: string }> = [
  { valor: 'geral', rotulo: 'Geral' },
  { valor: 'regulamento', rotulo: 'Regulamento' },
  { valor: 'participantes', rotulo: 'Participantes' },
  { valor: 'estrutura', rotulo: 'Estrutura' },
  { valor: 'partidas', rotulo: 'Partidas' },
  { valor: 'equipe', rotulo: 'Equipe organizadora' },
];

const estadoLabel: Record<DetalheAdministrativoCampeonato['status'], string> = {
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};

const formatoLabel: Record<DetalheAdministrativoCampeonato['formato'], string> =
  {
    PONTOS_CORRIDOS: 'Pontos corridos',
    MATA_MATA: 'Mata-mata',
    GRUPOS_E_MATA_MATA: 'Grupos e mata-mata',
  };

const rotulosCriterioDesempate: Record<CriterioDesempate, string> = {
  PONTOS: 'Pontos',
  VITORIAS: 'Vitórias',
  SALDO_GOLS: 'Saldo de gols',
  GOLS_PRO: 'Gols pró',
  CONFRONTO_DIRETO: 'Confronto direto',
  ORDEM_INSCRICAO: 'Ordem de inscrição (fixo por último)',
};

const criteriosConfiguraveisPadrao: Exclude<
  CriterioDesempate,
  'ORDEM_INSCRICAO'
>[] = ['PONTOS', 'VITORIAS', 'SALDO_GOLS', 'GOLS_PRO', 'CONFRONTO_DIRETO'];

const TAMANHO_PAGINA = 100;

export function TelaVisaoGeralCampeonato({
  campeonatoId,
  secaoAtiva = 'geral',
}: {
  campeonatoId: string;
  secaoAtiva?: SecaoCampeonato;
}) {
  const { hydrated, session, executarAutenticado } = useSessao();
  const api = useCampeonatosApi();
  const municipiosApi = useMunicipiosApi();
  const [campeonato, setCampeonato] =
    useState<DetalheAdministrativoCampeonato | null>(null);
  const [municipiosPorId, setMunicipiosPorId] = useState<
    Record<string, string>
  >({});
  const [fasesPersistidas, setFasesPersistidas] = useState<
    FasesPersistidasCampeonato['fases']
  >([]);
  const [faseDesempateId, setFaseDesempateId] = useState('');
  const [criteriosOrdenados, setCriteriosOrdenados] = useState<
    Array<Exclude<CriterioDesempate, 'ORDEM_INSCRICAO'>>
  >(criteriosConfiguraveisPadrao);
  const [criteriosAtivos, setCriteriosAtivos] = useState<
    Set<Exclude<CriterioDesempate, 'ORDEM_INSCRICAO'>>
  >(() => new Set(criteriosConfiguraveisPadrao));
  const [salvandoCriterios, setSalvandoCriterios] = useState(false);
  const [organizadores, setOrganizadores] = useState<OrganizadorCampeonato[]>(
    [],
  );
  const [candidato, setCandidato] = useState<UsuarioElegivelOrganizador | null>(
    null,
  );
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [inicio, setInicio] = useState('');
  const [feedback, setFeedback] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [confirmacaoEncerramento, setConfirmacaoEncerramento] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  const [regulamento, setRegulamento] = useState('');
  const [limiteAtletas, setLimiteAtletas] = useState(25);
  const [permiteWo, setPermiteWo] = useState(true);
  const [placarWoMandante, setPlacarWoMandante] = useState(3);
  const [placarWoVisitante, setPlacarWoVisitante] = useState(0);
  const [criterioBye, setCriterioBye] =
    useState<ConfiguracaoRegulamento['criterioBye']>('ORDEM_INSCRICAO');
  const chaveFinalizacao = useRef<string | null>(null);
  const identidadeSessao = `${campeonatoId}:${session?.sessionId ?? ''}:${session?.account.id ?? ''}`;
  const identidadeSessaoAtual = useRef(identidadeSessao);
  useLayoutEffect(() => {
    identidadeSessaoAtual.current = identidadeSessao;
  }, [identidadeSessao]);

  function aplicarDetalhe(detalhe: DetalheAdministrativoCampeonato) {
    setCampeonato(detalhe);
    setNome(detalhe.nome);
    setInicio(detalhe.inicioPrevistoEm);
    const configuracao = detalhe.configuracao;
    setRegulamento(
      configuracao.regulamentoTexto ?? detalhe.regulamentoTexto ?? '',
    );
    setLimiteAtletas(configuracao.limiteAtletasPorTime ?? 25);
    setPermiteWo(configuracao.permiteWo ?? true);
    setPlacarWoMandante(configuracao.placarWoMandante ?? 3);
    setPlacarWoVisitante(configuracao.placarWoVisitante ?? 0);
    setCriterioBye(configuracao.criterioBye ?? 'ORDEM_INSCRICAO');
  }

  function hidratarCriteriosFase(
    fase: FasesPersistidasCampeonato['fases'][number] | undefined,
  ) {
    if (fase?.criteriosDesempate && fase.criteriosDesempate.length > 0) {
      const configuraveis = fase.criteriosDesempate.filter(
        (item): item is Exclude<CriterioDesempate, 'ORDEM_INSCRICAO'> =>
          item !== 'ORDEM_INSCRICAO' &&
          criteriosConfiguraveisPadrao.includes(item),
      );
      const ativos = new Set(configuraveis);
      setCriteriosAtivos(ativos);
      setCriteriosOrdenados([
        ...configuraveis,
        ...criteriosConfiguraveisPadrao.filter((item) => !ativos.has(item)),
      ]);
      return;
    }
    setCriteriosOrdenados([...criteriosConfiguraveisPadrao]);
    setCriteriosAtivos(new Set(criteriosConfiguraveisPadrao));
  }

  async function carregarDetalhe(identidadeEsperada = identidadeSessao) {
    const detalhe = await executarAutenticado((token) =>
      api.consultarAdministracao(campeonatoId, token),
    );
    if (identidadeSessaoAtual.current !== identidadeEsperada) return null;
    aplicarDetalhe(detalhe);
    return detalhe;
  }

  async function carregarEquipe(identidadeEsperada = identidadeSessao) {
    const itens = await executarAutenticado(async (token) => {
      const primeira = await api.listarOrganizadores(
        campeonatoId,
        token,
        1,
        TAMANHO_PAGINA,
        'ATIVO',
      );
      const todos = [...primeira.itens];
      for (let pagina = 2; pagina <= primeira.totalPaginas; pagina += 1) {
        const proxima = await api.listarOrganizadores(
          campeonatoId,
          token,
          pagina,
          TAMANHO_PAGINA,
          'ATIVO',
        );
        todos.push(...proxima.itens);
      }
      return todos;
    });
    if (identidadeSessaoAtual.current !== identidadeEsperada) return false;
    setOrganizadores(itens);
    return true;
  }

  useEffect(() => {
    if (!hydrated) return;
    let ativo = true;
    void Promise.resolve().then(() => {
      if (!ativo) return;
      setCampeonato(null);
      setOrganizadores([]);
      setCandidato(null);
      setErro('');
      setFeedback('');
      setCarregando(true);
    });
    chaveFinalizacao.current = null;
    const detalhePromise = executarAutenticado((token) =>
      api.consultarAdministracao(campeonatoId, token),
    );
    const equipePromise =
      secaoAtiva === 'equipe'
        ? executarAutenticado(async (token) => {
            const primeira = await api.listarOrganizadores(
              campeonatoId,
              token,
              1,
              TAMANHO_PAGINA,
              'ATIVO',
            );
            const itens = [...primeira.itens];
            for (let pagina = 2; pagina <= primeira.totalPaginas; pagina += 1) {
              const proxima = await api.listarOrganizadores(
                campeonatoId,
                token,
                pagina,
                TAMANHO_PAGINA,
                'ATIVO',
              );
              itens.push(...proxima.itens);
            }
            return itens;
          })
        : Promise.resolve(null);

    const municipiosPromise = municipiosApi
      .listarMunicipios({ pagina: 1, tamanho: 100 })
      .then((pagina) => {
        const mapa: Record<string, string> = {};
        for (const item of pagina.itens) {
          mapa[item.id] = `${item.nome}/${item.uf}`;
        }
        return mapa;
      })
      .catch(() => ({}) as Record<string, string>);

    const fasesPromise =
      secaoAtiva === 'regulamento' && typeof api.consultarFases === 'function'
        ? executarAutenticado((token) =>
            api.consultarFases(campeonatoId, token),
          )
            .then((resultado) => resultado.fases)
            .catch(() => [] as FasesPersistidasCampeonato['fases'])
        : Promise.resolve(null);

    Promise.all([
      detalhePromise,
      equipePromise,
      municipiosPromise,
      fasesPromise,
    ])
      .then(([detalhe, equipe, mapaMunicipios, fases]) => {
        if (!ativo) return;
        aplicarDetalhe(detalhe);
        setMunicipiosPorId(mapaMunicipios);
        if (equipe) setOrganizadores(equipe);
        if (fases) {
          setFasesPersistidas(fases);
          const primeiraElegivel = fases.find(
            (item) => item.tipo === 'PONTOS_CORRIDOS' || item.tipo === 'GRUPOS',
          );
          setFaseDesempateId(primeiraElegivel?.faseId ?? '');
          hidratarCriteriosFase(primeiraElegivel);
        }
      })
      .catch(() => {
        if (ativo)
          setErro('Não foi possível carregar o workspace administrativo.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
    // O provider e a sessão autenticada são estáveis entre carregamentos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    campeonatoId,
    hydrated,
    secaoAtiva,
    session?.sessionId,
    session?.account.id,
  ]);

  if (!hydrated || carregando)
    return <p role="status">Carregando campeonato...</p>;
  if (erro || !campeonato) {
    return (
      <Card role="alert" className="p-6">
        <h1 className="font-display text-2xl font-semibold">
          Sem acesso administrativo
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {erro || 'A conta não possui vínculo ativo com este Campeonato.'}
        </p>
        <Button asChild variant="campoOutline" className="mt-4">
          <Link href={`/campeonatos/${campeonatoId}`}>Ver página pública</Link>
        </Button>
      </Card>
    );
  }

  const responsavel = campeonato.autoridade.funcao === 'RESPONSAVEL';
  const pode = (operacao: string) =>
    campeonato.operacoesPermitidas.includes(operacao);
  const podeExecutarAcaoGeral = (operacao: string) =>
    pode(operacao) && campeonato.autoridade.permissoes.includes('EDITAR_DADOS');
  const podeConfigurarEstrutura =
    campeonato.status === 'EM_INSCRICOES' &&
    campeonato.autoridade.permissoes.includes('CONFIGURAR_ESTRUTURA') &&
    (responsavel || pode('CONFIGURAR_ESTRUTURA'));
  const fasesComDesempate = fasesPersistidas.filter(
    (fase) => fase.tipo === 'PONTOS_CORRIDOS' || fase.tipo === 'GRUPOS',
  );

  return (
    <>
      <CabecalhoPagina
        title={campeonato.nome}
        subtitle={`${formatoLabel[campeonato.formato]} · ${campeonato.contexto === 'PREFEITURA' ? 'Prefeitura' : 'Contexto pessoal'}`}
        actions={
          <Button asChild variant="campoOutline">
            <Link href={`/campeonatos/${campeonatoId}`}>
              Visualizar página pública
            </Link>
          </Button>
        }
      />
      <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
        <span className="font-semibold text-green-dark">
          {estadoLabel[campeonato.status]}
        </span>
        <span className="text-muted-foreground">
          {responsavel ? 'Você é o responsável' : 'Você atua como organizador'}
        </span>
        <span className="text-muted-foreground">
          Configuração v{campeonato.configuracao.versao}
        </span>
      </div>

      <nav
        aria-label="Seções do campeonato"
        className="mb-7 overflow-x-auto border-b border-border"
      >
        <div role="tablist" className="flex min-w-max gap-6 px-1">
          {secoes.map((secao) => (
            <Link
              key={secao.valor}
              role="tab"
              aria-selected={secao.valor === secaoAtiva}
              href={`/organizador/campeonato/${campeonatoId}?secao=${secao.valor}`}
              className={cn(
                'relative flex min-h-11 items-center border-b-2 px-1 text-sm font-semibold',
                secao.valor === secaoAtiva
                  ? 'border-green-mid text-green-dark'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {secao.rotulo}
              {secao.valor === 'regulamento' &&
              campeonato.configuracao.pendencias.some((item) =>
                item.includes('REGULAMENTO'),
              ) ? (
                <span
                  className="ml-2 text-xs"
                  aria-label="Regulamento pendente"
                >
                  1
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      </nav>

      {secaoAtiva === 'geral' ? (
        <section
          aria-labelledby="dados-campeonato"
          className="max-w-4xl space-y-6"
        >
          <div>
            <h2
              id="dados-campeonato"
              className="font-display text-2xl font-semibold"
            >
              Dados do campeonato
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Dados recuperados da projeção administrativa vigente.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Nome do campeonato
              <Input
                className="mt-2"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
            </label>
            <label className="text-sm font-semibold">
              Município
              <Input
                className="mt-2"
                value={
                  municipiosPorId[campeonato.municipioId] ??
                  'Município não identificado'
                }
                readOnly
              />
            </label>
            <label className="text-sm font-semibold">
              Formato
              <Input
                className="mt-2"
                value={formatoLabel[campeonato.formato]}
                readOnly
              />
            </label>
            <label className="text-sm font-semibold">
              Início previsto
              <Input
                type="date"
                className="mt-2"
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
              />
            </label>
          </div>
          {podeExecutarAcaoGeral('ATUALIZAR') ? (
            <Button
              variant="campo"
              disabled={salvando || !nome.trim()}
              onClick={async () => {
                const identidadeDaOperacao = identidadeSessao;
                setSalvando(true);
                try {
                  await executarAutenticado((token) =>
                    api.atualizarCampeonato(campeonatoId, token, {
                      nome: nome.trim(),
                      descricao: campeonato.descricao,
                      inicioPrevistoEm: inicio,
                      fimPrevistoEm: campeonato.fimPrevistoEm,
                    }),
                  );
                  if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                    return;
                  setFeedback('Dados do Campeonato atualizados.');
                  try {
                    await carregarDetalhe(identidadeDaOperacao);
                  } catch {
                    if (identidadeSessaoAtual.current === identidadeDaOperacao)
                      setFeedback(
                        'Dados atualizados, mas não foi possível atualizar a leitura.',
                      );
                  }
                } catch {
                  if (identidadeSessaoAtual.current === identidadeDaOperacao)
                    setFeedback('Não foi possível atualizar os dados.');
                } finally {
                  if (identidadeSessaoAtual.current === identidadeDaOperacao)
                    setSalvando(false);
                }
              }}
            >
              Salvar alterações
            </Button>
          ) : null}
          <Card className="p-5">
            <h3 className="font-display text-lg font-semibold">
              Validação da configuração
            </h3>
            {campeonato.configuracao.pendencias.length ? (
              <ul className="mt-3 list-disc pl-5 text-sm text-muted-foreground">
                {campeonato.configuracao.pendencias.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-green-dark">
                Sem pendências publicadas.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {podeExecutarAcaoGeral('VALIDAR_CONFIGURACAO') ? (
                <Button
                  variant="campoOutline"
                  onClick={async () => {
                    const identidadeDaOperacao = identidadeSessao;
                    try {
                      const resultado = await executarAutenticado((token) =>
                        api.validarConfiguracao(campeonatoId, token),
                      );
                      if (
                        identidadeSessaoAtual.current !== identidadeDaOperacao
                      )
                        return;
                      setFeedback(
                        resultado.valido
                          ? 'Configuração validada.'
                          : resultado.erros
                              .map((item) => item.mensagem)
                              .join(' · '),
                      );
                      try {
                        await carregarDetalhe(identidadeDaOperacao);
                      } catch {
                        if (
                          identidadeSessaoAtual.current === identidadeDaOperacao
                        )
                          setFeedback(
                            'Configuração validada, mas não foi possível atualizar a leitura.',
                          );
                      }
                    } catch {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
                        setFeedback('Não foi possível validar a configuração.');
                    }
                  }}
                >
                  Validar campeonato
                </Button>
              ) : null}
              {podeExecutarAcaoGeral('FINALIZAR_INSCRICOES') ? (
                <Button
                  variant="campo"
                  onClick={async () => {
                    const identidadeDaOperacao = identidadeSessao;
                    chaveFinalizacao.current ??= crypto.randomUUID();
                    try {
                      await executarAutenticado((token) =>
                        api.finalizarInscricoes(
                          campeonatoId,
                          token,
                          chaveFinalizacao.current!,
                        ),
                      );
                      if (
                        identidadeSessaoAtual.current !== identidadeDaOperacao
                      )
                        return;
                      setFeedback('Inscrições finalizadas.');
                      try {
                        const detalheAtualizado =
                          await carregarDetalhe(identidadeDaOperacao);
                        if (detalheAtualizado) chaveFinalizacao.current = null;
                      } catch {
                        if (
                          identidadeSessaoAtual.current === identidadeDaOperacao
                        )
                          setFeedback(
                            'Inscrições finalizadas, mas não foi possível atualizar a leitura.',
                          );
                      }
                    } catch {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
                        setFeedback(
                          'Não foi possível finalizar as inscrições.',
                        );
                    }
                  }}
                >
                  Finalizar inscrições
                </Button>
              ) : null}
            </div>
          </Card>
          {responsavel && campeonato.status === 'EM_ANDAMENTO' ? (
            <Card className="border-warning p-5">
              <h3 className="font-display text-lg font-semibold">
                Encerramento do campeonato
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Encerre o campeonato quando todas as partidas oficiais tiverem
                sido concluídas. O histórico e os resultados finais permanecerão
                públicos.
              </p>
              <label className="mt-4 flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={confirmacaoEncerramento}
                  onChange={(event) =>
                    setConfirmacaoEncerramento(event.target.checked)
                  }
                />
                Confirmo o encerramento definitivo deste campeonato.
              </label>
              <Button
                className="mt-4"
                variant="campo"
                disabled={!confirmacaoEncerramento || encerrando}
                onClick={async () => {
                  const identidadeDaOperacao = identidadeSessao;
                  setEncerrando(true);
                  setFeedback('');
                  try {
                    await executarAutenticado((token) =>
                      api.encerrarCampeonato(campeonatoId, token),
                    );
                    if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                      return;
                    setConfirmacaoEncerramento(false);
                    setFeedback('Campeonato encerrado.');
                    try {
                      await carregarDetalhe(identidadeDaOperacao);
                    } catch {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
                        setFeedback(
                          'Campeonato encerrado, mas não foi possível atualizar a leitura.',
                        );
                    }
                  } catch {
                    if (identidadeSessaoAtual.current === identidadeDaOperacao)
                      setFeedback('Não foi possível encerrar o Campeonato.');
                  } finally {
                    if (identidadeSessaoAtual.current === identidadeDaOperacao)
                      setEncerrando(false);
                  }
                }}
              >
                {encerrando ? 'Encerrando...' : 'Encerrar campeonato'}
              </Button>
            </Card>
          ) : null}
          {responsavel && podeExecutarAcaoGeral('CANCELAR') ? (
            <details>
              <summary className="cursor-pointer font-semibold">
                Outras ações do campeonato
              </summary>
              <div className="mt-4 space-y-3">
                <Input
                  aria-label="Motivo do cancelamento"
                  value={motivoCancelamento}
                  onChange={(e) => setMotivoCancelamento(e.target.value)}
                  placeholder="Motivo obrigatório"
                />
                <Button
                  variant="campoOutline"
                  disabled={!motivoCancelamento.trim()}
                  onClick={async () => {
                    const identidadeDaOperacao = identidadeSessao;
                    try {
                      await executarAutenticado((token) =>
                        api.cancelarCampeonato(
                          campeonatoId,
                          token,
                          motivoCancelamento.trim(),
                        ),
                      );
                      if (
                        identidadeSessaoAtual.current !== identidadeDaOperacao
                      )
                        return;
                      setFeedback('Campeonato cancelado.');
                      try {
                        await carregarDetalhe(identidadeDaOperacao);
                      } catch {
                        if (
                          identidadeSessaoAtual.current === identidadeDaOperacao
                        )
                          setFeedback(
                            'Campeonato cancelado, mas não foi possível atualizar a leitura.',
                          );
                      }
                    } catch {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
                        setFeedback('Não foi possível cancelar o Campeonato.');
                    }
                  }}
                >
                  Confirmar cancelamento
                </Button>
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      {secaoAtiva === 'regulamento' ? (
        <section
          aria-labelledby="regulamento-campeonato"
          className="max-w-3xl space-y-8"
        >
          <div>
            <h2
              id="regulamento-campeonato"
              className="font-display text-2xl font-semibold"
            >
              Regulamento
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Defina as regras gerais e os parâmetros de WO e bye apresentados
              aos participantes.
            </p>
            <label className="mt-5 block text-sm font-semibold">
              Texto do regulamento
              <Textarea
                aria-label="Texto do regulamento"
                className="mt-2"
                value={regulamento}
                onChange={(event) => setRegulamento(event.target.value)}
                disabled={!podeConfigurarEstrutura}
                placeholder="Ex.: formato dos jogos, duração e regras disciplinares"
              />
            </label>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                Limite de atletas por time
                <Input
                  type="number"
                  min={7}
                  max={99}
                  className="mt-2"
                  value={limiteAtletas}
                  onChange={(event) =>
                    setLimiteAtletas(Number(event.target.value))
                  }
                  disabled={!podeConfigurarEstrutura}
                />
              </label>
              <label className="text-sm font-semibold">
                Critério de bye (chave incompleta)
                <select
                  className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                  value={criterioBye}
                  onChange={(event) =>
                    setCriterioBye(
                      event.target
                        .value as ConfiguracaoRegulamento['criterioBye'],
                    )
                  }
                  disabled={!podeConfigurarEstrutura}
                >
                  <option value="ORDEM_INSCRICAO">Ordem de inscrição</option>
                  <option value="SORTEIO">Sorteio</option>
                  <option value="SEMENTE">Semente</option>
                </select>
              </label>
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={permiteWo}
                onChange={(event) => setPermiteWo(event.target.checked)}
                disabled={!podeConfigurarEstrutura}
              />
              Permitir encerramento por WO
            </label>
            {permiteWo ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-semibold">
                  Placar WO (mandante vencedor)
                  <Input
                    type="number"
                    min={0}
                    max={99}
                    className="mt-2"
                    value={placarWoMandante}
                    onChange={(event) =>
                      setPlacarWoMandante(Number(event.target.value))
                    }
                    disabled={!podeConfigurarEstrutura}
                  />
                </label>
                <label className="text-sm font-semibold">
                  Placar WO (visitante perdedor)
                  <Input
                    type="number"
                    min={0}
                    max={99}
                    className="mt-2"
                    value={placarWoVisitante}
                    onChange={(event) =>
                      setPlacarWoVisitante(Number(event.target.value))
                    }
                    disabled={!podeConfigurarEstrutura}
                  />
                </label>
              </div>
            ) : null}
            {podeConfigurarEstrutura ? (
              <Button
                className="mt-5"
                variant="campo"
                disabled={
                  salvando ||
                  !regulamento.trim() ||
                  limiteAtletas < 7 ||
                  limiteAtletas > 99 ||
                  (permiteWo && placarWoMandante === placarWoVisitante)
                }
                onClick={async () => {
                  const identidadeDaOperacao = identidadeSessao;
                  setSalvando(true);
                  setFeedback('');
                  try {
                    await executarAutenticado((token) =>
                      api.configurarRegulamento(campeonatoId, token, {
                        regulamentoTexto: regulamento.trim(),
                        limiteAtletasPorTime: limiteAtletas,
                        permiteWo,
                        placarWoMandante: permiteWo ? placarWoMandante : null,
                        placarWoVisitante: permiteWo ? placarWoVisitante : null,
                        criterioBye,
                      }),
                    );
                    if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                      return;
                    setFeedback('Regulamento salvo.');
                    try {
                      await carregarDetalhe(identidadeDaOperacao);
                    } catch {
                      // leitura parcial após salvar regulamento
                    }
                  } catch {
                    if (identidadeSessaoAtual.current === identidadeDaOperacao)
                      setFeedback('Não foi possível salvar o regulamento.');
                  } finally {
                    if (identidadeSessaoAtual.current === identidadeDaOperacao)
                      setSalvando(false);
                  }
                }}
              >
                Salvar regulamento
              </Button>
            ) : null}
          </div>

          {podeConfigurarEstrutura && fasesComDesempate.length > 0 ? (
            <div className="border-t border-border pt-6">
              <h3 className="font-display text-xl font-semibold">
                Critérios de desempate
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Defina a ordem de desempate para fases classificatórias. A ordem
                de inscrição permanece sempre como critério final.
              </p>
              {fasesComDesempate.length > 1 ? (
                <label className="mt-4 block text-sm font-semibold">
                  Fase classificatória
                  <select
                    className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                    value={faseDesempateId}
                    onChange={(event) => {
                      const novoId = event.target.value;
                      setFaseDesempateId(novoId);
                      hidratarCriteriosFase(
                        fasesComDesempate.find(
                          (item) => item.faseId === novoId,
                        ),
                      );
                    }}
                  >
                    {fasesComDesempate.map((fase) => (
                      <option key={fase.faseId} value={fase.faseId}>
                        Fase {fase.ordem} · {fase.nome}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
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
                  <span>
                    Último · {rotulosCriterioDesempate.ORDEM_INSCRICAO}
                  </span>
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
                      api.configurarCriteriosDesempate(
                        campeonatoId,
                        faseDesempateId,
                        token,
                        selecionados,
                      ),
                    );
                    if (
                      identidadeSessaoAtual.current === identidadeDaOperacao
                    ) {
                      setFasesPersistidas((atuais) =>
                        atuais.map((fase) =>
                          fase.faseId === faseDesempateId
                            ? { ...fase, criteriosDesempate: selecionados }
                            : fase,
                        ),
                      );
                      setFeedback('Critérios de desempate salvos.');
                    }
                  } catch {
                    if (identidadeSessaoAtual.current === identidadeDaOperacao)
                      setFeedback(
                        'Não foi possível salvar os critérios de desempate.',
                      );
                  } finally {
                    if (identidadeSessaoAtual.current === identidadeDaOperacao)
                      setSalvandoCriterios(false);
                  }
                }}
              >
                {salvandoCriterios
                  ? 'Salvando critérios...'
                  : 'Salvar critérios de desempate'}
              </Button>
            </div>
          ) : null}
        </section>
      ) : null}

      {secaoAtiva === 'participantes' ? (
        <TelaGerenciarTimes campeonatoId={campeonatoId} incorporada />
      ) : null}
      {secaoAtiva === 'estrutura' ? (
        <TelaChaveamento campeonatoId={campeonatoId} incorporada />
      ) : null}
      {secaoAtiva === 'partidas' ? (
        <TelaGerenciarPartidas campeonatoId={campeonatoId} incorporada />
      ) : null}

      {secaoAtiva === 'equipe' ? (
        <section aria-label="Equipe organizadora" className="max-w-4xl">
          <h2 className="font-display text-2xl font-semibold">
            Equipe organizadora
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Responsável e organizadores ativos recuperados do servidor.
          </p>
          {responsavel &&
          campeonato.autoridade.permissoes.includes('GERENCIAR_EQUIPE') ? (
            <Card className="mt-5 p-5">
              <label className="text-sm font-semibold">
                E-mail do organizador
                <Input
                  aria-label="E-mail do organizador"
                  type="email"
                  className="mt-2"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setCandidato(null);
                  }}
                />
              </label>
              <Button
                className="mt-3"
                variant="campoOutline"
                disabled={!email.includes('@')}
                onClick={async () => {
                  const identidadeDaOperacao = identidadeSessao;
                  try {
                    const pagina = await executarAutenticado((token) =>
                      api.buscarOrganizadorElegivel(
                        campeonatoId,
                        email.trim(),
                        token,
                      ),
                    );
                    if (identidadeSessaoAtual.current !== identidadeDaOperacao)
                      return;
                    setCandidato(pagina.itens[0] ?? null);
                    setFeedback(
                      pagina.itens.length
                        ? ''
                        : 'Nenhuma conta elegível encontrada.',
                    );
                  } catch {
                    if (
                      identidadeSessaoAtual.current === identidadeDaOperacao
                    ) {
                      setCandidato(null);
                      setFeedback('Não foi possível buscar o organizador.');
                    }
                  }
                }}
              >
                Buscar organizador
              </Button>
              {candidato ? (
                <div className="mt-4 border-l-4 border-green-mid pl-4">
                  <p className="font-semibold">{candidato.nome}</p>
                  <p className="text-sm text-muted-foreground">
                    @{candidato.nomeUsuario}
                  </p>
                  <Button
                    className="mt-2"
                    variant="campo"
                    onClick={async () => {
                      const identidadeDaOperacao = identidadeSessao;
                      try {
                        await executarAutenticado((token) =>
                          api.adicionarOrganizador(
                            campeonatoId,
                            candidato.usuarioId,
                            token,
                          ),
                        );
                        if (
                          identidadeSessaoAtual.current !== identidadeDaOperacao
                        )
                          return;
                        setCandidato(null);
                        setEmail('');
                        setFeedback('Organizador adicionado.');
                        try {
                          await carregarEquipe(identidadeDaOperacao);
                        } catch {
                          if (
                            identidadeSessaoAtual.current ===
                            identidadeDaOperacao
                          )
                            setFeedback(
                              'Organizador adicionado, mas não foi possível atualizar a equipe.',
                            );
                        }
                      } catch {
                        if (
                          identidadeSessaoAtual.current === identidadeDaOperacao
                        )
                          setFeedback(
                            'Não foi possível adicionar o organizador.',
                          );
                      }
                    }}
                  >
                    Adicionar organizador
                  </Button>
                </div>
              ) : null}
            </Card>
          ) : null}
          <div className="mt-5 divide-y divide-border border-y border-border">
            {organizadores.map((organizador) => (
              <div
                key={organizador.organizadorId}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-semibold">{organizador.usuario.nome}</p>
                  <p className="text-sm text-muted-foreground">
                    @{organizador.usuario.nomeUsuario} ·{' '}
                    {organizador.funcao === 'RESPONSAVEL'
                      ? 'Responsável'
                      : 'Organizador'}
                  </p>
                </div>
                {organizador.podeSerRemovido &&
                campeonato.autoridade.permissoes.includes(
                  'GERENCIAR_EQUIPE',
                ) ? (
                  <Button
                    size="sm"
                    variant="campoOutline"
                    onClick={async () => {
                      const identidadeDaOperacao = identidadeSessao;
                      try {
                        await executarAutenticado((token) =>
                          api.removerOrganizador(
                            campeonatoId,
                            organizador.organizadorId,
                            token,
                            'Remoção pela equipe responsável',
                          ),
                        );
                        if (
                          identidadeSessaoAtual.current !== identidadeDaOperacao
                        )
                          return;
                        setFeedback('Organizador removido.');
                        try {
                          await carregarEquipe(identidadeDaOperacao);
                        } catch {
                          if (
                            identidadeSessaoAtual.current ===
                            identidadeDaOperacao
                          )
                            setFeedback(
                              'Organizador removido, mas não foi possível atualizar a equipe.',
                            );
                        }
                      } catch {
                        if (
                          identidadeSessaoAtual.current === identidadeDaOperacao
                        )
                          setFeedback(
                            'Não foi possível remover o organizador.',
                          );
                      }
                    }}
                  >
                    Remover
                  </Button>
                ) : null}
              </div>
            ))}
            {!organizadores.length ? (
              <p className="py-4 text-sm text-muted-foreground">
                Nenhum organizador adicional.
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {feedback ? (
        <p role="status" className="mt-5 text-sm font-semibold text-green-dark">
          {feedback}
        </p>
      ) : null}
    </>
  );
}
