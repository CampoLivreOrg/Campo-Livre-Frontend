import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GerenciarConvitesTime } from '@/components/times/gerenciar-convites-time';

const listarConvitesEnviados = vi.fn();
const cancelarConvite = vi.fn();
const reenviarConvite = vi.fn();

const api = {
  listarConvitesEnviados,
  cancelarConvite,
  reenviarConvite,
};

vi.mock('@/contexts/times-api', () => ({
  useTimesApi: () => api,
}));
const executarAutenticado = <T,>(
  operacao: (token: string) => Promise<T>,
): Promise<T> => operacao('access-token');

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({ executarAutenticado }),
}));

describe('GerenciarConvitesTime', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarConvitesEnviados.mockResolvedValue({
      itens: [
        {
          conviteId: 'convite-1',
          destinatario: {
            usuarioId: 'usuario-1',
            nome: 'Marina Souza',
            nomeUsuario: 'marina',
            fotoUrl: null,
            emailMascarado: 'm***@example.test',
          },
          status: 'PENDENTE',
          enviadoEm: '2030-01-01T12:00:00.000Z',
          reenviadoEm: null,
          expiraEm: '2030-01-08T12:00:00.000Z',
          acoesPermitidas: ['REENVIAR', 'CANCELAR'],
        },
      ],
      pagina: 1,
      tamanho: 20,
      totalItens: 1,
      totalPaginas: 1,
    });
    cancelarConvite.mockResolvedValue({
      conviteId: 'convite-1',
      status: 'CANCELADO',
      canceladoEm: '2030-01-02T12:00:00.000Z',
      canceladoPorUsuarioId: 'capitao-1',
    });
    reenviarConvite.mockResolvedValue({
      conviteId: 'convite-1',
      status: 'PENDENTE',
      linkCompartilhavel: 'http://localhost:3002/convites-time/novo-token',
      expiraEm: '2030-01-09T12:00:00.000Z',
      emailEnvioAceito: true,
    });
  });

  it('recupera e exibe convites pendentes após montar', async () => {
    render(<GerenciarConvitesTime timeId="time-1" />);

    expect(await screen.findByText('Marina Souza')).toBeVisible();
    expect(screen.getByText('m***@example.test')).toBeVisible();
    expect(listarConvitesEnviados).toHaveBeenCalledWith(
      'time-1',
      'access-token',
      1,
      20,
    );
  });

  it('exibe link com botão Copiar link ao reenviar e exige confirmação para cancelar', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<GerenciarConvitesTime timeId="time-1" />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Reenviar convite para Marina Souza',
      }),
    );

    const botaoCopiar = await screen.findByRole('button', {
      name: 'Copiar link',
    });
    fireEvent.click(botaoCopiar);
    expect(await screen.findByText('Link copiado!')).toBeVisible();
    expect(writeText).toHaveBeenCalledWith(
      'http://localhost:3002/convites-time/novo-token',
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cancelar convite para Marina Souza',
      }),
    );
    expect(cancelarConvite).not.toHaveBeenCalled();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirmar cancelamento' }),
    );
    await waitFor(() =>
      expect(cancelarConvite).toHaveBeenCalledWith(
        'time-1',
        'convite-1',
        'access-token',
      ),
    );
  });
});
