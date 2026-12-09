import type { ResultadoBlob } from '@/services/api/cliente-api';
import type { OpcoesConsulta } from '@/services/api/opcoes-consulta';
import type { PartidasApi } from '@/services/partidas/partidas-api';
import type {
  AdiamentoPartidaInput,
  AgendamentoPartidaInput,
  AgendamentoPartidaSalvo,
  CancelamentoPartidaInput,
  ClassificacaoCampeonato,
  DetalheAdministrativoPartida,
  DetalhePublicoPartida,
  EscalacaoPartida,
  EscalacaoSalva,
  EstatisticasJogador,
  FiltrosAgendaPartidas,
  FiltrosEstatisticasJogador,
  PaginaAgendaPartidas,
  PaginaArtilharia,
  PartidaAdiada,
  PartidaCancelada,
  RegistroWo,
  SalvarEscalacaoInput,
  StatusPdfSumula,
  SumulaDefinitivaInput,
  SumulaDefinitivaPublicada,
  WoRegistrado,
} from '@/types/api/partidas';

type ClienteHttp = {
  request<T>(path: string, options?: Record<string, unknown>): Promise<T>;
  requestBlob?(
    path: string,
    options?: Record<string, unknown>,
  ): Promise<ResultadoBlob>;
};

export class PartidasHttp implements PartidasApi {
  constructor(private readonly http: ClienteHttp) {}

  listarAgenda(
    filtros: FiltrosAgendaPartidas,
    opcoes?: OpcoesConsulta,
  ): Promise<PaginaAgendaPartidas> {
    const { pagina = 1, tamanho = 20, ...opcionais } = filtros;
    const query = new URLSearchParams({
      pagina: String(pagina),
      tamanho: String(tamanho),
    });
    for (const [chave, valor] of Object.entries(opcionais)) {
      if (typeof valor === 'string' && valor) query.set(chave, valor);
    }
    return this.http.request(
      `/partidas?${query.toString()}`,
      opcoes?.signal ? { signal: opcoes.signal } : undefined,
    );
  }

  consultarPartida(
    partidaId: string,
    opcoes?: OpcoesConsulta,
  ): Promise<DetalhePublicoPartida> {
    return this.http.request(
      `/partidas/${encodeURIComponent(partidaId)}`,
      opcoes?.signal ? { signal: opcoes.signal } : undefined,
    );
  }

  consultarAdministracao(
    partidaId: string,
    accessToken: string,
    opcoes?: OpcoesConsulta,
  ): Promise<DetalheAdministrativoPartida> {
    return this.http.request(
      `/partidas/${encodeURIComponent(partidaId)}/administracao`,
      { accessToken, ...(opcoes?.signal ? { signal: opcoes.signal } : {}) },
    );
  }

  consultarEscalacao(
    partidaId: string,
    timeCampeonatoId: string,
    accessToken?: string,
  ): Promise<EscalacaoPartida> {
    return this.http.request(
      `/partidas/${encodeURIComponent(partidaId)}/escalacoes/${encodeURIComponent(timeCampeonatoId)}`,
      accessToken ? { accessToken } : undefined,
    );
  }

  salvarEscalacao(
    partidaId: string,
    timeCampeonatoId: string,
    accessToken: string,
    input: SalvarEscalacaoInput,
  ): Promise<EscalacaoSalva> {
    return this.http.request<EscalacaoSalva>(
      `/partidas/${encodeURIComponent(partidaId)}/escalacoes/${encodeURIComponent(timeCampeonatoId)}`,
      { method: 'PUT', accessToken, body: input },
    );
  }

  publicarSumula(
    partidaId: string,
    accessToken: string,
    input: SumulaDefinitivaInput,
    idempotencyKey: string,
  ): Promise<SumulaDefinitivaPublicada> {
    return this.http.request(
      `/partidas/${encodeURIComponent(partidaId)}/sumulas`,
      {
        method: 'POST',
        accessToken,
        headers: { 'Idempotency-Key': idempotencyKey },
        body: input,
      },
    );
  }

  consultarStatusPdfSumula(
    partidaId: string,
    accessToken: string,
    exigirDisponivel?: boolean,
  ): Promise<StatusPdfSumula> {
    const query =
      typeof exigirDisponivel === 'boolean'
        ? `?exigirDisponivel=${String(exigirDisponivel)}`
        : '';
    return this.http.request<StatusPdfSumula>(
      `/partidas/${encodeURIComponent(partidaId)}/sumula/pdf${query}`,
      { accessToken },
    );
  }

  baixarPdfSumula(
    partidaId: string,
    accessToken: string,
  ): Promise<ResultadoBlob> {
    if (!this.http.requestBlob) {
      throw new Error('Cliente HTTP não suporta download de binários.');
    }
    return this.http.requestBlob(
      `/partidas/${encodeURIComponent(partidaId)}/sumula/pdf/conteudo`,
      { accessToken },
    );
  }

  consultarEstatisticasJogador(
    nomeUsuario: string,
    filtros?: FiltrosEstatisticasJogador,
  ): Promise<EstatisticasJogador> {
    const query = new URLSearchParams();
    if (filtros?.campeonatoId) query.set('campeonatoId', filtros.campeonatoId);
    if (filtros?.inicioDe) query.set('inicioDe', filtros.inicioDe);
    if (filtros?.inicioAte) query.set('inicioAte', filtros.inicioAte);
    const sufixo = query.toString() ? `?${query.toString()}` : '';
    return this.http.request<EstatisticasJogador>(
      `/jogadores/${encodeURIComponent(nomeUsuario)}/estatisticas${sufixo}`,
    );
  }

  salvarAgendamento(
    partidaId: string,
    accessToken: string,
    input: AgendamentoPartidaInput,
  ): Promise<AgendamentoPartidaSalvo> {
    return this.http.request<AgendamentoPartidaSalvo>(
      `/partidas/${encodeURIComponent(partidaId)}/agendamento`,
      { method: 'PUT', accessToken, body: input },
    );
  }

  adiarPartida(
    partidaId: string,
    accessToken: string,
    input: AdiamentoPartidaInput,
  ): Promise<PartidaAdiada> {
    return this.http.request<PartidaAdiada>(
      `/partidas/${encodeURIComponent(partidaId)}/adiamentos`,
      { method: 'POST', accessToken, body: input },
    );
  }

  cancelarPartida(
    partidaId: string,
    accessToken: string,
    input: CancelamentoPartidaInput,
  ): Promise<PartidaCancelada> {
    return this.http.request<PartidaCancelada>(
      `/partidas/${encodeURIComponent(partidaId)}/cancelamentos`,
      { method: 'POST', accessToken, body: input },
    );
  }

  consultarArtilharia(
    campeonatoId: string,
    pagina = 1,
    tamanho = 20,
  ): Promise<PaginaArtilharia> {
    return this.http.request(
      `/campeonatos/${encodeURIComponent(campeonatoId)}/artilharia?pagina=${pagina}&tamanho=${tamanho}`,
    );
  }

  consultarClassificacao(
    campeonatoId: string,
    faseId: string,
    grupoId?: string,
    opcoes?: OpcoesConsulta,
  ): Promise<ClassificacaoCampeonato> {
    const query = new URLSearchParams({ faseId });
    if (grupoId) query.set('grupoId', grupoId);
    return this.http.request(
      `/campeonatos/${encodeURIComponent(campeonatoId)}/classificacao?${query.toString()}`,
      opcoes?.signal ? { signal: opcoes.signal } : undefined,
    );
  }

  registrarWo(
    partidaId: string,
    accessToken: string,
    input: RegistroWo,
    idempotencyKey: string,
  ): Promise<WoRegistrado> {
    return this.http.request(`/partidas/${encodeURIComponent(partidaId)}/wo`, {
      method: 'POST',
      accessToken,
      headers: { 'Idempotency-Key': idempotencyKey },
      body: input,
    });
  }
}
