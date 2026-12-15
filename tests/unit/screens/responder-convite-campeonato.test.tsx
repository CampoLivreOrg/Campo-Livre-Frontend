import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaResponderConviteCampeonato } from '@/screens/atleta/responder-convite-campeonato';
import { ErroApi } from '@/services/api/problem-details';

const mocks = vi.hoisted(() => ({
  aceitarConviteCampeonato: vi.fn(),
  recusarConviteCampeonato: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ token: 'tok-camp-123' }),
}));

vi.mock('@/contexts/campeonatos-api', () => ({
  useCampeonatosApi: () => ({
    aceitarConviteCampeonato: mocks.aceitarConviteCampeonato,
    recusarConviteCampeonato: mocks.recusarConviteCampeonato,
  }),
}));

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    executarAutenticado: <T,>(op: (token: string) => Promise<T>) =>
      op('token-capitao'),
  }),
}));

describe('TelaResponderConviteCampeonato', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('confirma aceite do convite de campeonato via token', async () => {
    mocks.aceitarConviteCampeonato.mockResolvedValue({
      campeonatoId: 'camp-1',
      timeId: 'time-1',
      statusParticipacao: 'ATIVO',
      ordemInscricao: 2,
    });

    render(<TelaResponderConviteCampeonato />);

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirmar aceite' }),
    );

    await waitFor(() =>
      expect(mocks.aceitarConviteCampeonato).toHaveBeenCalledWith(
        'tok-camp-123',
        'token-capitao',
      ),
    );
    expect(
      await screen.findByText(/participação confirmada no campeonato/i),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Definir elenco do campeonato' }),
    ).toHaveAttribute('href', '/atleta/time/time-1#campeonatos-do-time');
  });

  it('trata convite já respondido (409) ocultando botões de resposta', async () => {
    mocks.aceitarConviteCampeonato.mockRejectedValueOnce(
      new ErroApi({
        type: 'about:blank',
        title: 'Conflito',
        status: 409,
        codigo: 'ESTADO_INCOMPATIVEL',
      }),
    );

    render(<TelaResponderConviteCampeonato />);

    fireEvent.click(screen.getByRole('button', { name: 'Aceitar convite' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirmar aceite' }),
    );

    expect(await screen.findByText(/já foi respondido/i)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Aceitar convite' }),
    ).not.toBeInTheDocument();
  });

  it('confirma recusa e trata erro 403', async () => {
    mocks.recusarConviteCampeonato.mockRejectedValueOnce(
      new ErroApi({
        type: 'about:blank',
        title: 'Não autorizado',
        status: 403,
        codigo: 'NAO_AUTORIZADO',
      }),
    );

    render(<TelaResponderConviteCampeonato />);

    fireEvent.click(screen.getByRole('button', { name: 'Recusar convite' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirmar recusa' }),
    );

    expect(
      await screen.findByText(/apenas o capitão ativo do time convidado/i),
    ).toBeVisible();
  });
});
