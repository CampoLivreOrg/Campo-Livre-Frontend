'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import { useSessao } from '@/hooks/use-sessao';
import { TelaChaveamento } from '@/screens/organizador/chaveamento';
import { TelaGerenciarPartidas } from '@/screens/organizador/gerenciar-partidas';
import { TelaGerenciarTimes } from '@/screens/organizador/gerenciar-times';
import { ErroApi } from '@/services/api/problem-details';
import {
  criteriosDesempateConfiguraveisPadrao,
  rotulosCriterioDesempate,
  rotulosEstadoCampeonato,
  rotulosFormatoCampeonato,
  traduzirCodigoDominio,
} from '@/services/campeonatos/rotulos-dominio';
import type {
  ConfiguracaoRegulamento,
  CriterioDesempate,
  DetalheAdministrativoCampeonato,
  FasesPersistidasCampeonato,
  OrganizadorCampeonato,
  UsuarioElegivelOrganizador,
} from '@/types/api/campeonatos';
import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import {
  BannerCelebracaoCampo,
  CarregandoCampo,
  IndicadorEtapasCampeonato,
} from '@/components/ui/animacoes-futebol';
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

const TAMANHO_PAGINA = 100;

function extrairMensagemErro(erro: unknown, fallback: string): string {
  if (erro instanceof ErroApi) {
    if (erro.problem.detail && erro.problem.detail !== erro.problem.codigo) {
      return erro.problem.detail;
    }
    if (erro.problem.codigo) {
      return traduzirCodigoDominio(erro.problem.codigo);
    }
  }
  return fallback;
}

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
  >(criteriosDesempateConfiguraveisPadrao);
  const [criteriosAtivos, setCriteriosAtivos] = useState<
    Set<Exclude<CriterioDesempate, 'ORDEM_INSCRICAO'>>
  >(() => new Set(criteriosDesempateConfiguraveisPadrao));
  const [salvandoCriterios, setSalvandoCriterios] = useState(false);
  const [errosValidacao, setErrosValidacao] = useState<
    Array<{ codigo: string; mensagem: string }>
  >([]);
  const [confirmacaoFinalizacaoAberta, setConfirmacaoFinalizacaoAberta] =
    useState(false);
  const [finalizandoInscricoes, setFinalizandoInscricoes] = useState(false);
  const [cancelamentoAberto, setCancelamentoAberto] = useState(false);
  const [confirmacaoCancelamento, setConfirmacaoCancelamento] = useState(false);
  const [organizadorRemovendoId, setOrganizadorRemovendoId] = useState<
    string | null
  >(null);
  const [motivoRemocao, setMotivoRemocao] = useState('');
  const [removendoOrganizador, setRemovendoOrganizador] = useState(false);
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
      return;
    }
    setCriteriosOrdenados([...criteriosDesempateConfiguraveisPadrao]);
    setCriteriosAtivos(new Set(criteriosDesempateConfiguraveisPadrao));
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
    return <CarregandoCampo mensagem="Carregando campeonato..." />;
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
  const temPermissaoEditar =
    campeonato.autoridade.permissoes.includes('EDITAR_DADOS');
  const podeExecutarAcaoGeral = (operacao: string) =>
    pode(operacao) && temPermissaoEditar;
  const podeEditarDados = responsavel && podeExecutarAcaoGeral('ATUALIZAR');
  const podeValidarConfiguracao =
    responsavel && campeonato.status === 'EM_INSCRICOES' && temPermissaoEditar;
  const podeCancelarCampeonato =
    responsavel &&
    temPermissaoEditar &&
    (campeonato.status === 'EM_INSCRICOES' ||
      campeonato.status === 'AGUARDANDO_SORTEIO' ||
      campeonato.status === 'EM_ANDAMENTO');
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
        subtitle={`${rotulosFormatoCampeonato[campeonato.formato]} · ${campeonato.contexto === 'PREFEITURA' ? 'Prefeitura' : 'Organização pessoal'}`}
        actions={
          <Button asChild variant="campoOutline">
            <Link href={`/campeonatos/${campeonatoId}`}>
              Visualizar página pública
            </Link>
          </Button>
        }
      />
      {campeonato.status !== 'CANCELADO' ? (
        <IndicadorEtapasCampeonato
          etapaAtual={campeonato.status}
          className="mb-4"
        />
      ) : null}
      <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
        <span className="font-semibold text-green-dark">
          {rotulosEstadoCampeonato[campeonato.status]}
        </span>
        {campeonato.contexto === 'PREFEITURA' ? (
          <span className="rounded-md border border-green-mid/40 bg-green-pale px-2.5 py-0.5 text-xs font-semibold text-green-dark">
            Autorizado · Isento (Prefeitura)
          </span>
        ) : null}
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

      <div key={secaoAtiva} className="cl-aba-entrada">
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
                Informações básicas e situação atual da competição.
              </p>
              {!responsavel ? (
                <p
                  role="note"
                  className="mt-3 border-l-4 border-warning bg-card px-3 py-2 text-sm text-muted-foreground"
                >
                  Somente o organizador responsável pode editar os dados gerais.
                </p>
              ) : null}
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                Nome do campeonato
                <Input
                  className="mt-2"
                  value={nome}
                  disabled={!podeEditarDados}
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
                  value={rotulosFormatoCampeonato[campeonato.formato]}
                  readOnly
                />
              </label>
              <label className="text-sm font-semibold">
                Início previsto
                <Input
                  type="date"
                  className="mt-2"
                  value={inicio}
                  disabled={!podeEditarDados}
                  onChange={(e) => setInicio(e.target.value)}
                />
              </label>
            </div>
            {podeEditarDados ? (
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
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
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
              {errosValidacao.length ? (
                <ul
                  role="alert"
                  className="cl-alerta-entrada mt-3 list-disc space-y-1 pl-5 text-sm text-destructive"
                >
                  {errosValidacao.map((item, indice) => (
                    <li key={`${item.codigo}-${indice}`}>
                      {item.mensagem && item.mensagem !== item.codigo
                        ? item.mensagem
                        : traduzirCodigoDominio(item.codigo)}
                    </li>
                  ))}
                </ul>
              ) : campeonato.configuracao.pendencias.length ? (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {campeonato.configuracao.pendencias.map((item) => (
                    <li key={item}>{traduzirCodigoDominio(item)}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-green-dark">
                  Sem pendências publicadas.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {podeValidarConfiguracao ? (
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
                        setErrosValidacao(resultado.erros);
                        setFeedback(
                          resultado.valido
                            ? 'Configuração validada com sucesso.'
                            : resultado.erros
                                .map((item) =>
                                  item.mensagem && item.mensagem !== item.codigo
                                    ? item.mensagem
                                    : traduzirCodigoDominio(item.codigo),
                                )
                                .join(' · '),
                        );
                        try {
                          await carregarDetalhe(identidadeDaOperacao);
                        } catch {
                          if (
                            identidadeSessaoAtual.current ===
                            identidadeDaOperacao
                          )
                            setFeedback(
                              'Configuração validada, mas não foi possível atualizar a leitura.',
                            );
                        }
                      } catch (erroCapturado: unknown) {
                        if (
                          identidadeSessaoAtual.current === identidadeDaOperacao
                        )
                          setFeedback(
                            extrairMensagemErro(
                              erroCapturado,
                              'Não foi possível validar a configuração.',
                            ),
                          );
                      }
                    }}
                  >
                    Validar configuração
                  </Button>
                ) : null}
                {podeExecutarAcaoGeral('FINALIZAR_INSCRICOES') &&
                !confirmacaoFinalizacaoAberta ? (
                  <Button
                    variant="campo"
                    onClick={() => {
                      setConfirmacaoFinalizacaoAberta(true);
                      setFeedback('');
                    }}
                  >
                    Finalizar inscrições
                  </Button>
                ) : null}
              </div>
              {confirmacaoFinalizacaoAberta &&
              podeExecutarAcaoGeral('FINALIZAR_INSCRICOES') ? (
                <div
                  role="alertdialog"
                  aria-label="Confirmar finalização de inscrições"
                  className="mt-4 space-y-3 border border-warning bg-background p-4"
                >
                  <p className="text-sm font-semibold text-foreground">
                    Confirmar finalização das inscrições?
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Esta ação é irreversível. Após finalizar as inscrições, não
                    será mais possível alterar o regulamento, convidar novos
                    times ou editar a estrutura de fases.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="campo"
                      disabled={finalizandoInscricoes}
                      onClick={async () => {
                        const identidadeDaOperacao = identidadeSessao;
                        chaveFinalizacao.current ??= crypto.randomUUID();
                        setFinalizandoInscricoes(true);
                        try {
                          await executarAutenticado((token) =>
                            api.finalizarInscricoes(
                              campeonatoId,
                              token,
                              chaveFinalizacao.current!,
                            ),
                          );
                          if (
                            identidadeSessaoAtual.current !==
                            identidadeDaOperacao
                          )
                            return;
                          setConfirmacaoFinalizacaoAberta(false);
                          setErrosValidacao([]);
                          setFeedback('Inscrições finalizadas.');
                          try {
                            const detalheAtualizado =
                              await carregarDetalhe(identidadeDaOperacao);
                            if (detalheAtualizado)
                              chaveFinalizacao.current = null;
                          } catch {
                            if (
                              identidadeSessaoAtual.current ===
                              identidadeDaOperacao
                            )
                              setFeedback(
                                'Inscrições finalizadas, mas não foi possível atualizar a leitura.',
                              );
                          }
                        } catch (erroCapturado: unknown) {
                          if (
                            identidadeSessaoAtual.current ===
                            identidadeDaOperacao
                          )
                            setFeedback(
                              extrairMensagemErro(
                                erroCapturado,
                                'Não foi possível finalizar as inscrições.',
                              ),
                            );
                        } finally {
                          if (
                            identidadeSessaoAtual.current ===
                            identidadeDaOperacao
                          )
                            setFinalizandoInscricoes(false);
                        }
                      }}
                    >
                      {finalizandoInscricoes
                        ? 'Finalizando...'
                        : 'Confirmar finalização'}
                    </Button>
                    <Button
                      variant="campoOutline"
                      disabled={finalizandoInscricoes}
                      onClick={() => setConfirmacaoFinalizacaoAberta(false)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : null}
            </Card>
            {responsavel && campeonato.status === 'EM_ANDAMENTO' ? (
              <Card className="border-warning p-5">
                <h3 className="font-display text-lg font-semibold">
                  Encerramento do campeonato
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Encerre o campeonato quando todas as partidas oficiais tiverem
                  sido concluídas. O histórico e os resultados finais
                  permanecerão públicos.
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
                      if (
                        identidadeSessaoAtual.current !== identidadeDaOperacao
                      )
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
                    } catch (erroCapturado: unknown) {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      ) {
                        const detalhe =
                          erroCapturado instanceof ErroApi &&
                          erroCapturado.problem.codigo ===
                            'ESTADO_INCOMPATIVEL' &&
                          (!erroCapturado.problem.detail ||
                            erroCapturado.problem.detail ===
                              erroCapturado.problem.codigo)
                            ? 'Não foi possível encerrar o campeonato: ainda existem partidas ou confrontos pendentes de conclusão.'
                            : extrairMensagemErro(
                                erroCapturado,
                                'Não foi possível encerrar o Campeonato.',
                              );
                        setFeedback(detalhe);
                      }
                    } finally {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
                        setEncerrando(false);
                    }
                  }}
                >
                  {encerrando ? 'Encerrando...' : 'Encerrar campeonato'}
                </Button>
              </Card>
            ) : null}
            {podeCancelarCampeonato ? (
              <Card className="border-destructive/40 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold">
                      Cancelamento do campeonato
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      O cancelamento encerra definitivamente o campeonato e
                      invalida convites pendentes.
                    </p>
                  </div>
                  {!cancelamentoAberto ? (
                    <Button
                      type="button"
                      variant="campoOutline"
                      onClick={() => {
                        setCancelamentoAberto(true);
                        setMotivoCancelamento('');
                        setConfirmacaoCancelamento(false);
                        setFeedback('');
                      }}
                    >
                      Cancelar campeonato
                    </Button>
                  ) : null}
                </div>
                {cancelamentoAberto ? (
                  <div className="mt-4 space-y-3 border-t border-border pt-4">
                    <label className="block text-sm font-semibold">
                      Motivo do cancelamento
                      <Input
                        aria-label="Motivo do cancelamento"
                        className="mt-2"
                        value={motivoCancelamento}
                        onChange={(e) => setMotivoCancelamento(e.target.value)}
                        placeholder="Informe o motivo obrigatório do cancelamento"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={confirmacaoCancelamento}
                        onChange={(e) =>
                          setConfirmacaoCancelamento(e.target.checked)
                        }
                      />
                      Confirmo o cancelamento definitivo deste campeonato.
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="campo"
                        disabled={
                          !motivoCancelamento.trim() || !confirmacaoCancelamento
                        }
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
                              identidadeSessaoAtual.current !==
                              identidadeDaOperacao
                            )
                              return;
                            setCancelamentoAberto(false);
                            setMotivoCancelamento('');
                            setConfirmacaoCancelamento(false);
                            setFeedback('Campeonato cancelado.');
                            try {
                              await carregarDetalhe(identidadeDaOperacao);
                            } catch {
                              if (
                                identidadeSessaoAtual.current ===
                                identidadeDaOperacao
                              )
                                setFeedback(
                                  'Campeonato cancelado, mas não foi possível atualizar a leitura.',
                                );
                            }
                          } catch (erroCapturado: unknown) {
                            if (
                              identidadeSessaoAtual.current ===
                              identidadeDaOperacao
                            )
                              setFeedback(
                                extrairMensagemErro(
                                  erroCapturado,
                                  'Não foi possível cancelar o Campeonato.',
                                ),
                              );
                          }
                        }}
                      >
                        Confirmar cancelamento
                      </Button>
                      <Button
                        type="button"
                        variant="campoOutline"
                        onClick={() => {
                          setCancelamentoAberto(false);
                          setConfirmacaoCancelamento(false);
                        }}
                      >
                        Voltar
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Card>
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
              {!responsavel ? (
                <p
                  role="note"
                  className="mt-3 border-l-4 border-warning bg-card px-3 py-2 text-sm text-muted-foreground"
                >
                  Somente o organizador responsável pode editar o regulamento e
                  os critérios de desempate.
                </p>
              ) : null}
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
                          placarWoVisitante: permiteWo
                            ? placarWoVisitante
                            : null,
                          criterioBye,
                        }),
                      );
                      if (
                        identidadeSessaoAtual.current !== identidadeDaOperacao
                      )
                        return;
                      setFeedback('Regulamento salvo.');
                      try {
                        await carregarDetalhe(identidadeDaOperacao);
                      } catch {
                        // leitura parcial após salvar regulamento
                      }
                    } catch {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
                        setFeedback('Não foi possível salvar o regulamento.');
                    } finally {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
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
                  Defina a ordem de desempate para fases classificatórias. A
                  ordem de inscrição permanece sempre como critério final.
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
                        try {
                          await carregarDetalhe(identidadeDaOperacao);
                        } catch {
                          // leitura parcial após salvar critérios
                        }
                      }
                    } catch {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
                        setFeedback(
                          'Não foi possível salvar os critérios de desempate.',
                        );
                    } finally {
                      if (
                        identidadeSessaoAtual.current === identidadeDaOperacao
                      )
                        setSalvandoCriterios(false);
                    }
                  }}
                >
                  {salvandoCriterios
                    ? 'Salvando critérios...'
                    : 'Salvar critérios de desempate'}
                </Button>
              </div>
            ) : podeConfigurarEstrutura &&
              campeonato.formato !== 'MATA_MATA' ? (
              <div className="border-t border-border pt-6">
                <h3 className="font-display text-xl font-semibold">
                  Critérios de desempate
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Configure primeiro as fases classificatórias na aba Estrutura
                  para ordenar os critérios de desempate deste campeonato.
                </p>
                <Button asChild variant="campoOutline" className="mt-3">
                  <Link
                    href={`/organizador/campeonato/${campeonatoId}?secao=estrutura`}
                  >
                    Ir para Estrutura
                  </Link>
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
                      if (
                        identidadeSessaoAtual.current !== identidadeDaOperacao
                      )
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
                            identidadeSessaoAtual.current !==
                            identidadeDaOperacao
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
                            identidadeSessaoAtual.current ===
                            identidadeDaOperacao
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
                    organizadorRemovendoId === organizador.organizadorId ? (
                      <div className="mt-3 w-full space-y-3 border-t border-border pt-3">
                        <label className="block text-sm font-semibold">
                          Motivo da remoção
                          <Input
                            aria-label="Motivo da remoção"
                            className="mt-2"
                            value={motivoRemocao}
                            onChange={(e) => setMotivoRemocao(e.target.value)}
                            placeholder="Informe o motivo da remoção"
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="campo"
                            disabled={
                              !motivoRemocao.trim() || removendoOrganizador
                            }
                            onClick={async () => {
                              const identidadeDaOperacao = identidadeSessao;
                              setRemovendoOrganizador(true);
                              try {
                                await executarAutenticado((token) =>
                                  api.removerOrganizador(
                                    campeonatoId,
                                    organizador.organizadorId,
                                    token,
                                    motivoRemocao.trim(),
                                  ),
                                );
                                if (
                                  identidadeSessaoAtual.current !==
                                  identidadeDaOperacao
                                )
                                  return;
                                setOrganizadorRemovendoId(null);
                                setMotivoRemocao('');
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
                              } catch (erroCapturado: unknown) {
                                if (
                                  identidadeSessaoAtual.current ===
                                  identidadeDaOperacao
                                ) {
                                  const msg =
                                    erroCapturado instanceof ErroApi &&
                                    erroCapturado.problem.codigo ===
                                      'ESTADO_INCOMPATIVEL'
                                      ? 'Não é possível remover colaboradores após o encerramento das inscrições.'
                                      : extrairMensagemErro(
                                          erroCapturado,
                                          'Não foi possível remover o organizador.',
                                        );
                                  setFeedback(msg);
                                }
                              } finally {
                                if (
                                  identidadeSessaoAtual.current ===
                                  identidadeDaOperacao
                                )
                                  setRemovendoOrganizador(false);
                              }
                            }}
                          >
                            {removendoOrganizador
                              ? 'Removendo...'
                              : 'Confirmar remoção'}
                          </Button>
                          <Button
                            size="sm"
                            variant="campoOutline"
                            disabled={removendoOrganizador}
                            onClick={() => {
                              setOrganizadorRemovendoId(null);
                              setMotivoRemocao('');
                            }}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="campoOutline"
                        onClick={() => {
                          setOrganizadorRemovendoId(organizador.organizadorId);
                          setMotivoRemocao('');
                          setFeedback('');
                        }}
                      >
                        Remover
                      </Button>
                    )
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
      </div>

      {feedback === 'Campeonato encerrado.' ? (
        <BannerCelebracaoCampo
          tipo="campeonato"
          titulo={feedback}
          descricao="O histórico e os resultados finais permanecem públicos."
          className="mt-5"
        />
      ) : feedback ? (
        <p
          role="status"
          className="cl-alerta-entrada mt-5 text-sm font-semibold text-green-dark"
        >
          {feedback}
        </p>
      ) : null}
    </>
  );
}
