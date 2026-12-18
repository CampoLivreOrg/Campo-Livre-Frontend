import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaLogin } from '@/screens/publico/login';
import { ErroApi } from '@/services/api/problem-details';

const useSessaoMock = vi.fn();
const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => '/entrar',
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => useSessaoMock(),
}));

describe('TelaLogin', () => {
  beforeEach(() => {
    useSessaoMock.mockReturnValue({
      hydrated: true,
      status: 'visitante',
      signIn: vi.fn(),
      erroSessao: 'Sua conta não está disponível para acesso.',
    });
  });

  it('informa o motivo seguro do encerramento da sessão', () => {
    render(<TelaLogin />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Sua conta não está disponível para acesso.',
    );
  });

  it('associa erros de validação aos campos conhecidos do login', async () => {
    useSessaoMock.mockReturnValue({
      hydrated: true,
      status: 'visitante',
      signIn: vi.fn().mockRejectedValue(
        new ErroApi({
          type: 'about:blank',
          title: 'Dados inválidos',
          status: 400,
          codigo: 'DADOS_INVALIDOS',
          erros: [
            { campo: 'email', mensagem: 'Informe um e-mail válido.' },
            { campo: 'senha', mensagem: 'A senha é obrigatória.' },
          ],
        }),
      ),
      erroSessao: null,
    });
    render(<TelaLogin />);

    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'teste@campo.com' },
    });
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'senha' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Informe um e-mail válido.')).toBeVisible();
    expect(screen.getByText('A senha é obrigatória.')).toBeVisible();
    expect(screen.getByLabelText('E-mail')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByLabelText('Senha')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('usa returnTo interno seguro e ignora destinos externos após login', async () => {
    pushMock.mockReset();
    const signIn = vi.fn().mockResolvedValue({ sessionId: 's-1' });
    useSessaoMock.mockReturnValue({
      hydrated: true,
      status: 'visitante',
      signIn,
      erroSessao: null,
    });

    window.history.replaceState(
      {},
      '',
      '/login?returnTo=%2Fminha-conta%3Faba%3Ddados',
    );
    const { unmount } = render(<TelaLogin />);
    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'a@b.com' },
    });
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'Senha123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith('/minha-conta?aba=dados'),
    );
    unmount();

    pushMock.mockReset();
    window.history.replaceState({}, '', '/login?returnTo=//malicioso.test');
    render(<TelaLogin />);
    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'a@b.com' },
    });
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'Senha123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/minha-area'));
  });
});
