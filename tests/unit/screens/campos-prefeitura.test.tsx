import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ModoAplicacao } from '@/config/modo-aplicacao';
import { TelaCamposPrefeitura } from '@/screens/prefeitura/campos';

const mocks = vi.hoisted(() => ({
  modo: 'integrado' as ModoAplicacao,
  listarMinhasPrefeituras: vi.fn(),
  listarCampos: vi.fn(),
  toggleFieldStatus: vi.fn().mockReturnValue('UPDATED'),
}));

vi.mock('@/contexts/modo-aplicacao', () => ({
  useModoAplicacao: () => mocks.modo,
}));

vi.mock('@/contexts/prefeituras-api', () => ({
  usePrefeiturasApi: () => ({
    listarMinhasPrefeituras: mocks.listarMinhasPrefeituras,
  }),
}));

vi.mock('@/contexts/campos-api', () => ({
  useCamposApi: () => ({
    listarCampos: mocks.listarCampos,
  }),
}));

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    session: {
      account: { id: 'conta-pref-1' },
      prototipo: mocks.modo !== 'integrado',
    },
    executarAutenticado: <T,>(operacao: (token: string) => Promise<T>) =>
      operacao('access-prefeitura'),
  }),
}));

vi.mock('@/stores/estado-operacional-prefeitura', () => ({
  useEstadoOperacionalPrefeitura: () => ({
    state: {
      fields: [
        {
          id: 'campo-proto-1',
          name: 'Campo Protótipo Central',
          address: 'Rua A, 10',
          neighborhood: 'Centro',
          turf: 'Natural',
          status: 'AVAILABLE',
        },
      ],
    },
    toggleFieldStatus: mocks.toggleFieldStatus,
  }),
}));

describe('TelaCamposPrefeitura', () => {
  beforeEach(() => {
    mocks.modo = 'integrado';
    mocks.listarMinhasPrefeituras.mockReset();
    mocks.listarCampos.mockReset();
    mocks.toggleFieldStatus.mockClear();
  });

  it('no modo integrado lista campos ATIVO, EM_MANUTENCAO e INATIVO do município com links de gestão', async () => {
    mocks.listarMinhasPrefeituras.mockResolvedValue({
      itens: [
        {
          membroId: 'membro-1',
          papel: 'RESPONSAVEL',
          iniciadoEm: '2026-01-01T00:00:00.000Z',
          prefeitura: {
            id: 'pref-1',
            nomeOficial: 'Prefeitura Municipal de Franca',
            status: 'ATIVA',
            municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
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

    mocks.listarCampos.mockImplementation(
      ({ statusOperacional }: { statusOperacional?: string }) => {
        if (statusOperacional === 'ATIVO') {
          return Promise.resolve({
            itens: [
              {
                id: 'campo-1',
                nome: 'Arena Municipal',
                endereco: 'Av. Principal, 100',
                municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
                statusOperacional: 'ATIVO',
              },
            ],
            pagina: 1,
            tamanho: 100,
            totalItens: 1,
            totalPaginas: 1,
          });
        }
        if (statusOperacional === 'EM_MANUTENCAO') {
          return Promise.resolve({
            itens: [
              {
                id: 'campo-2',
                nome: 'Campo do Parque',
                endereco: 'Rua das Flores, 50',
                municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
                statusOperacional: 'EM_MANUTENCAO',
              },
            ],
            pagina: 1,
            tamanho: 100,
            totalItens: 1,
            totalPaginas: 1,
          });
        }
        return Promise.resolve({
          itens: [
            {
              id: 'campo-3',
              nome: 'Estádio Antigo',
              endereco: 'Rua Velha, 10',
              municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
              statusOperacional: 'INATIVO',
            },
          ],
          pagina: 1,
          tamanho: 100,
          totalItens: 1,
          totalPaginas: 1,
        });
      },
    );

    render(<TelaCamposPrefeitura />);

    expect(
      await screen.findByRole('heading', { name: 'Arena Municipal' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Campo do Parque' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Estádio Antigo' }),
    ).toBeVisible();

    expect(screen.getByRole('link', { name: /Novo campo/i })).toHaveAttribute(
      'href',
      '/prefeitura/campos/novo',
    );
    const linksGestao = screen.getAllByRole('link', {
      name: 'Gerenciar campo',
    });
    expect(linksGestao.map((link) => link.getAttribute('href'))).toEqual([
      '/prefeitura/campos/campo-1',
      '/prefeitura/campos/campo-2',
      '/prefeitura/campos/campo-3',
    ]);

    expect(mocks.listarCampos).toHaveBeenCalledWith({
      municipioId: 'mun-franca',
      statusOperacional: 'ATIVO',
      pagina: 1,
      tamanho: 100,
    });
    expect(mocks.listarCampos).toHaveBeenCalledWith({
      municipioId: 'mun-franca',
      statusOperacional: 'EM_MANUTENCAO',
      pagina: 1,
      tamanho: 100,
    });
    expect(mocks.listarCampos).toHaveBeenCalledWith({
      municipioId: 'mun-franca',
      statusOperacional: 'INATIVO',
      pagina: 1,
      tamanho: 100,
    });

    fireEvent.change(screen.getByLabelText('Filtrar por estado operacional'), {
      target: { value: 'EM_MANUTENCAO' },
    });
    expect(
      screen.queryByRole('heading', { name: 'Arena Municipal' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Campo do Parque' }),
    ).toBeVisible();
  });

  it('no modo integrado exibe erro quando a consulta de campos falha', async () => {
    mocks.listarMinhasPrefeituras.mockResolvedValue({
      itens: [
        {
          membroId: 'membro-1',
          papel: 'RESPONSAVEL',
          iniciadoEm: '2026-01-01T00:00:00.000Z',
          prefeitura: {
            id: 'pref-1',
            nomeOficial: 'Prefeitura Municipal de Franca',
            status: 'ATIVA',
            municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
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
    mocks.listarCampos.mockRejectedValue(new Error('erro de rede'));

    render(<TelaCamposPrefeitura />);

    expect(
      await screen.findByText(
        'Não foi possível carregar os campos do município',
      ),
    ).toBeVisible();
  });

  it('preserva o comportamento demonstrativo no modo prototipo', async () => {
    mocks.modo = 'prototipo';

    render(<TelaCamposPrefeitura />);

    expect(
      screen.getByRole('heading', { name: 'Campo Protótipo Central' }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Colocar Campo Protótipo Central em manutenção',
      }),
    );
    await waitFor(() =>
      expect(mocks.toggleFieldStatus).toHaveBeenCalledWith('campo-proto-1'),
    );
    expect(mocks.listarMinhasPrefeituras).not.toHaveBeenCalled();
  });

  it('desabilita criação e edição de campos quando usuário é MEMBRO da Prefeitura', async () => {
    mocks.listarMinhasPrefeituras.mockResolvedValue({
      itens: [
        {
          membroId: 'membro-2',
          papel: 'MEMBRO',
          iniciadoEm: '2026-01-01T00:00:00.000Z',
          prefeitura: {
            id: 'pref-1',
            nomeOficial: 'Prefeitura Municipal de Franca',
            status: 'ATIVA',
            municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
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
    mocks.listarCampos.mockResolvedValue({
      itens: [
        {
          id: 'campo-1',
          nome: 'Arena Municipal',
          endereco: 'Av. Principal, 100',
          municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
          statusOperacional: 'ATIVO',
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });

    render(<TelaCamposPrefeitura />);

    expect(
      await screen.findByText(
        /Somente o responsável pela prefeitura pode alterar campos/i,
      ),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /Novo campo/i })).toBeDisabled();
    expect(
      await screen.findByRole('button', { name: 'Gerenciar campo' }),
    ).toBeDisabled();
  });
});
