import { ErroApi } from '@/services/api/problem-details';
import type { MonetizacaoApi } from '@/services/monetizacao/monetizacao-api';
import { catalogoOrganizadorMock } from '@/services/organizador/catalogo-organizador.mock';
import type {
  EstadoPagamento,
  ItemCampeonatoSituacaoComercial,
  ItemPagamentoConta,
  PagamentoCampeonatoIniciado,
  PaginaPagamentosConta,
  SituacaoComercialConta,
} from '@/types/api/monetizacao';

function mapearEstadoPagamentoMock(
  estado: 'PENDENTE' | 'CONFIRMADO' | 'CANCELADO',
): EstadoPagamento {
  return estado;
}

function erroNaoAutenticado(): ErroApi {
  return new ErroApi({
    type: 'about:blank',
    title: 'Sessão não autenticada',
    status: 401,
    codigo: 'NAO_AUTENTICADO',
  });
}

export class MonetizacaoPrototipo implements MonetizacaoApi {
  private readonly pagamentosPendentes = new Map<
    string,
    PagamentoCampeonatoIniciado
  >();

  constructor(
    private readonly obterContaAtivaId: (token: string) => string | null,
  ) {}

  private exigirContaAtivaId(accessToken: string): string {
    const contaId = this.obterContaAtivaId(accessToken);
    if (!contaId) throw erroNaoAutenticado();
    return contaId;
  }

  async consultarSituacaoComercial(
    accessToken: string,
  ): Promise<SituacaoComercialConta> {
    const contaId = this.exigirContaAtivaId(accessToken);
    const situacao = catalogoOrganizadorMock.obterSituacaoComercial(contaId);
    const campeonatosMock = catalogoOrganizadorMock.listarCampeonatos(
      contaId,
      [],
    );

    const primeiroPessoal = campeonatosMock.find(
      (item) => item.contexto.tipo === 'PESSOAL',
    );

    const campeonatos: ItemCampeonatoSituacaoComercial[] = campeonatosMock.map(
      (item) => {
        if (item.contexto.tipo === 'PREFEITURA') {
          return {
            id: String(item.id),
            nome: item.nome,
            situacaoComercial: 'AUTORIZADO',
            origemAutorizacao: 'ISENTO_PREFEITURA',
            pagamentoNecessario: false,
          };
        }

        const pagamentoConfirmado = situacao.pagamentos.some(
          (pagamento) =>
            pagamento.campeonatoId === item.id &&
            pagamento.estado === 'CONFIRMADO',
        );
        if (pagamentoConfirmado) {
          return {
            id: String(item.id),
            nome: item.nome,
            situacaoComercial: 'AUTORIZADO',
            origemAutorizacao: 'PAGAMENTO',
            pagamentoNecessario: false,
          };
        }

        if (primeiroPessoal && primeiroPessoal.id === item.id) {
          return {
            id: String(item.id),
            nome: item.nome,
            situacaoComercial: 'AUTORIZADO',
            origemAutorizacao: 'BENEFICIO',
            pagamentoNecessario: false,
          };
        }

        return {
          id: String(item.id),
          nome: item.nome,
          situacaoComercial: 'AUTORIZADO',
          origemAutorizacao: 'PAGAMENTO',
          pagamentoNecessario: false,
        };
      },
    );

    return {
      beneficioPrimeiroCampeonato: {
        estado: situacao.primeiroCampeonatoUtilizado
          ? 'CONSUMIDO'
          : 'DISPONIVEL',
        campeonatoId:
          situacao.primeiroCampeonatoUtilizado && primeiroPessoal
            ? String(primeiroPessoal.id)
            : null,
        consumidoEm: situacao.primeiroCampeonatoUtilizado
          ? '2026-06-01T12:00:00.000Z'
          : null,
      },
      campeonatos,
    };
  }

  async iniciarPagamentoCampeonato(
    campeonatoId: string,
    accessToken: string,
    idempotencyKey: string,
  ): Promise<PagamentoCampeonatoIniciado> {
    const contaId = this.exigirContaAtivaId(accessToken);
    const campeonato = catalogoOrganizadorMock.obterCampeonato(
      campeonatoId,
      contaId,
      [],
    );
    if (!campeonato) {
      throw new ErroApi({
        type: 'about:blank',
        title: 'Campeonato não encontrado',
        status: 404,
        codigo: 'RECURSO_NAO_ENCONTRADO',
      });
    }

    const chave = `${contaId}:${campeonatoId}:${idempotencyKey}`;
    const existente = this.pagamentosPendentes.get(chave);
    if (existente) return existente;

    const criado: PagamentoCampeonatoIniciado = {
      pagamentoId: `pag-prototipo-${campeonatoId}`,
      campeonatoId,
      estado: 'PENDENTE',
      valor: '99.90',
      moeda: 'BRL',
      checkoutUrl: `https://www.mercadopago.com.br/checkout/prototipo/${encodeURIComponent(campeonatoId)}`,
      expiraEm: '2026-12-31T23:59:59.000Z',
    };
    this.pagamentosPendentes.set(chave, criado);
    return criado;
  }

  async listarMeusPagamentos(
    accessToken: string,
    pagina = 1,
    tamanho = 20,
  ): Promise<PaginaPagamentosConta> {
    const contaId = this.exigirContaAtivaId(accessToken);
    const situacao = catalogoOrganizadorMock.obterSituacaoComercial(contaId);

    const itens: ItemPagamentoConta[] = situacao.pagamentos.map((item) => {
      const estado = mapearEstadoPagamentoMock(item.estado);
      return {
        pagamentoId: item.id,
        campeonato: {
          id: String(item.campeonatoId),
          nome: item.campeonato,
        },
        descricao: `Autorização do campeonato ${item.campeonato}`,
        valor: '99.90',
        moeda: 'BRL',
        estado,
        criadoEm: '2026-08-10T12:00:00.000Z',
        atualizadoEm: '2026-08-10T12:05:00.000Z',
        confirmadoEm:
          estado === 'CONFIRMADO' ? '2026-08-10T12:05:00.000Z' : null,
      };
    });

    const totalItens = itens.length;
    const totalPaginas = Math.max(1, Math.ceil(totalItens / tamanho));
    const inicio = (pagina - 1) * tamanho;

    return {
      itens: itens.slice(inicio, inicio + tamanho),
      pagina,
      tamanho,
      totalItens,
      totalPaginas,
    };
  }
}
