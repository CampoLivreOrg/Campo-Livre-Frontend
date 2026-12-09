import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaMinhaArea } from '@/screens/conta/minha-area';

const mocks = vi.hoisted(() => ({
  listarMeusTimes: vi.fn(),
  listarMinhasPrefeituras: vi.fn(),
  reconciliarVinculosTimes: vi.fn(),
  reconciliarVinculosPrefeituras: vi.fn(),
  sessionCapabilities: [] as Array<'atleta' | 'organizador' | 'prefeitura'>,
  institutionalOrganizationIds: [] as string[],
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/contexts/times-api', () => ({
  useTimesApi: () => ({ listarMeusTimes: mocks.listarMeusTimes }),
}));

vi.mock('@/contexts/prefeituras-api', () => ({
  usePrefeiturasApi: () => ({
    listarMinhasPrefeituras: mocks.listarMinhasPrefeituras,
  }),
}));

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    hydrated: true,
    enableOrganizer: vi.fn(),
    switchContext: vi.fn(),
    executarAutenticado: <T,>(operacao: (token: string) => Promise<T>) =>
      operacao('access-token'),
    reconciliarVinculosTimes: mocks.reconciliarVinculosTimes,
    reconciliarVinculosPrefeituras: mocks.reconciliarVinculosPrefeituras,
    session: {
      sessionId: 'conta-integrada',
      prototipo: false,
      account: {
        id: 'conta-integrada',
        name: 'Atleta Integrado',
        email: 'atleta@example.test',
        type: 'pessoa',
      },
      minhaConta: {
        id: 'conta-integrada',
        nome: 'Atleta Integrado',
        email: 'atleta@example.test',
        administrador: false,
        organizadorHabilitado: false,
      },
      capabilities: mocks.sessionCapabilities,
      activeContext: null,
      links: {
        teamIds: [],
        captainTeamIds: [],
        createdTeams: [],
        organizedChampionshipIds: [],
        institutionalOrganizationIds: mocks.institutionalOrganizationIds,
      },
    },
  }),
}));

describe('Minha área integrada com vínculos de time e prefeitura', () => {
  beforeEach(() => {
    mocks.listarMeusTimes.mockReset();
    mocks.listarMinhasPrefeituras.mockReset();
    mocks.reconciliarVinculosTimes.mockReset();
    mocks.reconciliarVinculosPrefeituras.mockReset();
    mocks.sessionCapabilities = [];
    mocks.institutionalOrganizationIds = [];
  });

  it('consulta projeções privadas e reconcilia atleta/capitão e prefeituras ativas', async () => {
    mocks.listarMeusTimes.mockResolvedValue({
      itens: [
        {
          membroId: 'membro-1',
          funcao: 'CAPITAO',
          entrouEm: '2026-01-01T00:00:00.000Z',
          time: {
            id: 'time-1',
            nome: 'Vila Nova FC',
            sigla: 'VNF',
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
    mocks.listarMinhasPrefeituras.mockResolvedValue({
      itens: [
        {
          membroId: 'pref-membro-1',
          papel: 'RESPONSAVEL',
          iniciadoEm: '2026-01-01T00:00:00.000Z',
          prefeitura: {
            id: 'prefeitura-ativa',
            nomeOficial: 'Prefeitura Municipal de Franca',
            status: 'ATIVA',
            municipio: { id: 'mun-1', nome: 'Franca', uf: 'SP' },
            emailContatoPublico: 'esportes@franca.sp.gov.br',
            telefoneContatoPublico: null,
          },
        },
        {
          membroId: 'pref-membro-2',
          papel: 'MEMBRO',
          iniciadoEm: '2026-01-01T00:00:00.000Z',
          prefeitura: {
            id: 'prefeitura-inativa',
            nomeOficial: 'Prefeitura Inativa',
            status: 'INATIVA',
            municipio: { id: 'mun-2', nome: 'Restinga', uf: 'SP' },
            emailContatoPublico: 'contato@restinga.sp.gov.br',
            telefoneContatoPublico: null,
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 2,
      totalPaginas: 1,
    });

    render(<TelaMinhaArea />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando sua conta e seus vínculos',
    );
    await waitFor(() =>
      expect(mocks.reconciliarVinculosTimes).toHaveBeenCalledWith([
        { timeId: 'time-1', funcao: 'CAPITAO' },
      ]),
    );
    expect(mocks.reconciliarVinculosPrefeituras).toHaveBeenCalledWith([
      'prefeitura-ativa',
    ]);
    expect(mocks.listarMeusTimes).toHaveBeenCalledWith('access-token', 1, 100);
    expect(mocks.listarMinhasPrefeituras).toHaveBeenCalledWith(
      'access-token',
      1,
      100,
    );
  });

  it('exibe o contexto Prefeitura no modo integrado quando a sessão possui vínculo ativo', async () => {
    mocks.sessionCapabilities = ['prefeitura'];
    mocks.institutionalOrganizationIds = ['prefeitura-ativa'];
    mocks.listarMeusTimes.mockResolvedValue({
      itens: [],
      pagina: 1,
      tamanho: 100,
      totalItens: 0,
      totalPaginas: 0,
    });
    mocks.listarMinhasPrefeituras.mockResolvedValue({
      itens: [
        {
          membroId: 'pref-membro-1',
          papel: 'RESPONSAVEL',
          iniciadoEm: '2026-01-01T00:00:00.000Z',
          prefeitura: {
            id: 'prefeitura-ativa',
            nomeOficial: 'Prefeitura Municipal de Franca',
            status: 'ATIVA',
            municipio: { id: 'mun-1', nome: 'Franca', uf: 'SP' },
            emailContatoPublico: 'esportes@franca.sp.gov.br',
            telefoneContatoPublico: null,
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });

    render(<TelaMinhaArea />);

    expect(
      await screen.findByRole('article', { name: 'Contexto de Prefeitura' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('link', { name: 'Entrar em um time' }),
    ).not.toBeInTheDocument();
  });
});
