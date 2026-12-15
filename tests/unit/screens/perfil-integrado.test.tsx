import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ProvedorPerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { TelaPerfilAtletaAutenticado } from '@/screens/atleta/perfil';
import type { PerfisLeaderboardsApi } from '@/services/perfis-leaderboards/perfis-leaderboards-api';

const atualizarMinhaConta = vi.fn().mockResolvedValue({});
const recarregarMinhaConta = vi.fn().mockResolvedValue({});
const signOut = vi.fn().mockResolvedValue(undefined);
const municipiosApi = {
  listarMunicipios: vi.fn(function (this: unknown) {
    expect(this).toBe(municipiosApi);
    return Promise.resolve({
      itens: [
        {
          id: 'mun-franca',
          nome: 'Franca',
          uf: 'SP',
          codigoIbge: '3516200',
        },
        {
          id: 'mun-restinga',
          nome: 'Restinga',
          uf: 'SP',
          codigoIbge: '3542709',
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 2,
      totalPaginas: 1,
    });
  }),
};
const conta = {
  id: 'u1',
  nome: 'Gabriel',
  nomeUsuario: 'gabriel',
  email: 'g@example.test',
  cpf: null,
  rg: { numero: null, orgaoExpedidor: null, uf: null },
  dataNascimento: null,
  idade: null,
  municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
  fotoUrl: null,
  biografia: null,
  posicaoPrincipal: null,
  status: 'ATIVA',
  administrador: false,
  organizadorHabilitado: false,
  criadoEm: '2026-01-01T00:00:00Z',
  atualizadoEm: '2026-01-01T00:00:00Z',
};

vi.mock('@/contexts/autenticacao-api', () => ({
  useAutenticacaoApi: () => ({
    atualizarMinhaConta,
    enviarFotoMinhaConta: vi.fn(),
    removerFotoMinhaConta: vi.fn(),
  }),
}));
vi.mock('@/contexts/municipios-api', () => ({
  useMunicipiosApi: () => municipiosApi,
}));
vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    session: { minhaConta: conta },
    executarAutenticado: <T,>(op: (token: string) => Promise<T>) => op('token'),
    recarregarMinhaConta,
    signOut,
  }),
}));

const consultarPerfilEsportivo = vi.fn().mockResolvedValue({
  nome: 'Gabriel',
  nomeUsuario: 'gabriel',
  idade: 27,
  municipio: { id: 'mun-franca', nome: 'Franca', uf: 'SP' },
  fotoUrl: null,
  biografia: null,
  posicaoPrincipal: 'ATACANTE',
  estatisticas: {
    partidas: 12,
    vitorias: 7,
    empates: 3,
    derrotas: 2,
    gols: 9,
    defesasNormais: 0,
    penaltisDefendidos: 0,
    amarelos: 1,
    vermelhos: 0,
  },
  posicoesLeaderboard: [
    {
      recorte: 'GLOBAL',
      referenciaId: null,
      referenciaNome: null,
      posicao: 4,
      pontosTotais: 55,
    },
  ],
});

const perfisApiMock: PerfisLeaderboardsApi = {
  consultarPerfilEsportivo,
  listarHistoricoTimes: vi.fn(),
  listarHistoricoCampeonatos: vi.fn(),
  consultarLeaderboardAtletas: vi.fn(),
  consultarLeaderboardTimes: vi.fn(),
};

function renderPerfilIntegrado() {
  return render(
    <ProvedorPerfisLeaderboardsApi api={perfisApiMock}>
      <TelaPerfilAtletaAutenticado />
    </ProvedorPerfisLeaderboardsApi>,
  );
}

describe('perfil integrado', () => {
  it('carrega as estatísticas esportivas reais do próprio atleta', async () => {
    renderPerfilIntegrado();

    expect(await screen.findByText('12')).toBeVisible();
    expect(screen.getByText('9')).toBeVisible();
    expect(screen.getByText('#4')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Ver perfil público' }),
    ).toHaveAttribute('href', '/atletas/gabriel');
    expect(consultarPerfilEsportivo).toHaveBeenCalledWith('gabriel');
  });

  it('permite selecionar município canônico e persiste o UUID', async () => {
    renderPerfilIntegrado();
    const seletor = await screen.findByLabelText('Município');
    fireEvent.change(seletor, { target: { value: 'mun-restinga' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar perfil' }));
    await waitFor(() => expect(atualizarMinhaConta).toHaveBeenCalled());
    expect(atualizarMinhaConta.mock.calls[0]![1]).toMatchObject({
      municipioId: 'mun-restinga',
    });
  });

  it('liga o perfil às rotas integradas de segurança da conta', async () => {
    renderPerfilIntegrado();

    expect(
      screen.getByRole('link', { name: 'Alterar e-mail' }),
    ).toHaveAttribute('href', '/minha-conta/alterar-email');
    expect(screen.getByRole('link', { name: 'Alterar senha' })).toHaveAttribute(
      'href',
      '/minha-conta/seguranca',
    );
  });

  it('exibe prévia imediata da foto selecionada e oferece botão Sair da conta', async () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:foto-previa');
    URL.revokeObjectURL = vi.fn();

    try {
      renderPerfilIntegrado();
      const input = screen.getByLabelText('Arquivo da foto');
      const arquivo = new File(['png'], 'avatar.png', { type: 'image/png' });
      fireEvent.change(input, { target: { files: [arquivo] } });

      expect(
        await screen.findByAltText('Prévia da nova foto de Gabriel'),
      ).toHaveAttribute('src', 'blob:foto-previa');

      fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));
      await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
});
