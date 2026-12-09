import type { Pagina } from '@/types/api/campeonatos';

export type EstadoBeneficioPrimeiroCampeonato = 'DISPONIVEL' | 'CONSUMIDO';

export type SituacaoComercialCampeonato = 'AUTORIZADO' | 'AGUARDANDO_PAGAMENTO';

export type OrigemAutorizacaoComercial =
  'BENEFICIO' | 'ISENTO_PREFEITURA' | 'PAGAMENTO';

export type BeneficioPrimeiroCampeonato = {
  estado: EstadoBeneficioPrimeiroCampeonato;
  campeonatoId: string | null;
  consumidoEm: string | null;
};

export type ItemCampeonatoSituacaoComercial = {
  id: string;
  nome: string;
  situacaoComercial: SituacaoComercialCampeonato;
  origemAutorizacao: OrigemAutorizacaoComercial | null;
  pagamentoNecessario: boolean;
};

export type SituacaoComercialConta = {
  beneficioPrimeiroCampeonato: BeneficioPrimeiroCampeonato;
  campeonatos: ItemCampeonatoSituacaoComercial[];
};

export type PagamentoCampeonatoIniciado = {
  pagamentoId: string;
  campeonatoId: string;
  estado: 'PENDENTE';
  valor: string;
  moeda: 'BRL';
  checkoutUrl: string;
  expiraEm: string | null;
};

export type EstadoPagamento =
  'CRIADO' | 'PENDENTE' | 'CONFIRMADO' | 'REJEITADO' | 'CANCELADO' | 'EXPIRADO';

export type ItemPagamentoConta = {
  pagamentoId: string;
  campeonato: {
    id: string;
    nome: string;
  };
  descricao: string;
  valor: string;
  moeda: 'BRL';
  estado: EstadoPagamento;
  criadoEm: string;
  atualizadoEm: string;
  confirmadoEm: string | null;
};

export type PaginaPagamentosConta = Pagina<ItemPagamentoConta>;
