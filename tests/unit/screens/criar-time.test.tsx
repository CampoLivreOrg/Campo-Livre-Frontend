import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaCriarTime } from '@/screens/atleta/criar-time';

const push = vi.fn();
const criarTime = vi.fn().mockResolvedValue({ id: 'time-criado' });
const listarMunicipios = vi.fn().mockResolvedValue({
  itens: [
    {
      id: 'municipio-1',
      nome: 'Franca',
      uf: 'SP',
      codigoIbge: '3516200',
    },
  ],
  pagina: 1,
  tamanho: 100,
  totalItens: 1,
  totalPaginas: 1,
});
const executarAutenticado = <T,>(operacao: (token: string) => Promise<T>) =>
  operacao('access-token');
const timesApi = { criarTime };
const municipiosApi = { listarMunicipios };

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/contexts/times-api', () => ({ useTimesApi: () => timesApi }));
vi.mock('@/contexts/municipios-api', () => ({
  useMunicipiosApi: () => municipiosApi,
}));
vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({ executarAutenticado }),
}));

describe('TelaCriarTime', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inicia com município vazio e exibe validação inline com aria-invalid para campos fora do padrão', async () => {
    render(<TelaCriarTime />);
    await screen.findByRole('option', { name: 'Franca/SP' });

    const selectMunicipio = screen.getByLabelText('Município');
    expect(selectMunicipio).toHaveValue('');

    fireEvent.change(screen.getByLabelText('Nome do time'), {
      target: { value: 'AB' },
    });
    fireEvent.change(screen.getByLabelText('Sigla'), {
      target: { value: '12' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar Time' }));

    expect(
      await screen.findByText('O nome deve ter entre 3 e 120 caracteres.'),
    ).toBeVisible();
    expect(
      screen.getByText(
        'A sigla deve conter exatamente 3 letras maiúsculas de A a Z (ex.: AFR).',
      ),
    ).toBeVisible();
    expect(screen.getByText('Selecione um município da lista.')).toBeVisible();
    expect(screen.getByLabelText('Nome do time')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByLabelText('Sigla')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(selectMunicipio).toHaveAttribute('aria-invalid', 'true');
    expect(criarTime).not.toHaveBeenCalled();
  });

  it('cria pela porta com Município do catálogo selecionado explicitamente e navega para a gestão', async () => {
    render(<TelaCriarTime />);
    await screen.findByRole('option', { name: 'Franca/SP' });

    fireEvent.change(screen.getByLabelText('Nome do time'), {
      target: { value: '  Leões   da Vila ' },
    });
    fireEvent.change(screen.getByLabelText('Sigla'), {
      target: { value: 'lev' },
    });
    fireEvent.change(screen.getByLabelText('Município'), {
      target: { value: 'municipio-1' },
    });
    fireEvent.change(screen.getByLabelText('Descrição pública'), {
      target: { value: '  Time comunitário  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar Time' }));

    await waitFor(() => expect(criarTime).toHaveBeenCalledTimes(1));
    expect(criarTime).toHaveBeenCalledWith(
      'access-token',
      {
        nome: 'Leões da Vila',
        sigla: 'LEV',
        municipioId: 'municipio-1',
        descricao: 'Time comunitário',
      },
      expect.any(String),
    );
    expect(push).toHaveBeenCalledWith('/atleta/time/time-criado');
  });
});
