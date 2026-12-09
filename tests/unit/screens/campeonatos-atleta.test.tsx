import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProvedorModoAplicacao } from '@/contexts/modo-aplicacao';
import { ProvedorPerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { TelaCampeonatosAtleta } from '@/screens/atleta/campeonatos';
import type { PerfisLeaderboardsApi } from '@/services/perfis-leaderboards/perfis-leaderboards-api';

let sessaoAtual: {
  prototipo?: boolean;
  minhaConta: { nomeUsuario: string };
} = {
  minhaConta: { nomeUsuario: 'gabriel.silva' },
};

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({ session: sessaoAtual }),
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
          estatisticas: { partidas: 5, gols: 3, amarelos: 1, vermelhos: 0 },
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
  });

  it('lista participações reais do atleta no modo integrado com link para o campeonato', async () => {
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
      screen.getByRole('link', { name: 'Consultar campeonato' }),
    ).toHaveAttribute('href', '/campeonatos/camp-10');
    expect(api.listarHistoricoCampeonatos).toHaveBeenCalledWith(
      'gabriel.silva',
      1,
      20,
    );
  });

  it('exibe estado vazio quando o atleta ainda não tem participações', async () => {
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
