import type {
  CriterioDesempate,
  EstadoCampeonato,
  FormatoCampeonato,
} from '@/types/api/campeonatos';
import type {
  EstadoPartida,
  PosicaoEscalacaoCanonica,
} from '@/types/api/partidas';

export const rotulosEstadoCampeonato: Record<EstadoCampeonato, string> = {
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};

export const rotulosFormatoCampeonato: Record<FormatoCampeonato, string> = {
  PONTOS_CORRIDOS: 'Pontos corridos',
  MATA_MATA: 'Mata-mata',
  GRUPOS_E_MATA_MATA: 'Grupos e mata-mata',
};

export const rotulosTipoFase: Record<
  'PONTOS_CORRIDOS' | 'GRUPOS' | 'MATA_MATA',
  string
> = {
  PONTOS_CORRIDOS: 'Pontos corridos',
  GRUPOS: 'Fase de grupos',
  MATA_MATA: 'Mata-mata',
};

export const rotulosStatusMaterializacao: Record<
  'NAO_GERADA' | 'GERADA',
  string
> = {
  NAO_GERADA: 'Confrontos não gerados',
  GERADA: 'Confrontos gerados',
};

export const rotulosEstadoPartida: Record<EstadoPartida, string> = {
  PENDENTE_AGENDAMENTO: 'Aguardando agendamento',
  AGENDADA: 'Agendada',
  ADIADA: 'Adiada',
  CANCELADA: 'Cancelada',
  ENCERRADA_SUMULA: 'Encerrada com súmula',
  ENCERRADA_WO: 'Encerrada por WO',
};

export const rotulosPosicaoEscalacao: Record<PosicaoEscalacaoCanonica, string> =
  {
    GOLEIRO: 'Goleiro',
    DEFENSOR: 'Defensor',
    MEIO_CAMPISTA: 'Meio-campista',
    ATACANTE: 'Atacante',
  };

export const rotulosCriterioDesempate: Record<CriterioDesempate, string> = {
  PONTOS: 'Pontos',
  VITORIAS: 'Vitórias',
  SALDO_GOLS: 'Saldo de gols',
  GOLS_PRO: 'Gols pró',
  CONFRONTO_DIRETO: 'Confronto direto',
  ORDEM_INSCRICAO: 'Ordem de inscrição (fixo por último)',
};

export const criteriosDesempateConfiguraveisPadrao: Array<
  Exclude<CriterioDesempate, 'ORDEM_INSCRICAO'>
> = ['PONTOS', 'VITORIAS', 'SALDO_GOLS', 'GOLS_PRO', 'CONFRONTO_DIRETO'];

const rotulosPendenciasValidacao: Record<string, string> = {
  CONFIGURACAO_NAO_VALIDADA:
    'Configuração ainda não validada. Clique em "Validar configuração" para verificar as pendências.',
  REGULAMENTO_NAO_CONFIGURADO: 'Regulamento ainda não configurado.',
  REGULAMENTO_NAO_PUBLICADO: 'Regulamento ainda não configurado.',
  CRITERIOS_DESEMPATE_NAO_CONFIGURADOS:
    'Critérios de desempate não configurados para a fase classificatória.',
  ESTRUTURA_FASES_NAO_CONFIGURADA: 'Estrutura de fases ainda não configurada.',
  ESTRUTURA_FASES_INCOERENTE:
    'Estrutura de fases ou grupos incoerente. Revise a aba Estrutura.',
  MINIMO_DE_TIMES_NAO_ATINGIDO:
    'Inscreva ao menos dois times ativos para finalizar as inscrições.',
  LIMITE_DE_TIMES_EXCEDIDO:
    'Quantidade de times ativos excede o limite do campeonato.',
  ELENCO_MINIMO_NAO_ATINGIDO:
    'Um ou mais times ainda não atingiram o mínimo de atletas ativos.',
  ELENCO_LIMITE_EXCEDIDO:
    'Um ou mais times excederam o limite de atletas ativos.',
  ATLETA_EM_MULTIPLOS_TIMES:
    'Há atletas inscritos em mais de um time neste campeonato.',
  PAGAMENTO_PENDENTE: 'Pagamento do campeonato pendente de confirmação.',
  AGUARDANDO_PAGAMENTO: 'Pagamento do campeonato pendente de confirmação.',
  EM_CONFIGURACAO: 'Em configuração',
  NAO_GERADA: 'Confrontos não gerados',
  GERADA: 'Confrontos gerados',
  PONTOS_CORRIDOS: 'Pontos corridos',
  MATA_MATA: 'Mata-mata',
  GRUPOS_E_MATA_MATA: 'Grupos e mata-mata',
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
  PENDENTE_AGENDAMENTO: 'Aguardando agendamento',
  AGENDADA: 'Agendada',
  ADIADA: 'Adiada',
  CANCELADA: 'Cancelada',
  ENCERRADA_SUMULA: 'Encerrada com súmula',
  ENCERRADA_WO: 'Encerrada por WO',
  ESTADO_INCOMPATIVEL:
    'Esta operação não está disponível no estado atual do campeonato.',
  NAO_AUTORIZADO: 'Você não tem permissão para realizar esta operação.',
};

export function traduzirCodigoDominio(codigo: string): string {
  const limpo = codigo.trim();
  const mapeado = rotulosPendenciasValidacao[limpo];
  if (mapeado) return mapeado;
  if (/^[A-Z0-9_]+$/.test(limpo) && limpo.includes('_')) {
    const legivel = limpo.toLowerCase().replaceAll('_', ' ');
    return legivel.charAt(0).toUpperCase() + legivel.slice(1);
  }
  return limpo;
}
