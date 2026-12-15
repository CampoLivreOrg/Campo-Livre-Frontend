import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProvedorPerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { TelaAtletas } from '@/screens/publico/atletas';
import type { PerfisLeaderboardsApi } from '@/services/perfis-leaderboards/perfis-leaderboards-api';

const listarMunicipios = vi.fn().mockResolvedValue({
  itens: [
    { id: 'mun-franca', nome: 'Franca', uf: 'SP', codigoIbge: '3516200' },
  ],
  pagina: 1,
  tamanho: 100,
  totalItens: 1,
  totalPaginas: 1,
});

const listarCampeonatosPublicos = vi.fn().mockResolvedValue({
  itens: [
    {
      id: 'camp-1',
      nome: 'Copa Franca 2026',
      status: 'EM_ANDAMENTO',
      municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
    },
  ],
  pagina: 1,
  tamanho: 50,
  totalItens: 1,
  totalPaginas: 1,
});

vi.mock('@/contexts/municipios-api', () => ({
  useMunicipiosApi: () => ({ listarMunicipios }),
}));

vi.mock('@/contexts/campeonatos-api', () => ({
  useCampeonatosApi: () => ({ listarCampeonatosPublicos }),
}));

function criarPerfisApiMock(): PerfisLeaderboardsApi {
  return {
    consultarPerfilEsportivo: vi.fn(),
    listarHistoricoTimes: vi.fn(),
    listarHistoricoCampeonatos: vi.fn(),
    consultarLeaderboardAtletas: vi.fn().mockResolvedValue({
      recorte: 'GLOBAL',
      itens: [
        {
          posicao: 1,
          jogador: {
            nome: 'Marcos Oliveira',
            nomeUsuario: 'marcos.oliveira',
            fotoUrl: null,
            anonimo: false,
          },
          timeContextual: null,
          pontosTotais: 85,
        },
        {
          posicao: 2,
          jogador: {
            nome: 'Jogador anônimo',
            nomeUsuario: null,
            fotoUrl: null,
            anonimo: true,
          },
          timeContextual: null,
          pontosTotais: 60,
        },
      ],
      pagina: 1,
      tamanho: 20,
      totalItens: 2,
      totalPaginas: 1,
    }),
    consultarLeaderboardTimes: vi.fn().mockResolvedValue({
      recorte: 'GLOBAL',
      itens: [
        {
          posicao: 1,
          time: {
            id: 'time-1',
            nome: 'Vila Nova FC',
            sigla: 'VNF',
            status: 'ATIVO',
          },
          pontosTotais: 120,
        },
      ],
      pagina: 1,
      tamanho: 20,
      totalItens: 1,
      totalPaginas: 1,
    }),
  };
}

describe('TelaAtletas (leaderboards integrados e protótipo)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('preserva o catálogo demonstrativo no modo protótipo', () => {
    render(<TelaAtletas prototipo />);

    expect(screen.getByText('Marcos Oliveira')).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Marcos Oliveira/i }),
    ).toHaveAttribute('href', '/atletas/1');
  });

  it('carrega leaderboard global de atletas e alterna para ranking de times', async () => {
    const perfisApi = criarPerfisApiMock();

    render(
      <ProvedorPerfisLeaderboardsApi api={perfisApi}>
        <TelaAtletas />
      </ProvedorPerfisLeaderboardsApi>,
    );

    const linkAtleta = await screen.findByRole('link', {
      name: 'Marcos Oliveira',
    });
    expect(linkAtleta).toHaveAttribute('href', '/atletas/marcos.oliveira');
    expect(screen.getByText('Perfil anônimo')).toBeVisible();
    expect(perfisApi.consultarLeaderboardAtletas).toHaveBeenCalledWith({
      recorte: 'GLOBAL',
      pagina: 1,
      tamanho: 20,
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Ranking de times' }));

    const linkTime = await screen.findByRole('link', { name: 'Vila Nova FC' });
    expect(linkTime).toHaveAttribute('href', '/times/time-1');
    expect(perfisApi.consultarLeaderboardTimes).toHaveBeenCalledWith({
      recorte: 'GLOBAL',
      pagina: 1,
      tamanho: 20,
    });
  });

  it('inicia recorte municipal em Todos os municípios, filtra ao selecionar e exibe legenda de pontuação', async () => {
    const perfisApi = criarPerfisApiMock();

    render(
      <ProvedorPerfisLeaderboardsApi api={perfisApi}>
        <TelaAtletas />
      </ProvedorPerfisLeaderboardsApi>,
    );

    await screen.findByRole('link', { name: 'Marcos Oliveira' });
    expect(
      screen.getByText(/Vitória \+1 · Gol \+3 · Pênalti defendido \+3/),
    ).toBeVisible();
    expect(screen.getByText(/3\/1\/0/)).toBeVisible();

    fireEvent.change(screen.getByLabelText('Recorte'), {
      target: { value: 'MUNICIPIO' },
    });
    const selectMunicipio = screen.getByLabelText('Município');
    expect(selectMunicipio).toHaveValue('');

    fireEvent.change(selectMunicipio, {
      target: { value: 'mun-franca' },
    });

    await waitFor(() =>
      expect(perfisApi.consultarLeaderboardAtletas).toHaveBeenCalledWith({
        recorte: 'MUNICIPIO',
        municipioId: 'mun-franca',
        pagina: 1,
        tamanho: 20,
      }),
    );
  });

  it('exibe estado de erro quando a API falha', async () => {
    const perfisApi = criarPerfisApiMock();
    vi.mocked(perfisApi.consultarLeaderboardAtletas).mockRejectedValueOnce(
      new Error('Falha'),
    );

    render(
      <ProvedorPerfisLeaderboardsApi api={perfisApi}>
        <TelaAtletas />
      </ProvedorPerfisLeaderboardsApi>,
    );

    expect(
      await screen.findByText('Não foi possível carregar o ranking'),
    ).toBeVisible();
  });
});
