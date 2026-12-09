import type {
  PagamentoCampeonatoIniciado,
  PaginaPagamentosConta,
  SituacaoComercialConta,
} from '@/types/api/monetizacao';

export interface MonetizacaoApi {
  consultarSituacaoComercial(
    accessToken: string,
  ): Promise<SituacaoComercialConta>;
  iniciarPagamentoCampeonato(
    campeonatoId: string,
    accessToken: string,
    idempotencyKey: string,
  ): Promise<PagamentoCampeonatoIniciado>;
  listarMeusPagamentos(
    accessToken: string,
    pagina?: number,
    tamanho?: number,
  ): Promise<PaginaPagamentosConta>;
}
