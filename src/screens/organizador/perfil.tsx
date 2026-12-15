'use client';

import { ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useModoAplicacao } from '@/contexts/modo-aplicacao';
import { useCampeonatosAdministrados } from '@/hooks/use-campeonatos-administrados';
import { useSessao } from '@/hooks/use-sessao';
import { useMonetizacaoApi } from '@/layouts/provedores-aplicacao';
import { ErroApi } from '@/services/api/problem-details';
import type { EstadoCampeonato } from '@/types/api/campeonatos';
import type {
  EstadoPagamento,
  OrigemAutorizacaoComercial,
  PagamentoCampeonatoIniciado,
  PaginaPagamentosConta,
  SituacaoComercialConta,
} from '@/types/api/monetizacao';

const estadoLabel: Record<EstadoCampeonato, string> = {
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};

const origemAutorizacaoLabel: Record<OrigemAutorizacaoComercial, string> = {
  BENEFICIO: '1º campeonato gratuito',
  ISENTO_PREFEITURA: 'Isento (Prefeitura)',
  PAGAMENTO: 'Pagamento confirmado',
};

const estadoPagamentoLabel: Record<EstadoPagamento, string> = {
  CRIADO: 'Criado',
  PENDENTE: 'Pendente',
  CONFIRMADO: 'Confirmado',
  REJEITADO: 'Rejeitado',
  CANCELADO: 'Cancelado',
  EXPIRADO: 'Expirado',
};

function formatarDataHora(iso: string | null): string {
  if (!iso) return '—';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(data);
}

function formatarValor(valor: string, moeda: string): string {
  const numero = Number(valor);
  if (Number.isNaN(numero)) return `${moeda} ${valor}`;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: moeda || 'BRL',
  }).format(numero);
}

function gerarChaveIdempotencia(campeonatoId: string): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `pagamento-${campeonatoId}-${Date.now()}`
  );
}

function mensagemErroPagamento(erro: unknown): {
  mensagem: string;
  limparChave?: boolean;
} {
  if (erro instanceof ErroApi) {
    if (
      erro.problem.codigo === 'PROVEDOR_INDISPONIVEL' ||
      erro.problem.status === 503
    ) {
      return {
        mensagem:
          'O provedor de pagamento está temporariamente indisponível. O serviço de pagamentos não pôde responder agora — tente novamente em alguns instantes.',
      };
    }
    switch (erro.problem.codigo) {
      case 'CHECKOUT_JA_PENDENTE':
        return {
          mensagem:
            'Já existe um checkout pendente para este campeonato. Conclua o pagamento em aberto ou aguarde a expiração.',
        };
      case 'CAMPEONATO_JA_AUTORIZADO':
      case 'PAGAMENTO_CONFIRMADO_EXISTENTE':
        return {
          mensagem:
            'Este campeonato já está autorizado e não exige um novo pagamento.',
          limparChave: true,
        };
      case 'CAMPEONATO_NAO_PESSOAL':
        return {
          mensagem:
            'Campeonatos institucionais de prefeitura são isentos de pagamento.',
          limparChave: true,
        };
      case 'ESTADO_INCOMPATIVEL':
        return {
          mensagem:
            'Este campeonato não pode iniciar pagamento no estado atual.',
          limparChave: true,
        };
      case 'OPERACAO_EM_ANDAMENTO':
        return {
          mensagem:
            'Já existe uma solicitação de pagamento em andamento para este campeonato. Aguarde alguns instantes.',
        };
      case 'IDEMPOTENCY_KEY_REUTILIZADA':
        return {
          mensagem:
            'A solicitação anterior expirou. Clique novamente para iniciar um novo pagamento.',
          limparChave: true,
        };
      default:
        return {
          mensagem: erro.problem.detail ?? erro.problem.title,
        };
    }
  }

  return {
    mensagem:
      'Não foi possível iniciar o pagamento agora. Tente novamente em instantes.',
  };
}

function SecaoComercialIntegrada() {
  const monetizacaoApi = useMonetizacaoApi();
  const { session, executarAutenticado } = useSessao();
  const [paginaPagamentos, setPaginaPagamentos] = useState(1);
  const [recarregamento, setRecarregamento] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [situacao, setSituacao] = useState<SituacaoComercialConta | null>(null);
  const [pagamentos, setPagamentos] = useState<PaginaPagamentosConta | null>(
    null,
  );
  const [iniciandoId, setIniciandoId] = useState<string | null>(null);
  const [checkoutsIniciados, setCheckoutsIniciados] = useState<
    Record<string, PagamentoCampeonatoIniciado>
  >({});
  const [errosCheckout, setErrosCheckout] = useState<Record<string, string>>(
    {},
  );
  const chavesIdempotencia = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!session) return;
    let ativo = true;
    const timer = window.setTimeout(() => {
      setCarregando(true);
      setErroCarga(null);
      void executarAutenticado(async (accessToken) => {
        const [situacaoAtual, listaPagamentos] = await Promise.all([
          monetizacaoApi.consultarSituacaoComercial(accessToken),
          monetizacaoApi.listarMeusPagamentos(
            accessToken,
            paginaPagamentos,
            10,
          ),
        ]);
        return { situacaoAtual, listaPagamentos };
      }).then(
        ({ situacaoAtual, listaPagamentos }) => {
          if (!ativo) return;
          setSituacao(situacaoAtual);
          setPagamentos(listaPagamentos);
          setCarregando(false);
        },
        (erro: unknown) => {
          if (!ativo) return;
          setErroCarga(
            erro instanceof ErroApi
              ? (erro.problem.detail ?? erro.problem.title)
              : 'Não foi possível carregar sua situação comercial e histórico de pagamentos.',
          );
          setCarregando(false);
        },
      );
    }, 0);

    return () => {
      ativo = false;
      window.clearTimeout(timer);
    };
  }, [
    executarAutenticado,
    monetizacaoApi,
    paginaPagamentos,
    recarregamento,
    session,
  ]);

  async function iniciarPagamento(campeonatoId: string) {
    setIniciandoId(campeonatoId);
    setErrosCheckout((atual) => {
      const proximo = { ...atual };
      delete proximo[campeonatoId];
      return proximo;
    });

    const chave =
      chavesIdempotencia.current[campeonatoId] ??
      gerarChaveIdempotencia(campeonatoId);
    chavesIdempotencia.current[campeonatoId] = chave;

    try {
      const resultado = await executarAutenticado((accessToken) =>
        monetizacaoApi.iniciarPagamentoCampeonato(
          campeonatoId,
          accessToken,
          chave,
        ),
      );
      setCheckoutsIniciados((atual) => ({
        ...atual,
        [campeonatoId]: resultado,
      }));
      setRecarregamento((valor) => valor + 1);
    } catch (erro: unknown) {
      const { mensagem, limparChave } = mensagemErroPagamento(erro);
      if (limparChave) {
        delete chavesIdempotencia.current[campeonatoId];
      }
      setErrosCheckout((atual) => ({
        ...atual,
        [campeonatoId]: mensagem,
      }));
    } finally {
      setIniciandoId(null);
    }
  }

  return (
    <div className="mt-8 space-y-6">
      <section
        aria-label="Situação comercial"
        className="border-y border-border bg-card py-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold uppercase">
              Situação comercial
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Seu primeiro campeonato pessoal é gratuito. Cada campeonato
              pessoal adicional exige pagamento próprio, vinculado à competição,
              processado via checkout externo do Mercado Pago.
            </p>
          </div>
        </div>

        {carregando && !situacao ? (
          <p role="status" className="mt-4 text-sm text-muted-foreground">
            Carregando situação comercial...
          </p>
        ) : erroCarga && !situacao ? (
          <div className="mt-4 space-y-3">
            <EstadoRecurso
              kind="error"
              title="Não foi possível consultar a situação comercial"
              description={erroCarga}
            />
            <div className="flex justify-center">
              <Button
                type="button"
                variant="campoOutline"
                onClick={() => setRecarregamento((valor) => valor + 1)}
              >
                Tentar novamente
              </Button>
            </div>
          </div>
        ) : situacao ? (
          <>
            <div className="mt-5 border-l-4 border-green-mid bg-background/60 p-4">
              <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                1º campeonato pessoal gratuito
              </p>
              <p className="mt-1 font-display text-2xl font-bold uppercase text-foreground">
                {situacao.beneficioPrimeiroCampeonato.estado === 'DISPONIVEL'
                  ? 'Disponível'
                  : 'Consumido'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {situacao.beneficioPrimeiroCampeonato.estado === 'DISPONIVEL'
                  ? 'O benefício será aplicado automaticamente ao seu primeiro campeonato pessoal.'
                  : situacao.beneficioPrimeiroCampeonato.consumidoEm
                    ? `Utilizado em ${formatarDataHora(situacao.beneficioPrimeiroCampeonato.consumidoEm)}.`
                    : 'Benefício já utilizado em um campeonato pessoal anterior.'}
              </p>
            </div>

            <div className="mt-6">
              <h3 className="font-display text-xl font-bold uppercase">
                Campeonatos e autorização comercial
              </h3>
              {situacao.campeonatos.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Nenhum campeonato vinculado à situação comercial desta conta.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-border/70 border-y border-border/70">
                  {situacao.campeonatos.map((campeonato) => {
                    const checkout = checkoutsIniciados[campeonato.id];
                    const erroItem = errosCheckout[campeonato.id];
                    const aguardandoPagamento =
                      campeonato.situacaoComercial === 'AGUARDANDO_PAGAMENTO';

                    return (
                      <article
                        key={campeonato.id}
                        className="py-4 first:pt-3 last:pb-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="min-w-0">
                            <h4 className="font-display text-xl font-bold uppercase">
                              {campeonato.nome}
                            </h4>
                            <p className="mt-1 text-sm text-muted-foreground">
                              <strong className="text-foreground">
                                {aguardandoPagamento
                                  ? 'Aguardando pagamento'
                                  : 'Autorizado'}
                              </strong>
                              {campeonato.origemAutorizacao
                                ? ` · ${origemAutorizacaoLabel[campeonato.origemAutorizacao]}`
                                : ''}
                            </p>
                          </div>

                          {aguardandoPagamento ? (
                            <Button
                              type="button"
                              variant="campo"
                              disabled={iniciandoId === campeonato.id}
                              onClick={() =>
                                void iniciarPagamento(campeonato.id)
                              }
                            >
                              {iniciandoId === campeonato.id
                                ? 'Iniciando pagamento...'
                                : 'Iniciar pagamento'}
                            </Button>
                          ) : null}
                        </div>

                        {checkout ? (
                          <div
                            role="status"
                            className="mt-3 flex flex-wrap items-center justify-between gap-3 border-l-4 border-accent bg-green-pale/40 p-3 text-sm"
                          >
                            <div>
                              <p className="font-semibold text-foreground">
                                Checkout iniciado ·{' '}
                                {formatarValor(checkout.valor, checkout.moeda)}
                              </p>
                              {checkout.expiraEm ? (
                                <p className="text-xs text-muted-foreground">
                                  Expira em{' '}
                                  {formatarDataHora(checkout.expiraEm)}
                                </p>
                              ) : null}
                            </div>
                            <Button variant="campo" size="sm" asChild>
                              <a
                                href={checkout.checkoutUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Abrir checkout no Mercado Pago
                                <ExternalLink
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </a>
                            </Button>
                          </div>
                        ) : null}

                        {erroItem ? (
                          <p
                            role="alert"
                            className="mt-3 border-l-4 border-danger bg-background px-3 py-2 text-sm text-danger"
                          >
                            {erroItem}
                          </p>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : null}
      </section>

      <section
        aria-label="Histórico de pagamentos"
        className="border-y border-border bg-card py-5 sm:p-6"
      >
        <h2 className="font-display text-2xl font-bold uppercase">
          Histórico de pagamentos
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Registros de pagamentos vinculados aos seus campeonatos pessoais.
        </p>

        {carregando && !pagamentos ? (
          <p role="status" className="mt-4 text-sm text-muted-foreground">
            Carregando pagamentos...
          </p>
        ) : pagamentos && pagamentos.itens.length > 0 ? (
          <>
            <div className="mt-4 overflow-x-auto border-y border-border/70">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-navy-dark text-xs font-semibold tracking-[0.08em] text-white uppercase">
                    <th scope="col" className="px-4 py-3">
                      Campeonato
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Estado
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Valor
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Criado em
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Confirmado em
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {pagamentos.itens.map((pagamento) => (
                    <tr key={pagamento.pagamentoId}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">
                          {pagamento.campeonato.nome}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagamento.descricao}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold uppercase tracking-[0.06em]">
                        {estadoPagamentoLabel[pagamento.estado]}
                      </td>
                      <td className="px-4 py-3 text-right font-display text-xl font-bold">
                        {formatarValor(pagamento.valor, pagamento.moeda)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatarDataHora(pagamento.criadoEm)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatarDataHora(pagamento.confirmadoEm)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagamentos.totalPaginas > 1 ? (
              <nav
                aria-label="Paginação de pagamentos"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <span className="text-muted-foreground">
                  Página{' '}
                  <strong className="text-foreground">
                    {paginaPagamentos}
                  </strong>{' '}
                  de{' '}
                  <strong className="text-foreground">
                    {pagamentos.totalPaginas}
                  </strong>
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="campoOutline"
                    size="sm"
                    disabled={paginaPagamentos <= 1}
                    onClick={() =>
                      setPaginaPagamentos((atual) => Math.max(1, atual - 1))
                    }
                  >
                    Anterior
                  </Button>
                  <Button
                    type="button"
                    variant="campoOutline"
                    size="sm"
                    disabled={paginaPagamentos >= pagamentos.totalPaginas}
                    onClick={() =>
                      setPaginaPagamentos((atual) =>
                        Math.min(pagamentos.totalPaginas, atual + 1),
                      )
                    }
                  >
                    Próxima
                  </Button>
                </div>
              </nav>
            ) : null}
          </>
        ) : !erroCarga ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nenhum pagamento registrado nesta conta.
          </p>
        ) : null}
      </section>
    </div>
  );
}

export function TelaPerfilOrganizador() {
  const { session } = useSessao();
  const modo = useModoAplicacao();
  const { campeonatos, carregando, erro } = useCampeonatosAdministrados();
  const usarModoPrototipo = Boolean(session?.prototipo || modo !== 'integrado');

  return (
    <>
      <CabecalhoPagina
        title="Histórico do organizador"
        subtitle={session?.account.name ?? 'Conta pessoal'}
      />
      <section aria-label="Participações como organizador">
        <h2 className="font-display text-xl font-semibold">
          Participações como organizador
        </h2>
        {carregando ? (
          <p role="status" className="mt-4">
            Carregando participações...
          </p>
        ) : null}
        {erro ? (
          <Card role="alert" className="mt-4 p-5 text-sm">
            {erro}
          </Card>
        ) : null}
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {campeonatos.map((campeonato) => (
            <Card key={campeonato.campeonatoId} className="p-5">
              <h3 className="font-display text-lg font-semibold">
                {campeonato.nome}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {campeonato.prefeitura?.nome ?? 'Contexto pessoal'}
              </p>
              <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
                <span>
                  {campeonato.vinculo.funcao === 'RESPONSAVEL'
                    ? 'Responsável'
                    : 'Organizador'}
                </span>
                <span>{estadoLabel[campeonato.status]}</span>
              </div>
            </Card>
          ))}
        </div>
        {!carregando && !erro && campeonatos.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nenhuma participação ativa.
          </p>
        ) : null}
      </section>

      {usarModoPrototipo ? (
        <Card className="mt-8 p-5">
          <h2 className="font-display text-xl font-semibold">
            Histórico comercial
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            A API administrativa ainda não publica uma projeção recuperável de
            pagamentos. Cada Campeonato pessoal adicional exige pagamento
            próprio, vinculado à competição; nenhum registro local é apresentado
            como histórico real.
          </p>
        </Card>
      ) : (
        <SecaoComercialIntegrada />
      )}
    </>
  );
}
