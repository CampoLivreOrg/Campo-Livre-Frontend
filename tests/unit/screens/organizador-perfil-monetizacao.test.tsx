import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProvedorModoAplicacao } from '@/contexts/modo-aplicacao';
import { ProvedorMonetizacaoApi } from '@/layouts/provedores-aplicacao';
import { TelaPerfilOrganizador } from '@/screens/organizador/perfil';
import { ErroApi } from '@/services/api/problem-details';
import type { MonetizacaoApi } from '@/services/monetizacao/monetizacao-api';

let sessaoAtual: {
  prototipo?: boolean;
  account: { name: string };
} = {
  account: { name: 'Marcos Organizador' },
};

const listarCampeonatosAdministrados = vi.fn().mockResolvedValue({
  itens: [
    {
      campeonatoId: 'camp-2',
      nome: 'Copa Extra 2026',
      status: 'EM_INSCRICOES',
      contexto: 'PESSOAL',
      prefeitura: null,
      vinculo: { funcao: 'RESPONSAVEL', status: 'ATIVO' },
      permissoes: ['CONSULTAR'],
      atualizadoEm: '2026-08-28T20:00:00Z',
    },
  ],
  pagina: 1,
  tamanho: 20,
  totalItens: 1,
  totalPaginas: 1,
});

vi.mock('@/contexts/campeonatos-api', () => ({
  useCampeonatosApi: () => ({ listarCampeonatosAdministrados }),
}));

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    hydrated: true,
    session: sessaoAtual,
    executarAutenticado: <T,>(acao: (token: string) => Promise<T>) =>
      acao('token-org'),
  }),
}));

function criarMonetizacaoApiMock(): MonetizacaoApi {
  return {
    consultarSituacaoComercial: vi.fn().mockResolvedValue({
      beneficioPrimeiroCampeonato: {
        estado: 'CONSUMIDO',
        campeonatoId: 'camp-1',
        consumidoEm: '2026-06-01T12:00:00.000Z',
      },
      campeonatos: [
        {
          id: 'camp-1',
          nome: 'Copa Gratuita',
          situacaoComercial: 'AUTORIZADO',
          origemAutorizacao: 'BENEFICIO',
          pagamentoNecessario: false,
        },
        {
          id: 'camp-2',
          nome: 'Copa Extra 2026',
          situacaoComercial: 'AGUARDANDO_PAGAMENTO',
          origemAutorizacao: null,
          pagamentoNecessario: true,
        },
      ],
    }),
    iniciarPagamentoCampeonato: vi.fn().mockResolvedValue({
      pagamentoId: 'pag-novo',
      campeonatoId: 'camp-2',
      estado: 'PENDENTE',
      valor: '99.90',
      moeda: 'BRL',
      checkoutUrl: 'https://www.mercadopago.com.br/checkout/pag-novo',
      expiraEm: '2026-10-01T18:00:00.000Z',
    }),
    listarMeusPagamentos: vi.fn().mockResolvedValue({
      itens: [
        {
          pagamentoId: 'pag-hist-1',
          campeonato: { id: 'camp-0', nome: 'Copa Passada' },
          descricao: 'Autorização do campeonato Copa Passada',
          valor: '99.90',
          moeda: 'BRL',
          estado: 'CONFIRMADO',
          criadoEm: '2026-05-01T12:00:00.000Z',
          atualizadoEm: '2026-05-01T12:10:00.000Z',
          confirmadoEm: '2026-05-01T12:10:00.000Z',
        },
      ],
      pagina: 1,
      tamanho: 10,
      totalItens: 1,
      totalPaginas: 1,
    }),
  };
}

describe('TelaPerfilOrganizador — monetização integrada e protótipo', () => {
  beforeEach(() => {
    sessaoAtual = { account: { name: 'Marcos Organizador' } };
    vi.clearAllMocks();
  });

  it('exibe benefício do 1º campeonato, campeonatos comerciais, pagamentos e inicia checkout com Idempotency-Key', async () => {
    const api = criarMonetizacaoApiMock();

    render(
      <ProvedorModoAplicacao modo="integrado">
        <ProvedorMonetizacaoApi api={api}>
          <TelaPerfilOrganizador />
        </ProvedorMonetizacaoApi>
      </ProvedorModoAplicacao>,
    );

    expect(await screen.findByText('Consumido')).toBeVisible();
    expect(screen.getByText('Copa Gratuita')).toBeVisible();
    expect(screen.getByText('Aguardando pagamento')).toBeVisible();
    expect(screen.getByText('Copa Passada')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Iniciar pagamento' }));

    const linkCheckout = await screen.findByRole('link', {
      name: /Abrir checkout no Mercado Pago/i,
    });
    expect(linkCheckout).toHaveAttribute(
      'href',
      'https://www.mercadopago.com.br/checkout/pag-novo',
    );
    expect(api.iniciarPagamentoCampeonato).toHaveBeenCalledWith(
      'camp-2',
      'token-org',
      expect.any(String),
    );
  });

  it('trata 503 PROVEDOR_INDISPONIVEL com mensagem clara ao iniciar pagamento', async () => {
    const api = criarMonetizacaoApiMock();
    vi.mocked(api.iniciarPagamentoCampeonato).mockRejectedValueOnce(
      new ErroApi({
        type: 'about:blank',
        title: 'Provedor indisponível',
        status: 503,
        codigo: 'PROVEDOR_INDISPONIVEL',
      }),
    );

    render(
      <ProvedorModoAplicacao modo="integrado">
        <ProvedorMonetizacaoApi api={api}>
          <TelaPerfilOrganizador />
        </ProvedorMonetizacaoApi>
      </ProvedorModoAplicacao>,
    );

    const botao = await screen.findByRole('button', {
      name: 'Iniciar pagamento',
    });
    fireEvent.click(botao);

    expect(
      await screen.findByText(/provedor de pagamento está temporariamente/i),
    ).toBeVisible();
  });

  it('trata conflito 409 CHECKOUT_JA_PENDENTE com mensagem clara', async () => {
    const api = criarMonetizacaoApiMock();
    vi.mocked(api.iniciarPagamentoCampeonato).mockRejectedValueOnce(
      new ErroApi({
        type: 'about:blank',
        title: 'Conflito',
        status: 409,
        codigo: 'CHECKOUT_JA_PENDENTE',
      }),
    );

    render(
      <ProvedorModoAplicacao modo="integrado">
        <ProvedorMonetizacaoApi api={api}>
          <TelaPerfilOrganizador />
        </ProvedorMonetizacaoApi>
      </ProvedorModoAplicacao>,
    );

    const botao = await screen.findByRole('button', {
      name: 'Iniciar pagamento',
    });
    fireEvent.click(botao);

    await waitFor(() =>
      expect(
        screen.getByText(
          /Já existe um checkout pendente para este campeonato/i,
        ),
      ).toBeVisible(),
    );
  });

  it('mantém aviso estático de demonstração no modo protótipo', async () => {
    sessaoAtual = { prototipo: true, account: { name: 'Marcos Protótipo' } };

    render(
      <ProvedorModoAplicacao modo="prototipo">
        <TelaPerfilOrganizador />
      </ProvedorModoAplicacao>,
    );

    expect(
      await screen.findByText(/não publica uma projeção recuperável/i),
    ).toBeVisible();
  });
});
