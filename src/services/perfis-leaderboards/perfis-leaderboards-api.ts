import type { Pagina } from '@/types/api/campeonatos';
import type {
  FiltrosLeaderboard,
  ItemHistoricoCampeonatoJogador,
  ItemHistoricoTimeJogador,
  PaginaLeaderboardAtletas,
  PaginaLeaderboardTimes,
  PerfilEsportivoJogador,
} from '@/types/api/perfis-leaderboards';

export interface PerfisLeaderboardsApi {
  consultarPerfilEsportivo(
    nomeUsuario: string,
  ): Promise<PerfilEsportivoJogador>;
  listarHistoricoTimes(
    nomeUsuario: string,
    pagina?: number,
    tamanho?: number,
  ): Promise<Pagina<ItemHistoricoTimeJogador>>;
  listarHistoricoCampeonatos(
    nomeUsuario: string,
    pagina?: number,
    tamanho?: number,
  ): Promise<Pagina<ItemHistoricoCampeonatoJogador>>;
  consultarLeaderboardAtletas(
    filtros: FiltrosLeaderboard,
  ): Promise<PaginaLeaderboardAtletas>;
  consultarLeaderboardTimes(
    filtros: FiltrosLeaderboard,
  ): Promise<PaginaLeaderboardTimes>;
}
