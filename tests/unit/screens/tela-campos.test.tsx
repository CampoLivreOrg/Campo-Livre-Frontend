import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaCampos } from '@/screens/publico/campos';

const listarCampos = vi.fn();
const listarMunicipios = vi.fn();

vi.mock('@/contexts/campos-api', () => ({
  useCamposApi: () => ({ listarCampos }),
}));

vi.mock('@/contexts/municipios-api', () => ({
  useMunicipiosApi: () => ({ listarMunicipios }),
}));

describe('TelaCampos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarMunicipios.mockResolvedValue({
      itens: [
        { id: 'municipio-1', nome: 'Franca', uf: 'SP', codigoIbge: '3516200' },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    listarCampos.mockResolvedValue({
      itens: [
        {
          id: 'campo-sentinela',
          nome: 'Estádio Sentinela',
          endereco: 'Rua do Teste, 10',
          municipio: { id: 'municipio-1', nome: 'Franca', uf: 'SP' },
          statusOperacional: 'ATIVO',
        },
      ],
      pagina: 1,
      tamanho: 20,
      totalItens: 1,
      totalPaginas: 1,
    });
  });

  it('consulta e apresenta somente a projeção pública dos campos e aplica filtros', async () => {
    render(<TelaCampos />);

    expect(
      await screen.findByRole('heading', { name: 'Estádio Sentinela' }),
    ).toBeVisible();
    expect(screen.getByText('Rua do Teste, 10')).toBeVisible();
    expect(screen.getAllByText('Franca/SP').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/reservar/i)).toBeNull();
    expect(screen.queryByText(/agenda/i)).toBeNull();
    expect(listarCampos).toHaveBeenCalledWith({ pagina: 1, tamanho: 20 });

    fireEvent.change(screen.getByLabelText('Município'), {
      target: { value: 'municipio-1' },
    });
    fireEvent.change(screen.getByLabelText('Status operacional'), {
      target: { value: 'EM_MANUTENCAO' },
    });

    await waitFor(() =>
      expect(listarCampos).toHaveBeenLastCalledWith({
        pagina: 1,
        tamanho: 20,
        municipioId: 'municipio-1',
        statusOperacional: 'EM_MANUTENCAO',
      }),
    );
  });
});
