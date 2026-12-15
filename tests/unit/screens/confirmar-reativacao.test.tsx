import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ProvedorAutenticacaoApi } from '@/contexts/autenticacao-api';
import { TelaConfirmarReativacao } from '@/screens/publico/confirmar-reativacao';
import { ErroApi } from '@/services/api/problem-details';
import type { AutenticacaoApi } from '@/services/autenticacao/autenticacao-api';

it('remove o token da URL e confirma a reativação sem criar sessão', async () => {
  window.history.replaceState(
    {},
    '',
    '/confirmar-reativacao?token=token-opaco',
  );
  const confirmarReativacaoConta = vi.fn().mockResolvedValue({
    contaReativada: true,
    eliminacaoCancelada: true,
    novoLoginNecessario: true,
  });

  render(
    <ProvedorAutenticacaoApi
      api={{ confirmarReativacaoConta } as unknown as AutenticacaoApi}
    >
      <TelaConfirmarReativacao />
    </ProvedorAutenticacaoApi>,
  );

  await waitFor(() =>
    expect(confirmarReativacaoConta).toHaveBeenCalledWith('token-opaco'),
  );
  expect(window.location.search).toBe('');
  expect(
    screen.getByRole('heading', { name: 'Conta reativada' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute(
    'href',
    '/login',
  );
});

it('exibe erro específico para 409 TOKEN_JA_UTILIZADO sem mostrar sucesso', async () => {
  window.history.replaceState(
    {},
    '',
    '/confirmar-reativacao?token=token-usado',
  );
  const confirmarReativacaoConta = vi.fn().mockRejectedValue(
    new ErroApi({
      type: 'about:blank',
      title: 'Conflito',
      status: 409,
      codigo: 'TOKEN_JA_UTILIZADO',
    }),
  );

  render(
    <ProvedorAutenticacaoApi
      api={{ confirmarReativacaoConta } as unknown as AutenticacaoApi}
    >
      <TelaConfirmarReativacao />
    </ProvedorAutenticacaoApi>,
  );

  expect(
    await screen.findByText('Este link de reativação já foi utilizado.'),
  ).toBeVisible();
  expect(
    screen.queryByRole('heading', { name: 'Conta reativada' }),
  ).not.toBeInTheDocument();
});
