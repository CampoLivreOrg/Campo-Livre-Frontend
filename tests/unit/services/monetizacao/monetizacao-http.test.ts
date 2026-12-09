import { describe, expect, it, vi } from 'vitest';

import { MonetizacaoHttp } from '@/services/monetizacao/monetizacao-http';

describe('MonetizacaoHttp', () => {
  it('consulta a situação comercial autenticada da conta', async () => {
    const response = {
      beneficioPrimeiroCampeonato: {
        estado: 'DISPONIVEL',
        campeonatoId: null,
        consumidoEm: null,
      },
      campeonatos: [],
    };
    const request = vi.fn().mockResolvedValue(response);
    const api = new MonetizacaoHttp({ request });

    await expect(api.consultarSituacaoComercial('token-abc')).resolves.toEqual(
      response,
    );

    expect(request).toHaveBeenCalledWith('/minha-conta/situacao-comercial', {
      accessToken: 'token-abc',
    });
  });

  it('inicia pagamento de campeonato com Idempotency-Key e body vazio', async () => {
    const response = {
      pagamentoId: 'pag-1',
      campeonatoId: 'camp-1',
      estado: 'PENDENTE',
      valor: '99.90',
      moeda: 'BRL',
      checkoutUrl: 'https://mercadopago.com.br/checkout/123',
      expiraEm: '2026-10-01T15:00:00.000Z',
    };
    const request = vi.fn().mockResolvedValue(response);
    const api = new MonetizacaoHttp({ request });

    await expect(
      api.iniciarPagamentoCampeonato('camp-1', 'token-abc', 'chave-idem-1'),
    ).resolves.toEqual(response);

    expect(request).toHaveBeenCalledWith('/campeonatos/camp-1/pagamentos', {
      method: 'POST',
      accessToken: 'token-abc',
      headers: { 'Idempotency-Key': 'chave-idem-1' },
      body: {},
    });
  });

  it('lista histórico paginado de pagamentos do organizador', async () => {
    const response = {
      itens: [
        {
          pagamentoId: 'pag-1',
          campeonato: { id: 'camp-1', nome: 'Copa Franca' },
          descricao: 'Autorização do campeonato Copa Franca',
          valor: '99.90',
          moeda: 'BRL',
          estado: 'CONFIRMADO',
          criadoEm: '2026-08-10T12:00:00.000Z',
          atualizadoEm: '2026-08-10T12:05:00.000Z',
          confirmadoEm: '2026-08-10T12:05:00.000Z',
        },
      ],
      pagina: 2,
      tamanho: 10,
      totalItens: 1,
      totalPaginas: 1,
    };
    const request = vi.fn().mockResolvedValue(response);
    const api = new MonetizacaoHttp({ request });

    await expect(api.listarMeusPagamentos('token-abc', 2, 10)).resolves.toEqual(
      response,
    );

    expect(request).toHaveBeenCalledWith(
      '/minha-conta/pagamentos?pagina=2&tamanho=10',
      { accessToken: 'token-abc' },
    );
  });
});
