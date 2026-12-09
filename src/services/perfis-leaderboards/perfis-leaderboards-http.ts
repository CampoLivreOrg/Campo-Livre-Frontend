import type { PerfisLeaderboardsApi } from '@/services/perfis-leaderboards/perfis-leaderboards-api';
import type { Pagina } from '@/types/api/campeonatos';
import type {
  FiltrosLeaderboard,
  ItemHistoricoCampeonatoJogador,
  ItemHistoricoTimeJogador,
  PaginaLeaderboardAtletas,
  PaginaLeaderboardTimes,
  PerfilEsportivoJogador,
} from '@/types/api/perfis-leaderboards';

type ClientePerfisLeaderboards = {
  request<T>(path: string, options?: Record<string, unknown>): Promise<T>;
};

function montarQueryLeaderboard({
  recorte,
  campeonatoId,
  municipioId,
  busca,
  pagina = 1,
  tamanho = 20,
}: FiltrosLeaderboard): string {
  const query = new URLSearchParams({
    recorte,
    pagina: String(pagina),
    tamanho: String(tamanho),
  });

  if (recorte === 'CAMPEONATO' && campeonatoId?.trim()) {
    query.set('campeonatoId', campeonatoId.trim());
  }
  if (recorte === 'MUNICIPIO' && municipioId?.trim()) {
    query.set('municipioId', municipioId.trim());
  }
  if (busca?.trim()) {
    query.set('busca', busca.trim());
  }

  return query.toString();
}

export class PerfisLeaderboardsHttp implements PerfisLeaderboardsApi {
  constructor(private readonly client: ClientePerfisLeaderboards) {}

  consultarPerfilEsportivo(
    nomeUsuario: string,
  ): Promise<PerfilEsportivoJogador> {
    return this.client.request<PerfilEsportivoJogador>(
      `/jogadores/${encodeURIComponent(nomeUsuario)}/perfil-esportivo`,
    );
  }

  listarHistoricoTimes(
    nomeUsuario: string,
    pagina = 1,
    tamanho = 20,
  ): Promise<Pagina<ItemHistoricoTimeJogador>> {
    const query = new URLSearchParams({
      pagina: String(pagina),
      tamanho: String(tamanho),
    });
    return this.client.request<Pagina<ItemHistoricoTimeJogador>>(
      `/jogadores/${encodeURIComponent(nomeUsuario)}/historico-times?${query.toString()}`,
    );
  }

  listarHistoricoCampeonatos(
    nomeUsuario: string,
    pagina = 1,
    tamanho = 20,
  ): Promise<Pagina<ItemHistoricoCampeonatoJogador>> {
    const query = new URLSearchParams({
      pagina: String(pagina),
      tamanho: String(tamanho),
    });
    return this.client.request<Pagina<ItemHistoricoCampeonatoJogador>>(
      `/jogadores/${encodeURIComponent(nomeUsuario)}/historico-campeonatos?${query.toString()}`,
    );
  }

  consultarLeaderboardAtletas(
    filtros: FiltrosLeaderboard,
  ): Promise<PaginaLeaderboardAtletas> {
    return this.client.request<PaginaLeaderboardAtletas>(
      `/leaderboards/atletas?${montarQueryLeaderboard(filtros)}`,
    );
  }

  consultarLeaderboardTimes(
    filtros: FiltrosLeaderboard,
  ): Promise<PaginaLeaderboardTimes> {
    return this.client.request<PaginaLeaderboardTimes>(
      `/leaderboards/times?${montarQueryLeaderboard(filtros)}`,
    );
  }
}
