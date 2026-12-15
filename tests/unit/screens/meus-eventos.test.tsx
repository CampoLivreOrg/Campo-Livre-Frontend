import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaMeusEventos } from '@/screens/atleta/meus-eventos';
import { ErroApi } from '@/services/api/problem-details';

const mocks = vi.hoisted(() => ({
  listarMeusTimes: vi.fn(),
  listarAgenda: vi.fn(),
  consultarPartida: vi.fn(),
  consultarAdministracao: vi.fn(),
  consultarEscalacao: vi.fn(),
  salvarEscalacao: vi.fn(),
  consultarStatusPdfSumula: vi.fn(),
  baixarPdfSumula: vi.fn(),
  consultarElencoContextual: vi.fn(),
  listarTimesParticipantes: vi.fn(),
}));

vi.mock('@/contexts/times-api', () => ({
  useTimesApi: () => ({ listarMeusTimes: mocks.listarMeusTimes }),
}));

vi.mock('@/contexts/campeonatos-api', () => ({
  useCampeonatosApi: () => ({
    consultarElencoContextual: mocks.consultarElencoContextual,
    listarTimesParticipantes: mocks.listarTimesParticipantes,
  }),
}));

vi.mock('@/contexts/partidas-api', () => ({
  usePartidasApi: () => ({
    listarAgenda: mocks.listarAgenda,
    consultarPartida: mocks.consultarPartida,
    consultarAdministracao: mocks.consultarAdministracao,
    consultarEscalacao: mocks.consultarEscalacao,
    salvarEscalacao: mocks.salvarEscalacao,
    consultarStatusPdfSumula: mocks.consultarStatusPdfSumula,
    baixarPdfSumula: mocks.baixarPdfSumula,
  }),
}));

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    executarAutenticado: <T,>(operacao: (token: string) => Promise<T>) =>
      operacao('access-token'),
  }),
}));

const partida = {
  partidaId: 'partida-1',
  campeonato: { id: 'campeonato-1', nome: 'Copa Municipal' },
  faseId: 'fase-1',
  rodada: 2,
  mandante: { timeId: 'time-1', nome: 'Vila Nova FC', sigla: 'VNF' },
  visitante: { timeId: 'time-2', nome: 'Leões FC', sigla: 'LEO' },
  inicioEm: '2026-10-03T18:00:00.000Z',
  campo: { id: 'campo-1', nome: 'Estádio Municipal' },
  estado: 'AGENDADA' as const,
};

const elencoPadrao = {
  campeonatoId: 'campeonato-1',
  time: {
    id: 'time-1',
    nome: 'Vila Nova FC',
    sigla: 'VNF',
    statusParticipacao: 'ATIVO' as const,
  },
  limiteAtletasPorTime: 20,
  minimoAtletas: 7,
  atletas: [
    {
      atletaCampeonatoId: 'ac-1',
      membroTimeId: 'm-1',
      nomeUsuario: 'marcos',
      nomeExibicao: 'Marcos Oliveira',
      status: 'ATIVO' as const,
      inscritoEm: '2026-09-01T00:00:00.000Z',
    },
  ],
  quantidadeAtivos: 1,
  pendencias: [],
  atualizadoEm: '2026-09-01T00:00:00.000Z',
};

describe('Meus Eventos compartilhado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
        {
          membroId: 'membro-2',
          funcao: 'ATLETA',
          entrouEm: '2026-01-01T00:00:00.000Z',
          time: {
            id: 'time-2',
            nome: 'Leões FC',
            sigla: 'LEO',
            escudoUrl: null,
            status: 'ATIVO',
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 2,
      totalPaginas: 1,
    });
    mocks.listarAgenda.mockResolvedValue({
      itens: [partida],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
  });

  it('combina as agendas dos times da conta e remove partidas duplicadas', async () => {
    render(<TelaMeusEventos />);

    expect(await screen.findByText('Vila Nova FC × Leões FC')).toBeVisible();
    expect(screen.getAllByText('Vila Nova FC × Leões FC')).toHaveLength(1);
    expect(screen.getByText(/Copa Municipal · Rodada 2/i)).toBeVisible();
    expect(screen.getByText('Estádio Municipal')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ver partida' })).toHaveAttribute(
      'href',
      '/partidas/partida-1',
    );

    expect(mocks.listarMeusTimes).toHaveBeenCalledWith('access-token', 1, 100);
    expect(mocks.listarAgenda).toHaveBeenCalledWith({
      timeId: 'time-1',
      pagina: 1,
      tamanho: 100,
    });
    expect(mocks.listarAgenda).toHaveBeenCalledWith({
      timeId: 'time-2',
      pagina: 1,
      tamanho: 100,
    });
  });

  it('mostra estado vazio quando a conta não possui time', async () => {
    mocks.listarMeusTimes.mockResolvedValue({
      itens: [],
      pagina: 1,
      tamanho: 100,
      totalItens: 0,
      totalPaginas: 0,
    });

    render(<TelaMeusEventos />);

    expect(
      await screen.findByRole('heading', { name: 'Nenhum evento encontrado' }),
    ).toBeVisible();
    expect(mocks.listarAgenda).not.toHaveBeenCalled();
  });

  it('mostra erro honesto sem recorrer a dados demonstrativos', async () => {
    mocks.listarMeusTimes.mockRejectedValue(new Error('indisponível'));

    render(<TelaMeusEventos />);

    await waitFor(() =>
      expect(
        screen.getByRole('heading', {
          name: 'Não foi possível carregar a agenda',
        }),
      ).toBeVisible(),
    );
    expect(
      screen.queryByText('Vila Nova FC × Leões FC'),
    ).not.toBeInTheDocument();
  });

  it('resolve timeCampeonatoId pelo detalhe público sem chamar /administracao e salva escalação', async () => {
    mocks.consultarElencoContextual.mockResolvedValue(elencoPadrao);
    mocks.consultarPartida.mockResolvedValue({
      partidaId: 'partida-1',
      mandante: {
        timeId: 'time-1',
        timeCampeonatoId: 'tc-mandante-1',
        nome: 'Vila Nova FC',
        sigla: 'VNF',
        escudoUrl: null,
      },
      visitante: {
        timeId: 'time-2',
        timeCampeonatoId: 'tc-visitante-2',
        nome: 'Leões FC',
        sigla: 'LEO',
        escudoUrl: null,
      },
    });
    mocks.consultarEscalacao.mockRejectedValue(new Error('not found'));
    mocks.salvarEscalacao.mockResolvedValue({
      partidaId: 'partida-1',
      timeCampeonatoId: 'tc-mandante-1',
      estado: 'RASCUNHO',
      bloqueada: false,
      atletas: [],
      versao: 1,
      atualizadaEm: '2026-10-03T17:00:00.000Z',
    });

    render(<TelaMeusEventos />);

    fireEvent.click(await screen.findByRole('button', { name: 'Escalação' }));
    expect(await screen.findByText('Marcos Oliveira')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar escalação' }));

    await waitFor(() =>
      expect(mocks.salvarEscalacao).toHaveBeenCalledWith(
        'partida-1',
        'tc-mandante-1',
        'access-token',
        {
          atletas: [
            expect.objectContaining({
              atletaCampeonatoId: 'ac-1',
              situacao: 'TITULAR',
              posicaoUsada: 'GOLEIRO',
              ordem: 1,
            }),
          ],
        },
      ),
    );
    expect(mocks.consultarAdministracao).not.toHaveBeenCalled();
  });

  it('usa fallback de listarTimesParticipantes quando detalhe não traz timeCampeonatoId e exige goleiro', async () => {
    mocks.consultarElencoContextual.mockResolvedValue(elencoPadrao);
    mocks.consultarPartida.mockResolvedValue({
      partidaId: 'partida-1',
      mandante: { timeId: 'time-1', nome: 'Vila Nova FC', sigla: 'VNF' },
      visitante: { timeId: 'time-2', nome: 'Leões FC', sigla: 'LEO' },
    });
    mocks.listarTimesParticipantes.mockResolvedValue({
      itens: [
        {
          timeId: 'time-1',
          timeCampeonatoId: 'tc-fallback-1',
          nome: 'Vila Nova FC',
          sigla: 'VNF',
          escudoUrl: null,
          statusParticipacao: 'ATIVO',
          ordemInscricao: 1,
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    mocks.consultarEscalacao.mockRejectedValue(new Error('not found'));

    render(<TelaMeusEventos />);

    fireEvent.click(await screen.findByRole('button', { name: 'Escalação' }));
    expect(await screen.findByText('Marcos Oliveira')).toBeVisible();

    fireEvent.change(screen.getByLabelText('Posição de Marcos Oliveira'), {
      target: { value: 'ATACANTE' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar escalação' }));

    expect(
      await screen.findByText(/pelo menos um atleta na posição de Goleiro/i),
    ).toBeVisible();
    expect(mocks.salvarEscalacao).not.toHaveBeenCalled();
    expect(mocks.consultarAdministracao).not.toHaveBeenCalled();
  });

  it('traduz erro NAO_AUTORIZADO da API sem exibir código técnico cru', async () => {
    mocks.consultarElencoContextual.mockResolvedValue(elencoPadrao);
    mocks.consultarPartida.mockResolvedValue({
      partidaId: 'partida-1',
      mandante: { timeId: 'time-1', timeCampeonatoId: 'tc-1' },
      visitante: { timeId: 'time-2', timeCampeonatoId: 'tc-2' },
    });
    mocks.consultarEscalacao.mockRejectedValue(new Error('not found'));
    mocks.salvarEscalacao.mockRejectedValue(
      new ErroApi({
        type: 'about:blank',
        title: 'Não autorizado',
        status: 403,
        codigo: 'NAO_AUTORIZADO',
        detail: 'NAO_AUTORIZADO',
      }),
    );

    render(<TelaMeusEventos />);

    fireEvent.click(await screen.findByRole('button', { name: 'Escalação' }));
    expect(await screen.findByText('Marcos Oliveira')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar escalação' }));

    expect(
      await screen.findByText(
        /Apenas o capitão ativo deste time pode salvar a escalação/i,
      ),
    ).toBeVisible();
    expect(screen.queryByText('NAO_AUTORIZADO')).not.toBeInTheDocument();
  });

  it('permite ao capitão baixar PDF oficial em partidas ENCERRADA_SUMULA', async () => {
    mocks.listarAgenda.mockResolvedValue({
      itens: [{ ...partida, estado: 'ENCERRADA_SUMULA' }],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    mocks.consultarStatusPdfSumula.mockResolvedValue({
      partidaId: 'partida-1',
      sumulaId: 'sumula-1',
      status: 'GERADO',
      tentativas: 1,
      geradoEm: '2026-10-03T20:00:00.000Z',
      podeBaixar: true,
    });
    mocks.baixarPdfSumula.mockResolvedValue({
      blob: new Blob(['pdf'], { type: 'application/pdf' }),
      filename: 'sumula-partida-1.pdf',
    });
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:sumula');
    URL.revokeObjectURL = vi.fn();

    try {
      render(<TelaMeusEventos />);

      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Baixar súmula oficial (PDF)',
        }),
      );
      await waitFor(() =>
        expect(mocks.baixarPdfSumula).toHaveBeenCalledWith(
          'partida-1',
          'access-token',
        ),
      );
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});
