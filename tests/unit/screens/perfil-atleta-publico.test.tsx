import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProvedorPerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { TelaPerfilAtleta } from '@/screens/publico/perfil-atleta';
import { ErroApi } from '@/services/api/problem-details';
import type { PerfisLeaderboardsApi } from '@/services/perfis-leaderboards/perfis-leaderboards-api';

let paramId = 'marcos.oliveira';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: paramId }),
}));

function criarPerfisApiMock(): PerfisLeaderboardsApi {
  return {
    consultarPerfilEsportivo: vi.fn().mockResolvedValue({
      nome: 'Marcos Oliveira',
      nomeUsuario: 'marcos.oliveira',
      idade: 29,
      municipio: { id: 'mun-1', nome: 'Franca', uf: 'SP' },
      fotoUrl: null,
      biografia: 'Atacante da várzea francana.',
      posicaoPrincipal: 'ATACANTE',
      estatisticas: {
        partidas: 18,
        vitorias: 11,
        empates: 4,
        derrotas: 3,
        gols: 14,
        defesasNormais: 0,
        penaltisDefendidos: 0,
        amarelos: 2,
        vermelhos: 0,
      },
      posicoesLeaderboard: [
        {
          recorte: 'GLOBAL',
          referenciaId: null,
          referenciaNome: null,
          posicao: 2,
          pontosTotais: 94,
        },
      ],
    }),
    listarHistoricoTimes: vi.fn().mockResolvedValue({
      itens: [
        {
          time: {
            id: 'time-1',
            nome: 'Vila Nova FC',
            sigla: 'VNF',
            status: 'ATIVO',
          },
          funcao: 'CAPITAO',
          iniciadoEm: '2025-02-01T00:00:00.000Z',
          encerradoEm: null,
        },
      ],
      pagina: 1,
      tamanho: 10,
      totalItens: 1,
      totalPaginas: 1,
    }),
    listarHistoricoCampeonatos: vi.fn().mockResolvedValue({
      itens: [
        {
          campeonato: {
            id: 'camp-1',
            nome: 'Copa Franca 2026',
            status: 'EM_ANDAMENTO',
          },
          time: { id: 'time-1', nome: 'Vila Nova FC', sigla: 'VNF' },
          inscritoEm: '2026-06-01T00:00:00.000Z',
          estatisticas: { partidas: 6, gols: 5, amarelos: 1, vermelhos: 0 },
        },
      ],
      pagina: 1,
      tamanho: 10,
      totalItens: 1,
      totalPaginas: 1,
    }),
    consultarLeaderboardAtletas: vi.fn(),
    consultarLeaderboardTimes: vi.fn(),
  };
}

describe('TelaPerfilAtleta', () => {
  beforeEach(() => {
    paramId = 'marcos.oliveira';
    vi.clearAllMocks();
  });

  it('carrega perfil esportivo, leaderboards, histórico de times e campeonatos no modo integrado', async () => {
    const api = criarPerfisApiMock();

    render(
      <ProvedorPerfisLeaderboardsApi api={api}>
        <TelaPerfilAtleta />
      </ProvedorPerfisLeaderboardsApi>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Marcos Oliveira' }),
    ).toBeVisible();
    expect(screen.getByText('18')).toBeVisible();
    expect(screen.getByText('14')).toBeVisible();
    expect(screen.getByText('#2')).toBeVisible();
    expect(screen.getByText('94 pts')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Copa Franca 2026' }),
    ).toHaveAttribute('href', '/campeonatos/camp-1');
    expect(api.consultarPerfilEsportivo).toHaveBeenCalledWith(
      'marcos.oliveira',
    );
  });

  it('exibe estado amigável quando o atleta retorna 404', async () => {
    const api = criarPerfisApiMock();
    vi.mocked(api.consultarPerfilEsportivo).mockRejectedValueOnce(
      new ErroApi({
        type: 'about:blank',
        title: 'Não encontrado',
        status: 404,
        codigo: 'RECURSO_NAO_ENCONTRADO',
      }),
    );

    render(
      <ProvedorPerfisLeaderboardsApi api={api}>
        <TelaPerfilAtleta />
      </ProvedorPerfisLeaderboardsApi>,
    );

    expect(await screen.findByText('Atleta não encontrado')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Voltar para atletas' }),
    ).toHaveAttribute('href', '/atletas');
  });

  it('mantém a consulta por id numérico no modo protótipo', () => {
    paramId = '1';
    render(<TelaPerfilAtleta prototipo />);

    expect(
      screen.getByRole('heading', { name: 'Marcos Oliveira' }),
    ).toBeVisible();
  });
});
