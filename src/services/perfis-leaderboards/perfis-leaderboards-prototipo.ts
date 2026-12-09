import {
  atletasPublicosMock,
  campeonatosPublicosMock,
  timesPublicosMock,
} from '@/mocks/publico/dados-publicos';
import { ErroApi } from '@/services/api/problem-details';
import type { PerfisLeaderboardsApi } from '@/services/perfis-leaderboards/perfis-leaderboards-api';
import type { PosicaoPrincipal } from '@/types/api/autenticacao';
import type { EstadoCampeonato, Pagina } from '@/types/api/campeonatos';
import type {
  FiltrosLeaderboard,
  ItemHistoricoCampeonatoJogador,
  ItemHistoricoTimeJogador,
  ItemLeaderboardAtleta,
  ItemLeaderboardTime,
  PaginaLeaderboardAtletas,
  PaginaLeaderboardTimes,
  PerfilEsportivoJogador,
} from '@/types/api/perfis-leaderboards';
import type { AtletaPublico } from '@/types/publico';

function normalizarNomeUsuario(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

function mapearPosicao(posicao: string): PosicaoPrincipal | null {
  const normalizada = posicao.toLowerCase();
  if (normalizada.includes('goleiro')) return 'GOLEIRO';
  if (normalizada.includes('zagueiro')) return 'ZAGUEIRO';
  if (normalizada.includes('lateral')) return 'LATERAL';
  if (normalizada.includes('meia')) return 'MEIO_CAMPO';
  if (normalizada.includes('atacante')) return 'ATACANTE';
  return null;
}

function paginar<T>(itens: T[], pagina = 1, tamanho = 20): Pagina<T> {
  const totalItens = itens.length;
  const totalPaginas = Math.max(1, Math.ceil(totalItens / tamanho));
  const inicio = (pagina - 1) * tamanho;
  return {
    itens: itens.slice(inicio, inicio + tamanho),
    pagina,
    tamanho,
    totalItens,
    totalPaginas,
  };
}

function encontrarAtletaMock(identificador: string): AtletaPublico | undefined {
  const termo = identificador.trim().toLowerCase();
  return atletasPublicosMock.find(
    (atleta) =>
      String(atleta.id) === termo ||
      normalizarNomeUsuario(atleta.nome) === termo,
  );
}

function erroNaoEncontrado(recurso: string): ErroApi {
  return new ErroApi({
    type: 'about:blank',
    title: 'Recurso não encontrado',
    status: 404,
    codigo: 'RECURSO_NAO_ENCONTRADO',
    detail: `${recurso} não encontrado no modo protótipo.`,
  });
}

function mapearEstadoCampeonato(
  estado: (typeof campeonatosPublicosMock)[number]['estado'],
): EstadoCampeonato {
  if (estado === 'EM_CONFIGURACAO') return 'EM_INSCRICOES';
  return estado;
}

export class PerfisLeaderboardsPrototipo implements PerfisLeaderboardsApi {
  async consultarPerfilEsportivo(
    nomeUsuario: string,
  ): Promise<PerfilEsportivoJogador> {
    const atleta = encontrarAtletaMock(nomeUsuario);
    if (!atleta) throw erroNaoEncontrado('Atleta');

    const pontos = atleta.golsPublicados * 5 + atleta.partidasPublicadas * 2;
    const ordenados = [...atletasPublicosMock].sort(
      (a, b) =>
        b.golsPublicados * 5 +
        b.partidasPublicadas * 2 -
        (a.golsPublicados * 5 + a.partidasPublicadas * 2),
    );
    const posicaoGlobal =
      ordenados.findIndex((item) => item.id === atleta.id) + 1;

    return {
      nome: atleta.nome,
      nomeUsuario: normalizarNomeUsuario(atleta.nome),
      idade: null,
      municipio: {
        id: `municipio-${normalizarNomeUsuario(atleta.municipio)}`,
        nome: atleta.municipio,
        uf: atleta.uf,
      },
      fotoUrl: null,
      biografia: atleta.bio ?? null,
      posicaoPrincipal: mapearPosicao(atleta.posicao),
      estatisticas: {
        partidas: atleta.partidasPublicadas,
        vitorias: Math.floor(atleta.partidasPublicadas * 0.5),
        empates: Math.floor(atleta.partidasPublicadas * 0.25),
        derrotas: Math.max(
          0,
          atleta.partidasPublicadas -
            Math.floor(atleta.partidasPublicadas * 0.5) -
            Math.floor(atleta.partidasPublicadas * 0.25),
        ),
        gols: atleta.golsPublicados,
        defesasNormais: atleta.posicao.toLowerCase().includes('goleiro')
          ? atleta.partidasPublicadas * 3
          : 0,
        penaltisDefendidos: 0,
        amarelos: 1,
        vermelhos: 0,
      },
      posicoesLeaderboard: [
        {
          recorte: 'GLOBAL',
          referenciaId: null,
          referenciaNome: null,
          posicao: posicaoGlobal,
          pontosTotais: pontos,
        },
      ],
    };
  }

  async listarHistoricoTimes(
    nomeUsuario: string,
    pagina = 1,
    tamanho = 20,
  ): Promise<Pagina<ItemHistoricoTimeJogador>> {
    const atleta = encontrarAtletaMock(nomeUsuario);
    if (!atleta) throw erroNaoEncontrado('Atleta');

    const itens: ItemHistoricoTimeJogador[] = atleta.historicoTimes.map(
      (vinculo, index) => {
        const timeMock = timesPublicosMock.find((t) => t.nome === vinculo.time);
        return {
          time: {
            id: timeMock ? String(timeMock.id) : `time-mock-${index + 1}`,
            nome: vinculo.time,
            sigla: timeMock?.escudo ?? vinculo.time.slice(0, 3).toUpperCase(),
            status: 'ATIVO',
          },
          funcao: vinculo.funcao.toLowerCase().includes('capit')
            ? 'CAPITAO'
            : 'ATLETA',
          iniciadoEm: `${vinculo.inicio}-01-01T00:00:00.000Z`,
          encerradoEm: vinculo.fim
            ? `${vinculo.fim}-12-31T00:00:00.000Z`
            : null,
        };
      },
    );

    return paginar(itens, pagina, tamanho);
  }

  async listarHistoricoCampeonatos(
    nomeUsuario: string,
    pagina = 1,
    tamanho = 20,
  ): Promise<Pagina<ItemHistoricoCampeonatoJogador>> {
    const atleta = encontrarAtletaMock(nomeUsuario);
    if (!atleta) throw erroNaoEncontrado('Atleta');

    const timeDoAtleta = timesPublicosMock.find((t) =>
      t.atletaIds.includes(atleta.id),
    );
    const campeonatosDoTime = timeDoAtleta
      ? campeonatosPublicosMock.filter(
          (c) => c.publicado && c.timeIds.includes(timeDoAtleta.id),
        )
      : [];

    const itens: ItemHistoricoCampeonatoJogador[] = campeonatosDoTime.map(
      (campeonato) => ({
        campeonato: {
          id: String(campeonato.id),
          nome: campeonato.nome,
          status: mapearEstadoCampeonato(campeonato.estado),
        },
        time: {
          id: String(timeDoAtleta?.id ?? 1),
          nome: timeDoAtleta?.nome ?? 'Vila Nova FC',
          sigla: timeDoAtleta?.escudo ?? 'VN',
        },
        inscritoEm: `${campeonato.inicio}T00:00:00.000Z`,
        estatisticas: {
          partidas: atleta.partidasPublicadas,
          gols: atleta.golsPublicados,
          amarelos: 0,
          vermelhos: 0,
        },
      }),
    );

    return paginar(itens, pagina, tamanho);
  }

  async consultarLeaderboardAtletas({
    recorte,
    busca,
    pagina = 1,
    tamanho = 20,
  }: FiltrosLeaderboard): Promise<PaginaLeaderboardAtletas> {
    const termo = busca?.trim().toLocaleLowerCase('pt-BR') ?? '';
    const ordenados = [...atletasPublicosMock]
      .filter(
        (atleta) =>
          !termo ||
          atleta.nome.toLocaleLowerCase('pt-BR').includes(termo) ||
          atleta.posicao.toLocaleLowerCase('pt-BR').includes(termo),
      )
      .sort(
        (a, b) =>
          b.golsPublicados * 5 +
          b.partidasPublicadas * 2 -
          (a.golsPublicados * 5 + a.partidasPublicadas * 2),
      );

    const itens: ItemLeaderboardAtleta[] = ordenados.map((atleta, index) => {
      const timeAtual = timesPublicosMock.find((t) =>
        t.atletaIds.includes(atleta.id),
      );
      return {
        posicao: index + 1,
        jogador: {
          nome: atleta.nome,
          nomeUsuario: normalizarNomeUsuario(atleta.nome),
          fotoUrl: null,
          anonimo: false,
        },
        timeContextual:
          recorte === 'CAMPEONATO' && timeAtual
            ? {
                id: String(timeAtual.id),
                nome: timeAtual.nome,
                sigla: timeAtual.escudo,
              }
            : null,
        pontosTotais: atleta.golsPublicados * 5 + atleta.partidasPublicadas * 2,
      };
    });

    return {
      recorte,
      ...paginar(itens, pagina, tamanho),
    };
  }

  async consultarLeaderboardTimes({
    recorte,
    busca,
    pagina = 1,
    tamanho = 20,
  }: FiltrosLeaderboard): Promise<PaginaLeaderboardTimes> {
    const termo = busca?.trim().toLocaleLowerCase('pt-BR') ?? '';
    const filtrados = timesPublicosMock
      .filter((time) => time.publicado)
      .filter(
        (time) =>
          !termo ||
          time.nome.toLocaleLowerCase('pt-BR').includes(termo) ||
          time.escudo.toLocaleLowerCase('pt-BR').includes(termo),
      );

    const itens: ItemLeaderboardTime[] = filtrados.map((time, index) => ({
      posicao: index + 1,
      time: {
        id: String(time.id),
        nome: time.nome,
        sigla: time.escudo,
        status: 'ATIVO',
      },
      pontosTotais: (filtrados.length - index) * 10,
    }));

    return {
      recorte,
      ...paginar(itens, pagina, tamanho),
    };
  }
}
