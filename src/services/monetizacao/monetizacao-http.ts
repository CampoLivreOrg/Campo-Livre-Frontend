import type { MonetizacaoApi } from '@/services/monetizacao/monetizacao-api';
import type {
  PagamentoCampeonatoIniciado,
  PaginaPagamentosConta,
  SituacaoComercialConta,
} from '@/types/api/monetizacao';

type ClienteMonetizacao = {
  request<T>(path: string, options?: Record<string, unknown>): Promise<T>;
};

export class MonetizacaoHttp implements MonetizacaoApi {
  constructor(private readonly client: ClienteMonetizacao) {}

  consultarSituacaoComercial(
    accessToken: string,
  ): Promise<SituacaoComercialConta> {
    return this.client.request<SituacaoComercialConta>(
      '/minha-conta/situacao-comercial',
      { accessToken },
    );
  }

  iniciarPagamentoCampeonato(
    campeonatoId: string,
    accessToken: string,
    idempotencyKey: string,
  ): Promise<PagamentoCampeonatoIniciado> {
    return this.client.request<PagamentoCampeonatoIniciado>(
      `/campeonatos/${encodeURIComponent(campeonatoId)}/pagamentos`,
      {
        method: 'POST',
        accessToken,
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {},
      },
    );
  }

  listarMeusPagamentos(
    accessToken: string,
    pagina = 1,
    tamanho = 20,
  ): Promise<PaginaPagamentosConta> {
    const query = new URLSearchParams({
      pagina: String(pagina),
      tamanho: String(tamanho),
    });
    return this.client.request<PaginaPagamentosConta>(
      `/minha-conta/pagamentos?${query.toString()}`,
      { accessToken },
    );
  }
}
