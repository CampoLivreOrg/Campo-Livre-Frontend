import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ErroApi } from '@/services/api/problem-details';
import { TelaGerenciarCampo } from '@/screens/prefeitura/gerenciar-campo';

const consultarCampo = vi.fn();
const atualizarCampo = vi.fn();
const alterarEstadoOperacional = vi.fn();
const listarMinhasPrefeituras = vi.fn();
const executarAutenticado = <T,>(operacao: (token: string) => Promise<T>) =>
  operacao('access-token');

const camposApi = { consultarCampo };
const gestaoCamposApi = { atualizarCampo, alterarEstadoOperacional };
const prefeiturasApi = { listarMinhasPrefeituras };

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'campo-1' }),
}));
vi.mock('@/contexts/campos-api', () => ({
  useCamposApi: () => camposApi,
}));
vi.mock('@/contexts/gestao-campos-api', () => ({
  useGestaoCamposApi: () => gestaoCamposApi,
}));
vi.mock('@/contexts/prefeituras-api', () => ({
  usePrefeiturasApi: () => prefeiturasApi,
}));
vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({ executarAutenticado }),
}));

const campo = {
  id: 'campo-1',
  nome: 'Estádio Municipal',
  descricao: 'Campo público',
  endereco: 'Rua do Campo, 100',
  municipio: { id: 'municipio-1', nome: 'Franca', uf: 'SP' },
  statusOperacional: 'ATIVO' as const,
  prefeitura: {
    nomeOficial: 'Prefeitura Municipal de Franca',
    emailInstitucional: 'esporte@example.test',
  },
  aviso: 'Cadastro informativo.',
};

describe('TelaGerenciarCampo', () => {
  beforeEach(() => {
    consultarCampo.mockReset().mockResolvedValue(campo);
    listarMinhasPrefeituras.mockReset().mockResolvedValue({
      itens: [
        {
          membroId: 'membro-1',
          papel: 'RESPONSAVEL',
          iniciadoEm: '2026-01-01T00:00:00.000Z',
          prefeitura: {
            id: 'pref-1',
            nomeOficial: 'Prefeitura Municipal de Franca',
            status: 'ATIVA',
            municipio: { id: 'municipio-1', nome: 'Franca', uf: 'SP' },
            emailContatoPublico: 'esporte@example.test',
            telefoneContatoPublico: null,
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    atualizarCampo.mockReset().mockResolvedValue({
      id: 'campo-1',
      nome: 'Estádio reformado',
      descricao: null,
      endereco: 'Rua Nova, 20',
      atualizadoEm: '2026-09-17T12:00:00.000Z',
    });
    alterarEstadoOperacional.mockReset().mockResolvedValue({
      id: 'campo-1',
      statusOperacional: 'EM_MANUTENCAO',
      estadoAnterior: 'ATIVO',
      alterado: true,
      alteradoEm: '2026-09-17T12:00:00.000Z',
    });
  });

  it('edita o Campo conhecido e recarrega a projeção persistida', async () => {
    consultarCampo.mockResolvedValueOnce(campo).mockResolvedValueOnce({
      ...campo,
      nome: 'Estádio reformado',
      descricao: null,
      endereco: 'Rua Nova, 20',
    });
    render(<TelaGerenciarCampo />);

    fireEvent.change(await screen.findByLabelText('Nome do campo'), {
      target: { value: ' Estádio reformado ' },
    });
    fireEvent.change(screen.getByLabelText('Endereço completo'), {
      target: { value: ' Rua Nova, 20 ' },
    });
    fireEvent.change(screen.getByLabelText('Descrição pública'), {
      target: { value: ' ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(atualizarCampo).toHaveBeenCalledTimes(1));
    expect(atualizarCampo).toHaveBeenCalledWith('campo-1', 'access-token', {
      nome: 'Estádio reformado',
      endereco: 'Rua Nova, 20',
      descricao: null,
    });
    expect(consultarCampo).toHaveBeenCalledTimes(2);
    expect(await screen.findByDisplayValue('Estádio reformado')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Campo atualizado.');
  });

  it('exige motivo e confirmação antes de alterar o estado operacional', async () => {
    consultarCampo.mockResolvedValueOnce(campo).mockResolvedValueOnce({
      ...campo,
      statusOperacional: 'EM_MANUTENCAO',
    });
    render(<TelaGerenciarCampo />);

    await screen.findByDisplayValue('Estádio Municipal');
    fireEvent.change(screen.getByLabelText('Novo estado operacional'), {
      target: { value: 'EM_MANUTENCAO' },
    });
    fireEvent.change(screen.getByLabelText('Motivo da alteração'), {
      target: { value: ' Reparo do gramado ' },
    });

    const submit = screen.getByRole('button', { name: 'Alterar estado' });
    expect(submit).toBeDisabled();
    fireEvent.click(
      screen.getByLabelText('Confirmo a alteração do estado operacional'),
    );
    fireEvent.click(submit);

    await waitFor(() =>
      expect(alterarEstadoOperacional).toHaveBeenCalledWith(
        'campo-1',
        'access-token',
        {
          statusOperacional: 'EM_MANUTENCAO',
          motivo: 'Reparo do gramado',
          confirmacao: true,
        },
      ),
    );
    expect(consultarCampo).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Estado operacional atualizado.',
    );
  });

  it('desabilita edição quando a conta é MEMBRO e exibe detalhe de PARTIDA_BLOQUEANTE_ASSOCIADA', async () => {
    listarMinhasPrefeituras.mockResolvedValueOnce({
      itens: [
        {
          membroId: 'membro-2',
          papel: 'MEMBRO',
          iniciadoEm: '2026-01-01T00:00:00.000Z',
          prefeitura: {
            id: 'pref-1',
            nomeOficial: 'Prefeitura Municipal de Franca',
            status: 'ATIVA',
            municipio: { id: 'municipio-1', nome: 'Franca', uf: 'SP' },
            emailContatoPublico: 'esporte@example.test',
            telefoneContatoPublico: null,
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    const { unmount } = render(<TelaGerenciarCampo />);
    expect(
      await screen.findByText(
        'Somente o responsável pela prefeitura pode alterar campos.',
      ),
    ).toBeVisible();
    expect(screen.getByLabelText('Nome do campo')).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    ).toBeDisabled();
    unmount();

    alterarEstadoOperacional.mockRejectedValueOnce(
      new ErroApi({
        type: 'about:blank',
        title: 'Conflito',
        status: 409,
        codigo: 'PARTIDA_BLOQUEANTE_ASSOCIADA',
      }),
    );
    render(<TelaGerenciarCampo />);
    await screen.findByDisplayValue('Estádio Municipal');
    fireEvent.change(screen.getByLabelText('Motivo da alteração'), {
      target: { value: 'Reforma' },
    });
    fireEvent.click(
      screen.getByLabelText('Confirmo a alteração do estado operacional'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Alterar estado' }));
    expect(
      await screen.findByText(/partida agendada ou em andamento associada/i),
    ).toBeVisible();
  });
});
