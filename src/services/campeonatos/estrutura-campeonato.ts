import type {
  ConfiguracaoFase,
  FormatoCampeonato,
} from '@/types/api/campeonatos';

export type OpcoesEstruturaCampeonato = {
  turnos: 'TURNO_UNICO' | 'TURNO_E_RETORNO';
  quantidadeGrupos: number;
  classificadosPorGrupo: number;
  numeroPartidasConfronto: 1 | 2;
  pontosVitoria?: number;
  pontosEmpate?: number;
  pontosDerrota?: number;
  permiteProrrogacao?: boolean;
  permitePenaltis?: boolean;
  golDeOuro?: boolean;
};

export function criarFasesPadrao(
  formato: FormatoCampeonato,
  opcoes: OpcoesEstruturaCampeonato,
): ConfiguracaoFase[] {
  const pontosVitoria = opcoes.pontosVitoria ?? 3;
  const pontosEmpate = opcoes.pontosEmpate ?? 1;
  const pontosDerrota = opcoes.pontosDerrota ?? 0;
  const permiteProrrogacao = opcoes.permiteProrrogacao ?? true;
  const permitePenaltis = opcoes.permitePenaltis ?? true;
  const golDeOuro = opcoes.golDeOuro ?? false;

  if (formato === 'MATA_MATA') {
    return [
      {
        nome: 'Mata-mata',
        tipo: 'MATA_MATA',
        ordem: 1,
        turnos: null,
        pontosVitoria: null,
        pontosEmpate: null,
        pontosDerrota: null,
        quantidadeGrupos: null,
        classificadosPorGrupo: null,
        numeroPartidasConfronto: opcoes.numeroPartidasConfronto,
        permiteProrrogacao,
        permitePenaltis,
        golDeOuro,
      },
    ];
  }

  if (formato === 'GRUPOS_E_MATA_MATA') {
    return [
      {
        nome: 'Fase de grupos',
        tipo: 'GRUPOS',
        ordem: 1,
        turnos: opcoes.turnos,
        pontosVitoria,
        pontosEmpate,
        pontosDerrota,
        quantidadeGrupos: opcoes.quantidadeGrupos,
        classificadosPorGrupo: opcoes.classificadosPorGrupo,
        numeroPartidasConfronto: null,
        permiteProrrogacao: null,
        permitePenaltis: null,
        golDeOuro: null,
      },
      {
        nome: 'Mata-mata',
        tipo: 'MATA_MATA',
        ordem: 2,
        turnos: null,
        pontosVitoria: null,
        pontosEmpate: null,
        pontosDerrota: null,
        quantidadeGrupos: null,
        classificadosPorGrupo: null,
        numeroPartidasConfronto: opcoes.numeroPartidasConfronto,
        permiteProrrogacao,
        permitePenaltis,
        golDeOuro,
      },
    ];
  }

  return [
    {
      nome: 'Pontos corridos',
      tipo: 'PONTOS_CORRIDOS',
      ordem: 1,
      turnos: opcoes.turnos,
      pontosVitoria,
      pontosEmpate,
      pontosDerrota,
      quantidadeGrupos: null,
      classificadosPorGrupo: null,
      numeroPartidasConfronto: null,
      permiteProrrogacao: null,
      permitePenaltis: null,
      golDeOuro: null,
    },
  ];
}
