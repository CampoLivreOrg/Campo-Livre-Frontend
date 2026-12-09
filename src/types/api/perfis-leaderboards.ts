import type { PosicaoPrincipal } from '@/types/api/autenticacao';
import type { EstadoCampeonato, Pagina } from '@/types/api/campeonatos';

export type RecorteLeaderboard = 'GLOBAL' | 'MUNICIPIO' | 'CAMPEONATO';

export type FuncaoHistoricoTime = 'CAPITAO' | 'ATLETA';

export type StatusTimePublico = 'ATIVO' | 'DESATIVADO';

export type EstatisticasPerfilEsportivo = {
  partidas: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  gols: number;
  defesasNormais: number;
  penaltisDefendidos: number;
  amarelos: number;
  vermelhos: number;
};

export type PosicaoLeaderboardJogador = {
  recorte: RecorteLeaderboard;
  referenciaId: string | null;
  referenciaNome: string | null;
  posicao: number;
  pontosTotais: number;
};

export type PerfilEsportivoJogador = {
  nome: string;
  nomeUsuario: string;
  idade: number | null;
  municipio: {
    id: string;
    nome: string;
    uf: string;
  } | null;
  fotoUrl: string | null;
  biografia: string | null;
  posicaoPrincipal: PosicaoPrincipal | null;
  estatisticas: EstatisticasPerfilEsportivo;
  posicoesLeaderboard: PosicaoLeaderboardJogador[];
};

export type ItemHistoricoTimeJogador = {
  time: {
    id: string;
    nome: string;
    sigla: string;
    status: StatusTimePublico;
  };
  funcao: FuncaoHistoricoTime;
  iniciadoEm: string;
  encerradoEm: string | null;
};

export type ItemHistoricoCampeonatoJogador = {
  campeonato: {
    id: string;
    nome: string;
    status: EstadoCampeonato;
  };
  time: {
    id: string;
    nome: string;
    sigla: string;
  };
  inscritoEm: string;
  estatisticas: {
    partidas: number;
    gols: number;
    amarelos: number;
    vermelhos: number;
  };
};

export type FiltrosLeaderboard = {
  recorte: RecorteLeaderboard;
  campeonatoId?: string;
  municipioId?: string;
  busca?: string;
  pagina?: number;
  tamanho?: number;
};

export type ItemLeaderboardAtleta = {
  posicao: number;
  jogador: {
    nome: string;
    nomeUsuario: string | null;
    fotoUrl: string | null;
    anonimo: boolean;
  };
  timeContextual: {
    id: string;
    nome: string;
    sigla: string;
  } | null;
  pontosTotais: number;
};

export type PaginaLeaderboardAtletas = Pagina<ItemLeaderboardAtleta> & {
  recorte: RecorteLeaderboard;
};

export type ItemLeaderboardTime = {
  posicao: number;
  time: {
    id: string;
    nome: string;
    sigla: string;
    status: StatusTimePublico;
  };
  pontosTotais: number;
};

export type PaginaLeaderboardTimes = Pagina<ItemLeaderboardTime> & {
  recorte: RecorteLeaderboard;
};
