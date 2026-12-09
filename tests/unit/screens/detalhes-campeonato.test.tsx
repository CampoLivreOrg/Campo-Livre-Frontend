import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaDetalhesCampeonato } from '@/screens/publico/detalhes-campeonato';

const mocks = vi.hoisted(() => ({
  consultarCampeonato: vi.fn(),
  consultarFases: vi.fn(),
  consultarHistoricoCampeonato: vi.fn(),
  listarAgenda: vi.fn(),
  consultarClassificacao: vi.fn(),
  consultarPartida: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'camp-1' }),
}));

const campeonatosApi = {
  consultarCampeonato: mocks.consultarCampeonato,
  consultarFases: mocks.consultarFases,
  consultarHistoricoCampeonato: mocks.consultarHistoricoCampeonato,
};

const partidasApi = {
  listarAgenda: mocks.listarAgenda,
  consultarClassificacao: mocks.consultarClassificacao,
  consultarPartida: mocks.consultarPartida,
};

vi.mock('@/contexts/campeonatos-api', () => ({
  useCampeonatosApi: () => campeonatosApi,
}));

vi.mock('@/contexts/partidas-api', () => ({
  usePartidasApi: () => partidasApi,
}));

describe('TelaDetalhesCampeonato', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.consultarCampeonato.mockResolvedValue({
      id: 'camp-1',
      nome: 'Copa Municipal',
      status: 'ENCERRADO',
      formato: 'GRUPOS_E_MATA_MATA',
      municipio: { id: 'mun-1', nome: 'Franca', uf: 'SP' },
    });
    mocks.consultarFases.mockResolvedValue({
      campeonatoId: 'camp-1',
      versaoConfiguracao: 2,
      fases: [
        {
          faseId: 'fase-grupos',
          nome: 'Fase de grupos',
          ordem: 1,
          tipo: 'GRUPOS',
          quantidadeTurnos: 1,
          classificadosPorGrupo: 2,
          grupos: [
            { grupoId: 'grupo-a', nome: 'Grupo A', ordem: 1 },
            { grupoId: 'grupo-b', nome: 'Grupo B', ordem: 2 },
          ],
          statusMaterializacao: 'GERADA',
        },
        {
          faseId: 'fase-mata',
          nome: 'Mata-mata',
          ordem: 2,
          tipo: 'MATA_MATA',
          quantidadeTurnos: null,
          classificadosPorGrupo: null,
          grupos: [],
          statusMaterializacao: 'GERADA',
        },
      ],
    });
    mocks.listarAgenda.mockResolvedValue({
      itens: [],
      pagina: 1,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 0,
    });
    mocks.consultarHistoricoCampeonato.mockResolvedValue({
      campeonatoId: 'camp-1',
      status: 'ENCERRADO',
      participantes: [{ timeId: 't-1', nome: 'Atlético Francano' }],
      resultadosDerivados: true,
    });
    mocks.consultarClassificacao.mockImplementation(
      async (_id: string, faseId: string, grupoId?: string) => {
        if (faseId === 'fase-mata') {
          return {
            campeonatoId: 'camp-1',
            faseId: 'fase-mata',
            grupoId: null,
            tipoProjecao: 'CHAVEAMENTO',
            estadoProjecao: 'DEFINITIVA',
            criteriosAplicados: [],
            linhas: [],
            confrontos: [
              {
                confrontoId: 'conf-1',
                rodada: 1,
                ordem: 1,
                estado: 'DEFINIDO',
                timeA: { timeId: 't-1', nome: 'Atlético Francano' },
                timeB: { timeId: 't-2', nome: 'União Mogiana' },
                partidas: [
                  {
                    partidaId: 'p-1',
                    estado: 'ENCERRADA_SUMULA',
                    placarRegulamentar: { mandante: 2, visitante: 1 },
                    placarProrrogacao: null,
                    placarPenaltis: null,
                  },
                ],
                classificadoTimeId: 't-1',
                confrontoDestinoId: null,
                posicaoDestino: null,
              },
            ],
            atualizadoEm: '2026-10-01T12:00:00.000Z',
          };
        }
        return {
          campeonatoId: 'camp-1',
          faseId,
          grupoId: grupoId ?? null,
          tipoProjecao: 'CLASSIFICACAO',
          estadoProjecao: 'DEFINITIVA',
          criteriosAplicados: ['PONTOS'],
          linhas: [
            {
              posicao: 1,
              timeId: grupoId === 'grupo-b' ? 't-2' : 't-1',
              nome:
                grupoId === 'grupo-b' ? 'União Mogiana' : 'Atlético Francano',
              jogos: 3,
              vitorias: 3,
              empates: 0,
              derrotas: 0,
              golsPro: 7,
              golsContra: 1,
              saldoGols: 6,
              pontos: 9,
              classificado: true,
            },
          ],
          confrontos: [],
          atualizadoEm: '2026-10-01T12:00:00.000Z',
        };
      },
    );
  });

  it('alterna grupos e fases, renderiza chaveamento e exibe histórico em campeonato encerrado', async () => {
    render(<TelaDetalhesCampeonato />);

    expect(
      await screen.findByRole('heading', { name: 'Histórico oficial' }),
    ).toBeVisible();
    expect(mocks.consultarHistoricoCampeonato).toHaveBeenCalledWith('camp-1');
    expect(mocks.consultarClassificacao).toHaveBeenCalledWith(
      'camp-1',
      'fase-grupos',
      'grupo-a',
      expect.any(Object),
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Grupo B' }));
    expect(await screen.findByText('União Mogiana')).toBeVisible();
    expect(mocks.consultarClassificacao).toHaveBeenCalledWith(
      'camp-1',
      'fase-grupos',
      'grupo-b',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Mata-mata' }));
    expect(
      await screen.findByRole('heading', { name: 'Chaveamento' }),
    ).toBeVisible();
    expect(screen.getByText('Atlético Francano × União Mogiana')).toBeVisible();
    expect(screen.getByText('Classificado: Atlético Francano')).toBeVisible();
    await waitFor(() =>
      expect(mocks.consultarClassificacao).toHaveBeenCalledWith(
        'camp-1',
        'fase-mata',
        undefined,
      ),
    );
  });
});
