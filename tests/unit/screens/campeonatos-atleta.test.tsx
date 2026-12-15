import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProvedorModoAplicacao } from '@/contexts/modo-aplicacao';
import { ProvedorPerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { TelaCampeonatosAtleta } from '@/screens/atleta/campeonatos';
import type { PerfisLeaderboardsApi } from '@/services/perfis-leaderboards/perfis-leaderboards-api';

const mocks = vi.hoisted(() => ({
  listarMeusTimes: vi.fn(),
  listarConvitesRecebidosTime: vi.fn(),
  consultarCampeonato: vi.fn(),
}));

let sessaoAtual: {
  prototipo?: boolean;
  minhaConta: { nomeUsuario: string };
} = {
  minhaConta: { nomeUsuario: 'gabriel.silva' },
};

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    session: sessaoAtual,
    executarAutenticado: <T,>(op: (token: string) => Promise<T>) =>
      op('access-token'),
  }),
}));

vi.mock('@/contexts/times-api', () => ({
  useTimesApi: () => ({
    listarMeusTimes: mocks.listarMeusTimes,
  }),
}));

vi.mock('@/contexts/campeonatos-api', () => ({
  useCampeonatosApi: () => ({
    listarConvitesRecebidosTime: mocks.listarConvitesRecebidosTime,
    consultarCampeonato: mocks.consultarCampeonato,
  }),
}));

function criarPerfisApiMock(): PerfisLeaderboardsApi {
  return {
    consultarPerfilEsportivo: vi.fn(),
    listarHistoricoTimes: vi.fn(),
    listarHistoricoCampeonatos: vi.fn().mockResolvedValue({
      itens: [
        {
          campeonato: {
            id: 'camp-10',
            nome: 'Copa Franca Integrada',
            status: 'EM_ANDAMENTO',
          },
          time: { id: 'time-1', nome: 'Vila Nova FC', sigla: 'VNF' },
          inscritoEm: '2026-07-01T00:00:00.000Z',
          estatisticas: { partidas: 1, gols: 1, amarelos: 2, vermelhos: 0 },
        },
      ],
      pagina: 1,
      tamanho: 20,
      totalItens: 1,
      totalPaginas: 1,
    }),
    consultarLeaderboardAtletas: vi.fn(),
    consultarLeaderboardTimes: vi.fn(),
  };
}

describe('TelaCampeonatosAtleta', () => {
  beforeEach(() => {
    sessaoAtual = { minhaConta: { nomeUsuario: 'gabriel.silva' } };
    vi.clearAllMocks();
    mocks.listarMeusTimes.mockResolvedValue({
      itens: [],
      pagina: 1,
      tamanho: 100,
      totalItens: 0,
      totalPaginas: 0,
    });
    mocks.listarConvitesRecebidosTime.mockResolvedValue({
      itens: [],
      pagina: 1,
      tamanho: 100,
      totalItens: 0,
      totalPaginas: 0,
    });
  });

  it('lista participações reais com pluralização correta e rótulos claros para cartões', async () => {
    const api = criarPerfisApiMock();

    render(
      <ProvedorModoAplicacao modo="integrado">
        <ProvedorPerfisLeaderboardsApi api={api}>
          <TelaCampeonatosAtleta />
        </ProvedorPerfisLeaderboardsApi>
      </ProvedorModoAplicacao>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Copa Franca Integrada' }),
    ).toBeVisible();
    expect(screen.getByText('Vila Nova FC (VNF)')).toBeVisible();
    expect(
      screen.getByText(
        /1 partida · 1 gol · Cartões amarelos: 2 · Cartões vermelhos: 0/i,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Consultar campeonato' }),
    ).toHaveAttribute('href', '/campeonatos/camp-10');
    expect(api.listarHistoricoCampeonatos).toHaveBeenCalledWith(
      'gabriel.silva',
      1,
      20,
    );
  });

  it('exibe campeonatos em inscrições dos times do capitão com atalho para definir elenco', async () => {
    const api = criarPerfisApiMock();
    vi.mocked(api.listarHistoricoCampeonatos).mockResolvedValueOnce({
      itens: [],
      pagina: 1,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 1,
    });
    mocks.listarMeusTimes.mockResolvedValueOnce({
      itens: [
        {
          membroId: 'm-1',
          funcao: 'CAPITAO',
          entrouEm: '2026-01-01T00:00:00.000Z',
          time: {
            id: 'time-1',
            nome: 'Real Ribeirão',
            sigla: 'RRB',
            escudoUrl: null,
            status: 'ATIVO',
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    mocks.listarConvitesRecebidosTime.mockResolvedValueOnce({
      itens: [
        {
          conviteId: 'conv-1',
          campeonatoId: 'camp-insc',
          campeonatoNome: 'Liga em Inscrições',
          status: 'ACEITO',
          expiraEm: '2099-12-01T00:00:00.000Z',
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    mocks.consultarCampeonato.mockResolvedValueOnce({
      id: 'camp-insc',
      nome: 'Liga em Inscrições',
      status: 'EM_INSCRICOES',
      formato: 'PONTOS_CORRIDOS',
      municipio: { id: 'mun-1', nome: 'Ribeirão Preto', uf: 'SP' },
    });

    render(
      <ProvedorModoAplicacao modo="integrado">
        <ProvedorPerfisLeaderboardsApi api={api}>
          <TelaCampeonatosAtleta />
        </ProvedorPerfisLeaderboardsApi>
      </ProvedorModoAplicacao>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Liga em Inscrições' }),
      ).toBeVisible();
      expect(
        screen.getByRole('link', { name: 'Definir elenco do campeonato' }),
      ).toHaveAttribute('href', '/atleta/time/time-1#campeonatos-do-time');
    });
  });

  it('exibe estado vazio quando o atleta ainda não tem participações nem inscrições', async () => {
    const api = criarPerfisApiMock();
    vi.mocked(api.listarHistoricoCampeonatos).mockResolvedValueOnce({
      itens: [],
      pagina: 1,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 1,
    });

    render(
      <ProvedorModoAplicacao modo="integrado">
        <ProvedorPerfisLeaderboardsApi api={api}>
          <TelaCampeonatosAtleta />
        </ProvedorPerfisLeaderboardsApi>
      </ProvedorModoAplicacao>,
    );

    expect(
      await screen.findByText('Nenhum campeonato vinculado ainda'),
    ).toBeVisible();
  });

  it('exibe estado de erro quando falha ao consultar o histórico', async () => {
    const api = criarPerfisApiMock();
    vi.mocked(api.listarHistoricoCampeonatos).mockRejectedValueOnce(
      new Error('Falha'),
    );

    render(
      <ProvedorModoAplicacao modo="integrado">
        <ProvedorPerfisLeaderboardsApi api={api}>
          <TelaCampeonatosAtleta />
        </ProvedorPerfisLeaderboardsApi>
      </ProvedorModoAplicacao>,
    );

    expect(
      await screen.findByText('Não foi possível carregar seus campeonatos'),
    ).toBeVisible();
  });

  it('preserva os dados demonstrativos no modo protótipo', () => {
    sessaoAtual = {
      prototipo: true,
      minhaConta: { nomeUsuario: 'marcos' },
    };

    render(
      <ProvedorModoAplicacao modo="prototipo">
        <TelaCampeonatosAtleta />
      </ProvedorModoAplicacao>,
    );

    expect(screen.getByText('Copa Franca 2026')).toBeVisible();
  });
});
