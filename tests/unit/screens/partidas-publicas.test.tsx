import type { ContextType } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaDetalhesPartida } from '@/screens/publico/detalhes-partida';
import { TelaPartidas } from '@/screens/publico/partidas';
import { ContextoSessao } from '@/stores/sessao';

type ValorContextoSessao = NonNullable<ContextType<typeof ContextoSessao>>;

const listarAgenda = vi.fn();
const consultarPartida = vi.fn();
const consultarEscalacao = vi.fn();
const consultarStatusPdfSumula = vi.fn();
const baixarPdfSumula = vi.fn();
const listarCampeonatosPublicos = vi.fn();
const partidasApi = {
  listarAgenda,
  consultarPartida,
  consultarEscalacao,
  consultarStatusPdfSumula,
  baixarPdfSumula,
};
const campeonatosApi = { listarCampeonatosPublicos };

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'partida-publica-1' }),
}));
vi.mock('@/contexts/partidas-api', () => ({
  usePartidasApi: () => partidasApi,
}));
vi.mock('@/contexts/campeonatos-api', () => ({
  useCampeonatosApi: () => campeonatosApi,
}));

function criarSessaoAutenticada(): ValorContextoSessao {
  return {
    hydrated: true,
    session: {
      accessToken: 'token-capitao',
      sessionId: 'sessao-1',
      account: {
        id: 'u-1',
        name: 'Capitão A',
        email: 'cap@teste.local',
        username: 'capitao_a',
      },
      prototipo: false,
    },
    executarAutenticado: <T,>(req: (token: string) => Promise<T>) =>
      req('token-capitao'),
  } as unknown as ValorContextoSessao;
}

describe('Partidas públicas', () => {
  beforeEach(() => {
    listarAgenda.mockReset();
    consultarPartida.mockReset();
    consultarEscalacao.mockReset();
    consultarStatusPdfSumula.mockReset();
    baixarPdfSumula.mockReset();
    listarCampeonatosPublicos.mockReset().mockResolvedValue({
      itens: [
        {
          id: 'camp-1',
          nome: 'Copa do Contrato',
          status: 'EM_ANDAMENTO',
          municipio: { id: 'm-1', nome: 'Franca', uf: 'SP' },
        },
      ],
      pagina: 1,
      tamanho: 50,
      totalItens: 1,
      totalPaginas: 1,
    });
  });

  it('carrega a agenda pela porta pública sem catálogo local e permite filtrar por período, campeonato e estado', async () => {
    listarAgenda.mockResolvedValue({
      itens: [
        {
          partidaId: 'partida-publica-1',
          campeonato: { id: 'camp-1', nome: 'Copa do Contrato' },
          faseId: 'fase-1',
          rodada: 3,
          mandante: { timeId: 'time-1', nome: 'Leões', sigla: 'LEO' },
          visitante: { timeId: 'time-2', nome: 'Tigres', sigla: 'TIG' },
          inicioEm: '2030-09-01T18:00:00.000Z',
          campo: { id: 'campo-1', nome: 'Estádio Municipal' },
          estado: 'AGENDADA',
        },
      ],
      pagina: 1,
      tamanho: 20,
      totalItens: 1,
      totalPaginas: 1,
    });

    render(<TelaPartidas />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando partidas');
    expect(
      await screen.findByRole('link', { name: /Copa do Contrato/ }),
    ).toBeVisible();
    expect(screen.getByText('Leões')).toBeVisible();
    expect(screen.queryByText('Copa Franca 2026')).not.toBeInTheDocument();
    expect(listarAgenda).toHaveBeenCalledWith(
      { pagina: 1, tamanho: 20 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Todas' }));
    await waitFor(() =>
      expect(listarAgenda).toHaveBeenLastCalledWith(
        expect.objectContaining({
          pagina: 1,
          tamanho: 20,
          inicioDe: '2000-01-01T00:00:00.000Z',
          inicioAte: '2099-12-31T23:59:59.000Z',
        }),
        expect.any(Object),
      ),
    );

    fireEvent.change(screen.getByLabelText('Estado'), {
      target: { value: 'ENCERRADA_WO' },
    });
    await waitFor(() =>
      expect(listarAgenda).toHaveBeenLastCalledWith(
        expect.objectContaining({
          estado: 'ENCERRADA_WO',
        }),
        expect.any(Object),
      ),
    );
  });

  it('carrega o detalhe e o resultado definitivo pela porta pública', async () => {
    consultarPartida.mockResolvedValue({
      partidaId: 'partida-publica-1',
      campeonato: { id: 'camp-1', nome: 'Copa do Contrato' },
      fase: { id: 'fase-1', nome: 'Final', tipo: 'MATA_MATA' },
      grupo: null,
      rodada: 1,
      confrontoId: 'confronto-1',
      mandante: {
        timeId: 'time-1',
        nome: 'Leões',
        sigla: 'LEO',
        escudoUrl: null,
      },
      visitante: {
        timeId: 'time-2',
        nome: 'Tigres',
        sigla: 'TIG',
        escudoUrl: null,
      },
      agendamento: {
        inicioEm: '2030-09-01T18:00:00.000Z',
        campo: { id: 'campo-1', nome: 'Estádio Municipal' },
      },
      estado: 'ENCERRADA_WO',
      motivoPublico: 'DESISTENCIA',
      resultado: {
        tipo: 'WO',
        placarRegulamentar: { mandante: 3, visitante: 0 },
        placarProrrogacao: null,
        placarPenaltis: null,
      },
      sumulaPublica: null,
    });

    render(<TelaDetalhesPartida />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando partida');
    expect(
      await screen.findByText('Copa do Contrato · Final · Rodada 1'),
    ).toBeVisible();
    expect(screen.getByLabelText('Placar: 3 a 0')).toBeVisible();
    expect(screen.getByText('Encerrada por WO')).toBeVisible();
    expect(
      screen.queryByText(/seguem suas rotas e regras próprias/i),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(consultarPartida).toHaveBeenCalledWith(
        'partida-publica-1',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
  });

  it('exibe eventos, escalações públicas e permite baixar PDF oficial quando autenticado', async () => {
    consultarPartida.mockResolvedValue({
      partidaId: 'partida-publica-1',
      campeonato: { id: 'camp-1', nome: 'Copa do Contrato' },
      fase: { id: 'fase-1', nome: 'Final', tipo: 'MATA_MATA' },
      grupo: null,
      rodada: 1,
      confrontoId: null,
      mandante: {
        timeId: 'time-1',
        timeCampeonatoId: 'tc-1',
        nome: 'Leões',
        sigla: 'LEO',
        escudoUrl: null,
      },
      visitante: {
        timeId: 'time-2',
        timeCampeonatoId: 'tc-2',
        nome: 'Tigres',
        sigla: 'TIG',
        escudoUrl: null,
      },
      agendamento: { inicioEm: null, campo: null },
      estado: 'ENCERRADA_SUMULA',
      motivoPublico: null,
      resultado: {
        tipo: 'SUMULA',
        placarRegulamentar: { mandante: 2, visitante: 1 },
        placarProrrogacao: null,
        placarPenaltis: null,
      },
      sumulaPublica: {
        gols: [{ autor: 'Ana Gol', time: 'Leões', minuto: 12 }],
        cartoes: [
          {
            jogador: 'Bia Cartão',
            time: 'Tigres',
            minuto: 44,
            tipo: 'amarelo',
          },
        ],
        substituicoes: [
          {
            time: 'Leões',
            minuto: 61,
            sai: 'Carla Sai',
            entra: 'Dani Entra',
          },
        ],
      },
    });
    consultarEscalacao.mockResolvedValue({
      partidaId: 'partida-publica-1',
      timeCampeonatoId: 'tc-1',
      visibilidade: 'PUBLICA',
      bloqueada: true,
      atletas: [
        {
          atletaCampeonatoId: 'ac-1',
          nomeUsuario: 'ana_gol',
          nomeExibicao: 'Ana Gol',
          situacao: 'TITULAR',
          posicaoUsada: 'ATACANTE',
          numeroCamisa: 9,
          ordem: 1,
        },
      ],
      versao: 1,
      atualizadaEm: '2026-10-01T12:00:00.000Z',
    });
    consultarStatusPdfSumula.mockResolvedValue({
      partidaId: 'partida-publica-1',
      sumulaId: 'sum-1',
      status: 'GERADO',
      tentativas: 1,
      geradoEm: '2026-10-01T12:10:00.000Z',
      podeBaixar: true,
    });
    baixarPdfSumula.mockResolvedValue({
      blob: new Blob(['pdf'], { type: 'application/pdf' }),
      filename: 'sumula-partida-publica-1.pdf',
    });
    const criarUrl = vi.fn().mockReturnValue('blob:sumula');
    const revogarUrl = vi.fn();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: criarUrl,
      revokeObjectURL: revogarUrl,
    });

    render(
      <ContextoSessao.Provider value={criarSessaoAutenticada()}>
        <TelaDetalhesPartida />
      </ContextoSessao.Provider>,
    );

    expect(await screen.findByRole('heading', { name: 'Gols' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Cartões' })).toHaveTextContent(
      'Bia Cartão',
    );
    expect(
      screen.getByRole('region', { name: 'Substituições' }),
    ).toHaveTextContent('Carla Sai → Dani Entra');
    expect(screen.getByRole('heading', { name: 'Escalações' })).toBeVisible();
    const botaoPdf = await screen.findByRole('button', {
      name: /Baixar súmula oficial \(PDF\)/i,
    });
    fireEvent.click(botaoPdf);
    await waitFor(() =>
      expect(baixarPdfSumula).toHaveBeenCalledWith(
        'partida-publica-1',
        'token-capitao',
      ),
    );
  });

  it('mostra o resultado do jogo e da disputa por pênaltis na súmula', async () => {
    consultarPartida.mockResolvedValue({
      partidaId: 'partida-publica-1',
      campeonato: { id: 'camp-1', nome: 'Copa do Contrato' },
      fase: { id: 'fase-1', nome: 'Final', tipo: 'MATA_MATA' },
      grupo: null,
      rodada: 1,
      confrontoId: 'confronto-1',
      mandante: {
        timeId: 'time-1',
        nome: 'Leões',
        sigla: 'LEO',
        escudoUrl: null,
      },
      visitante: {
        timeId: 'time-2',
        nome: 'Tigres',
        sigla: 'TIG',
        escudoUrl: null,
      },
      agendamento: { inicioEm: null, campo: null },
      estado: 'ENCERRADA_SUMULA',
      motivoPublico: null,
      resultado: {
        tipo: 'SUMULA',
        placarRegulamentar: { mandante: 1, visitante: 1 },
        placarProrrogacao: null,
        placarPenaltis: { mandante: 4, visitante: 3 },
      },
      sumulaPublica: null,
    });

    render(<TelaDetalhesPartida />);

    const resumo = await screen.findByRole('region', {
      name: 'Resumo da partida',
    });
    expect(resumo).toHaveTextContent('Placar no jogo: 1 × 1');
    expect(resumo).toHaveTextContent('Pênaltis: 4 × 3');
  });
});
