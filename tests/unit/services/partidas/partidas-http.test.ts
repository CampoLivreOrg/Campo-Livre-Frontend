import { describe, expect, it, vi } from 'vitest';

import { PartidasHttp } from '@/services/partidas/partidas-http';

describe('PartidasHttp', () => {
  it('lista a agenda com os filtros públicos canônicos e consulta o detalhe sem Bearer', async () => {
    const response = {
      itens: [],
      pagina: 1,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 0,
    };
    const request = vi.fn().mockResolvedValue(response);
    const api = new PartidasHttp({ request });
    const signal = new AbortController().signal;

    await api.listarAgenda(
      {
        pagina: 1,
        tamanho: 20,
        campeonatoId: 'camp-1',
        faseId: 'fase-1',
        timeId: 'time-1',
        campoId: 'campo-1',
        municipioId: 'municipio-1',
        estado: 'AGENDADA',
        inicioDe: '2026-09-01T00:00:00.000Z',
        inicioAte: '2026-09-30T23:59:59.000Z',
      },
      { signal },
    );
    await api.consultarPartida('partida 1', { signal });

    expect(request.mock.calls).toEqual([
      [
        '/partidas?pagina=1&tamanho=20&campeonatoId=camp-1&faseId=fase-1&timeId=time-1&campoId=campo-1&municipioId=municipio-1&estado=AGENDADA&inicioDe=2026-09-01T00%3A00%3A00.000Z&inicioAte=2026-09-30T23%3A59%3A59.000Z',
        { signal },
      ],
      ['/partidas/partida%201', { signal }],
    ]);
  });

  it('consulta a artilharia pública sem Bearer', async () => {
    const response = {
      itens: [],
      pagina: 2,
      tamanho: 10,
      totalItens: 0,
      totalPaginas: 0,
    };
    const request = vi.fn().mockResolvedValue(response);
    const api = new PartidasHttp({ request });

    await expect(
      api.consultarArtilharia('campeonato 1', 2, 10),
    ).resolves.toEqual(response);
    expect(request).toHaveBeenCalledWith(
      '/campeonatos/campeonato%201/artilharia?pagina=2&tamanho=10',
    );
  });

  it('registra WO definitivo com idempotência e o DTO canônico', async () => {
    const response = {
      partidaId: 'partida-1',
      estadoPartida: 'ENCERRADA_WO',
      timeBeneficiadoId: 'time-1',
      timeInfratorId: 'time-2',
      placar: { golsMandante: 3, golsVisitante: 0 },
      registradoEm: '2026-08-28T12:00:00.000Z',
    };
    const request = vi.fn().mockResolvedValue(response);
    const api = new PartidasHttp({ request });
    const input = {
      confirmacaoDefinitiva: true as const,
      timeBeneficiadoId: 'time-1',
      fundamentoCodigo: 'AUSENCIA',
      justificativa: 'Equipe adversária não compareceu.',
      referenciaAdministrativa: null,
    };

    await expect(
      api.registrarWo('partida-1', 'token', input, 'wo-1'),
    ).resolves.toEqual(response);
    expect(request).toHaveBeenCalledWith('/partidas/partida-1/wo', {
      method: 'POST',
      accessToken: 'token',
      headers: { 'Idempotency-Key': 'wo-1' },
      body: input,
    });
  });

  it('consulta as escalações e publica a Súmula definitiva com idempotência', async () => {
    const request = vi.fn().mockResolvedValue({});
    const api = new PartidasHttp({ request });
    const input = {
      confirmacaoDefinitiva: true as const,
      placar: {
        regulamentar: { mandante: 1, visitante: 0 },
        prorrogacao: null,
        penaltis: null,
      },
      arbitragem: {
        arbitro: 'Carlos Silva',
        assistente1: null,
        assistente2: null,
        quartoArbitro: null,
      },
      relatorio: null,
      defesasNormais: [],
      eventos: [],
    };

    await api.consultarEscalacao('partida 1', 'time campeonato 1', 'token');
    await api.publicarSumula('partida 1', 'token', input, 'sumula-1');

    expect(request.mock.calls).toEqual([
      [
        '/partidas/partida%201/escalacoes/time%20campeonato%201',
        { accessToken: 'token' },
      ],
      [
        '/partidas/partida%201/sumulas',
        {
          method: 'POST',
          accessToken: 'token',
          headers: { 'Idempotency-Key': 'sumula-1' },
          body: input,
        },
      ],
    ]);
  });

  it('lista e administra agendamentos com versão concorrente e cancelamento', async () => {
    const request = vi.fn().mockResolvedValue({});
    const api = new PartidasHttp({ request });
    const signal = new AbortController().signal;

    await api.listarAgenda(
      { campeonatoId: 'camp-1', pagina: 1, tamanho: 100 },
      { signal },
    );
    await api.consultarAdministracao('partida-1', 'token', { signal });
    await api.salvarAgendamento('partida-1', 'token', {
      inicioEm: '2026-09-01T18:00:00.000Z',
      campoId: 'campo-1',
      autorizacaoExternaConfirmada: true,
      motivo: null,
      versaoEsperada: 1,
    });
    await api.adiarPartida('partida-1', 'token', {
      motivo: 'Chuva forte',
      confirmacao: true,
      versaoEsperada: 2,
    });
    await api.cancelarPartida('partida-1', 'token', {
      motivo: 'Decisão administrativa',
      categoriaPublica: 'DECISAO_ADMINISTRATIVA',
      confirmacao: true,
      versaoEsperada: 3,
    });

    expect(request.mock.calls).toEqual([
      ['/partidas?pagina=1&tamanho=100&campeonatoId=camp-1', { signal }],
      ['/partidas/partida-1/administracao', { accessToken: 'token', signal }],
      [
        '/partidas/partida-1/agendamento',
        {
          method: 'PUT',
          accessToken: 'token',
          body: {
            inicioEm: '2026-09-01T18:00:00.000Z',
            campoId: 'campo-1',
            autorizacaoExternaConfirmada: true,
            motivo: null,
            versaoEsperada: 1,
          },
        },
      ],
      [
        '/partidas/partida-1/adiamentos',
        {
          method: 'POST',
          accessToken: 'token',
          body: { motivo: 'Chuva forte', confirmacao: true, versaoEsperada: 2 },
        },
      ],
      [
        '/partidas/partida-1/cancelamentos',
        {
          method: 'POST',
          accessToken: 'token',
          body: {
            motivo: 'Decisão administrativa',
            categoriaPublica: 'DECISAO_ADMINISTRATIVA',
            confirmacao: true,
            versaoEsperada: 3,
          },
        },
      ],
    ]);
  });

  it('salva escalação, consulta/baixa PDF da súmula e consulta estatísticas do jogador', async () => {
    const request = vi.fn().mockResolvedValue({});
    const requestBlob = vi.fn().mockResolvedValue({
      blob: new Blob(['pdf'], { type: 'application/pdf' }),
      filename: 'sumula-1.pdf',
    });
    const api = new PartidasHttp({ request, requestBlob });

    await api.salvarEscalacao('partida-1', 'tc-1', 'token', {
      atletas: [
        {
          atletaCampeonatoId: 'ac-1',
          situacao: 'TITULAR',
          posicaoUsada: 'GOLEIRO',
          numeroCamisa: 1,
          ordem: 1,
        },
      ],
    });
    await api.consultarStatusPdfSumula('partida-1', 'token', true);
    const pdf = await api.baixarPdfSumula('partida-1', 'token');
    await api.consultarEstatisticasJogador('marcos.oliveira', {
      campeonatoId: 'camp-1',
    });

    expect(pdf.filename).toBe('sumula-1.pdf');
    expect(request.mock.calls).toEqual([
      [
        '/partidas/partida-1/escalacoes/tc-1',
        {
          method: 'PUT',
          accessToken: 'token',
          body: {
            atletas: [
              {
                atletaCampeonatoId: 'ac-1',
                situacao: 'TITULAR',
                posicaoUsada: 'GOLEIRO',
                numeroCamisa: 1,
                ordem: 1,
              },
            ],
          },
        },
      ],
      [
        '/partidas/partida-1/sumula/pdf?exigirDisponivel=true',
        { accessToken: 'token' },
      ],
      ['/jogadores/marcos.oliveira/estatisticas?campeonatoId=camp-1'],
    ]);
    expect(requestBlob).toHaveBeenCalledWith(
      '/partidas/partida-1/sumula/pdf/conteudo',
      { accessToken: 'token' },
    );
  });

  it('preserva timeCampeonatoId nos times da agenda e do detalhe público', async () => {
    const agenda = {
      itens: [
        {
          partidaId: 'p-1',
          campeonato: { id: 'c-1', nome: 'Liga' },
          faseId: 'f-1',
          rodada: 1,
          mandante: {
            timeId: 't-1',
            timeCampeonatoId: 'tc-1',
            nome: 'Time A',
            sigla: 'TMA',
          },
          visitante: {
            timeId: 't-2',
            timeCampeonatoId: 'tc-2',
            nome: 'Time B',
            sigla: 'TMB',
          },
          inicioEm: '2026-10-01T18:00:00.000Z',
          campo: null,
          estado: 'AGENDADA',
        },
      ],
      pagina: 1,
      tamanho: 20,
      totalItens: 1,
      totalPaginas: 1,
    };
    const detalhe = {
      partidaId: 'p-1',
      mandante: {
        timeId: 't-1',
        timeCampeonatoId: 'tc-1',
        nome: 'Time A',
        sigla: 'TMA',
        escudoUrl: null,
      },
      visitante: {
        timeId: 't-2',
        timeCampeonatoId: 'tc-2',
        nome: 'Time B',
        sigla: 'TMB',
        escudoUrl: null,
      },
    };
    const request = vi
      .fn()
      .mockResolvedValueOnce(agenda)
      .mockResolvedValueOnce(detalhe);
    const api = new PartidasHttp({ request });

    const lista = await api.listarAgenda({ campeonatoId: 'c-1' });
    const item = await api.consultarPartida('p-1');

    expect(lista.itens[0]?.mandante.timeCampeonatoId).toBe('tc-1');
    expect(lista.itens[0]?.visitante.timeCampeonatoId).toBe('tc-2');
    expect(item.mandante.timeCampeonatoId).toBe('tc-1');
    expect(item.visitante.timeCampeonatoId).toBe('tc-2');
  });
});
