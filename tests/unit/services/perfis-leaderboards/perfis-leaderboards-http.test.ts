import { describe, expect, it, vi } from 'vitest';

import { PerfisLeaderboardsHttp } from '@/services/perfis-leaderboards/perfis-leaderboards-http';

describe('PerfisLeaderboardsHttp', () => {
  it('consulta perfil esportivo público por nomeUsuario codificado', async () => {
    const response = {
      nome: 'Marcos Oliveira',
      nomeUsuario: 'marcos.oliveira',
      idade: 28,
      municipio: { id: 'mun-1', nome: 'Franca', uf: 'SP' },
      fotoUrl: 'profile/abc.webp',
      biografia: 'Atacante de área.',
      posicaoPrincipal: 'ATACANTE',
      estatisticas: {
        partidas: 10,
        vitorias: 6,
        empates: 2,
        derrotas: 2,
        gols: 8,
        defesasNormais: 0,
        penaltisDefendidos: 0,
        amarelos: 2,
        vermelhos: 0,
      },
      posicoesLeaderboard: [
        {
          recorte: 'GLOBAL',
          referenciaId: null,
          referenciaNome: null,
          posicao: 3,
          pontosTotais: 42,
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(response);
    const api = new PerfisLeaderboardsHttp({ request });

    await expect(
      api.consultarPerfilEsportivo('marcos.oliveira'),
    ).resolves.toEqual(response);

    expect(request).toHaveBeenCalledWith(
      '/jogadores/marcos.oliveira/perfil-esportivo',
    );
  });

  it('lista histórico de times e campeonatos com paginação canônica', async () => {
    const paginaVazia = {
      itens: [],
      pagina: 2,
      tamanho: 15,
      totalItens: 0,
      totalPaginas: 1,
    };
    const request = vi.fn().mockResolvedValue(paginaVazia);
    const api = new PerfisLeaderboardsHttp({ request });

    await expect(api.listarHistoricoTimes('marcos_10', 2, 15)).resolves.toEqual(
      paginaVazia,
    );
    await expect(
      api.listarHistoricoCampeonatos('marcos_10', 3, 10),
    ).resolves.toEqual(paginaVazia);

    expect(request).toHaveBeenNthCalledWith(
      1,
      '/jogadores/marcos_10/historico-times?pagina=2&tamanho=15',
    );
    expect(request).toHaveBeenNthCalledWith(
      2,
      '/jogadores/marcos_10/historico-campeonatos?pagina=3&tamanho=10',
    );
  });

  it('envia apenas o filtro de recorte permitido no leaderboard de atletas', async () => {
    const pagina = {
      recorte: 'GLOBAL',
      itens: [],
      pagina: 1,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 1,
    };
    const request = vi.fn().mockResolvedValue(pagina);
    const api = new PerfisLeaderboardsHttp({ request });

    await api.consultarLeaderboardAtletas({
      recorte: 'GLOBAL',
      campeonatoId: 'ignorar-no-global',
      municipioId: 'ignorar-no-global',
      busca: 'Marcos',
      pagina: 1,
      tamanho: 20,
    });
    await api.consultarLeaderboardAtletas({
      recorte: 'MUNICIPIO',
      municipioId: 'mun-franca',
      campeonatoId: 'ignorar-no-municipio',
      pagina: 2,
      tamanho: 10,
    });
    await api.consultarLeaderboardAtletas({
      recorte: 'CAMPEONATO',
      campeonatoId: 'camp-1',
      municipioId: 'ignorar-no-campeonato',
    });

    expect(request).toHaveBeenNthCalledWith(
      1,
      '/leaderboards/atletas?recorte=GLOBAL&pagina=1&tamanho=20&busca=Marcos',
    );
    expect(request).toHaveBeenNthCalledWith(
      2,
      '/leaderboards/atletas?recorte=MUNICIPIO&pagina=2&tamanho=10&municipioId=mun-franca',
    );
    expect(request).toHaveBeenNthCalledWith(
      3,
      '/leaderboards/atletas?recorte=CAMPEONATO&pagina=1&tamanho=20&campeonatoId=camp-1',
    );
  });

  it('consulta leaderboard de times com recorte, busca e paginação', async () => {
    const pagina = {
      recorte: 'CAMPEONATO',
      itens: [],
      pagina: 1,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 1,
    };
    const request = vi.fn().mockResolvedValue(pagina);
    const api = new PerfisLeaderboardsHttp({ request });

    await expect(
      api.consultarLeaderboardTimes({
        recorte: 'CAMPEONATO',
        campeonatoId: 'camp-99',
        busca: 'Vila Nova',
        pagina: 1,
        tamanho: 20,
      }),
    ).resolves.toEqual(pagina);

    expect(request).toHaveBeenCalledWith(
      '/leaderboards/times?recorte=CAMPEONATO&pagina=1&tamanho=20&campeonatoId=camp-99&busca=Vila+Nova',
    );
  });
});
