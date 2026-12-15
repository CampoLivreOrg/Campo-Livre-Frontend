'use client';

import { ArrowLeft, Download, Plus, RefreshCw, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { PlacarAnimado } from '@/components/ui/animacoes-futebol';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { usePartidasApi } from '@/contexts/partidas-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import {
  rotulosPosicaoEscalacao,
  traduzirCodigoDominio,
} from '@/services/campeonatos/rotulos-dominio';
import type {
  DetalheAdministrativoPartida,
  DetalhePublicoPartida,
  EscalacaoPartida,
  EventoSumulaInput,
  PeriodoEventoSumula,
  StatusPdfSumula,
  SumulaDefinitivaInput,
  TipoEventoSumula,
} from '@/types/api/partidas';

type DadosSumula = {
  detalhe: DetalheAdministrativoPartida;
  publico: DetalhePublicoPartida;
  mandante: EscalacaoPartida;
  visitante: EscalacaoPartida;
};

type EventoLocal = EventoSumulaInput & { idLocal: string };

const rotulosTipoEvento: Record<TipoEventoSumula, string> = {
  GOL: 'Gol',
  GOL_CONTRA: 'Gol contra',
  CARTAO_AMARELO: 'Cartão amarelo',
  CARTAO_VERMELHO: 'Cartão vermelho',
  SUBSTITUICAO: 'Substituição',
  DEFESA_PENALTI: 'Defesa de pênalti',
  PENALTI_DISPUTA_CONVERTIDO: 'Pênalti convertido (disputa)',
};

const rotulosPeriodo: Record<PeriodoEventoSumula, string> = {
  PRIMEIRO_TEMPO: '1º tempo',
  SEGUNDO_TEMPO: '2º tempo',
  PRIMEIRO_TEMPO_PRORROGACAO: '1º tempo (prorrogação)',
  SEGUNDO_TEMPO_PRORROGACAO: '2º tempo (prorrogação)',
  DISPUTA_PENALTIS: 'Disputa de pênaltis',
};

const rotulosPeriodoCurto: Record<PeriodoEventoSumula, string> = {
  PRIMEIRO_TEMPO: '1ºT',
  SEGUNDO_TEMPO: '2ºT',
  PRIMEIRO_TEMPO_PRORROGACAO: '1ºT Prorr.',
  SEGUNDO_TEMPO_PRORROGACAO: '2ºT Prorr.',
  DISPUTA_PENALTIS: 'Pênaltis',
};

const rotulosStatusPdf: Record<
  StatusPdfSumula['status'] | 'INEXISTENTE',
  string
> = {
  INEXISTENTE: 'Não gerado',
  PENDENTE: 'Em processamento',
  GERADO: 'Disponível para download',
  FALHOU: 'Falha na geração',
};

function formatarOpcaoAtleta(
  atleta: EscalacaoPartida['atletas'][number],
): string {
  const camisa = atleta.numeroCamisa !== null ? `#${atleta.numeroCamisa} ` : '';
  const posicao =
    rotulosPosicaoEscalacao[atleta.posicaoUsada] ??
    traduzirCodigoDominio(atleta.posicaoUsada);
  return `${camisa}${atleta.nomeExibicao} · ${posicao}`;
}

function textoOpcional(valor: string): string | null {
  const normalizado = valor.trim();
  return normalizado || null;
}

function dispararDownloadBlob(blob: Blob, nomeArquivo: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function EscalacaoLeitura({
  nomeTime,
  escalacao,
}: {
  nomeTime: string;
  escalacao: EscalacaoPartida;
}) {
  return (
    <Card role="region" aria-label={`Escalação de ${nomeTime}`} className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold">{nomeTime}</h3>
        <span className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Informada pelo capitão
        </span>
      </div>
      <div className="mt-4 divide-y divide-border">
        {escalacao.atletas.map((atleta) => (
          <div
            key={atleta.atletaCampeonatoId}
            className="grid gap-1 py-3 text-sm sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4"
          >
            <span className="flex items-center gap-2">
              {atleta.numeroCamisa !== null ? (
                <span className="text-xs font-semibold text-muted-foreground">
                  #{atleta.numeroCamisa}
                </span>
              ) : null}
              <strong>{atleta.nomeExibicao}</strong>
            </span>
            <span>{atleta.situacao === 'TITULAR' ? 'Titular' : 'Reserva'}</span>
            <span className="text-muted-foreground">
              {rotulosPosicaoEscalacao[atleta.posicaoUsada] ??
                traduzirCodigoDominio(atleta.posicaoUsada)}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function TelaSumulaIntegrada({
  campeonatoId,
  partidaId,
}: {
  campeonatoId: string;
  partidaId: string;
}) {
  const api = usePartidasApi();
  const { executarAutenticado } = useSessao();
  const router = useRouter();
  const chaveIdempotencia = useRef(crypto.randomUUID());
  const sequenciaEvento = useRef(0);

  const [dados, setDados] = useState<DadosSumula | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [arbitro, setArbitro] = useState('');
  const [assistente1, setAssistente1] = useState('');
  const [assistente2, setAssistente2] = useState('');
  const [quartoArbitro, setQuartoArbitro] = useState('');
  const [relatorio, setRelatorio] = useState('');

  const [prorrogacaoAtiva, setProrrogacaoAtiva] = useState(false);
  const [penaltisAtivos, setPenaltisAtivos] = useState(false);
  const [eventos, setEventos] = useState<EventoLocal[]>([]);
  const [defesasPorGoleiro, setDefesasPorGoleiro] = useState<
    Record<string, number>
  >({});

  // Formulário de novo evento
  const [novoTipo, setNovoTipo] = useState<TipoEventoSumula>('GOL');
  const [novoPeriodo, setNovoPeriodo] =
    useState<PeriodoEventoSumula>('PRIMEIRO_TEMPO');
  const [novoTimeId, setNovoTimeId] = useState('');
  const [novoAtletaPrincipalId, setNovoAtletaPrincipalId] = useState('');
  const [novoAtletaEntradaId, setNovoAtletaEntradaId] = useState('');
  const [novoGoleiroVazadoId, setNovoGoleiroVazadoId] = useState('');
  const [novoMinuto, setNovoMinuto] = useState('15');
  const [novoAcrescimo, setNovoAcrescimo] = useState('');
  const [novaOrdemPenalti, setNovaOrdemPenalti] = useState('1');
  const [erroEvento, setErroEvento] = useState('');

  const [confirmado, setConfirmado] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const [statusPdf, setStatusPdf] = useState<StatusPdfSumula | null>(null);
  const [carregandoPdf, setCarregandoPdf] = useState(false);
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const [erroPdf, setErroPdf] = useState('');

  const consultarPdf = useCallback(async () => {
    if (!api.consultarStatusPdfSumula) return;
    setCarregandoPdf(true);
    setErroPdf('');
    try {
      const status = await executarAutenticado((token) =>
        api.consultarStatusPdfSumula!(partidaId, token),
      );
      setStatusPdf(status);
    } catch {
      setErroPdf('Não foi possível consultar o status do PDF oficial.');
    } finally {
      setCarregandoPdf(false);
    }
  }, [api, executarAutenticado, partidaId]);

  useEffect(() => {
    let ativo = true;
    if (!api.consultarEscalacao || !api.publicarSumula) {
      Promise.resolve().then(() => {
        if (!ativo) return;
        setErro('A integração da Súmula não está disponível.');
        setCarregando(false);
      });
      return () => {
        ativo = false;
      };
    }
    const consultarEscalacao = api.consultarEscalacao.bind(api);
    void executarAutenticado(async (token) => {
      const [detalhe, publico] = await Promise.all([
        api.consultarAdministracao(partidaId, token),
        api.consultarPartida(partidaId),
      ]);
      if (detalhe.campeonatoId !== campeonatoId) {
        throw new Error('PARTIDA_FORA_DO_CAMPEONATO');
      }
      const [mandante, visitante] = await Promise.all([
        consultarEscalacao(partidaId, detalhe.mandante.timeCampeonatoId, token),
        consultarEscalacao(
          partidaId,
          detalhe.visitante.timeCampeonatoId,
          token,
        ),
      ]);
      return { detalhe, publico, mandante, visitante };
    }).then(
      (resultado) => {
        if (!ativo) return;
        setDados(resultado);
        setNovoTimeId(resultado.detalhe.mandante.timeCampeonatoId);
        setNovoAtletaPrincipalId(
          resultado.mandante.atletas[0]?.atletaCampeonatoId ?? '',
        );
        const primeiroGoleiroVisitante = resultado.visitante.atletas.find(
          (item) => item.posicaoUsada === 'GOLEIRO',
        );
        setNovoGoleiroVazadoId(
          primeiroGoleiroVisitante?.atletaCampeonatoId ?? '',
        );
        setCarregando(false);
        if (resultado.detalhe.estado === 'ENCERRADA_SUMULA') {
          void consultarPdf();
        }
      },
      () => {
        if (!ativo) return;
        setErro(
          'Não foi possível carregar a partida e as escalações registradas pelos capitães.',
        );
        setCarregando(false);
      },
    );
    return () => {
      ativo = false;
    };
  }, [api, campeonatoId, consultarPdf, executarAutenticado, partidaId]);

  const atletasPorId = useMemo(() => {
    const mapa = new Map<
      string,
      EscalacaoPartida['atletas'][number] & { timeCampeonatoId: string }
    >();
    if (!dados) return mapa;
    for (const atleta of dados.mandante.atletas) {
      mapa.set(atleta.atletaCampeonatoId, {
        ...atleta,
        timeCampeonatoId: dados.detalhe.mandante.timeCampeonatoId,
      });
    }
    for (const atleta of dados.visitante.atletas) {
      mapa.set(atleta.atletaCampeonatoId, {
        ...atleta,
        timeCampeonatoId: dados.detalhe.visitante.timeCampeonatoId,
      });
    }
    return mapa;
  }, [dados]);

  const placarCalculado = useMemo(() => {
    const regulamentar = { mandante: 0, visitante: 0 };
    const prorrogacao = { mandante: 0, visitante: 0 };
    const penaltis = { mandante: 0, visitante: 0 };
    if (!dados) return { regulamentar, prorrogacao, penaltis };
    const mandanteId = dados.detalhe.mandante.timeCampeonatoId;

    for (const evento of eventos) {
      if (evento.tipo === 'GOL' || evento.tipo === 'GOL_CONTRA') {
        const creditoMandante =
          evento.tipo === 'GOL_CONTRA'
            ? evento.timeCampeonatoId !== mandanteId
            : evento.timeCampeonatoId === mandanteId;
        if (
          evento.periodo === 'PRIMEIRO_TEMPO' ||
          evento.periodo === 'SEGUNDO_TEMPO'
        ) {
          if (creditoMandante) regulamentar.mandante += 1;
          else regulamentar.visitante += 1;
        } else if (
          evento.periodo === 'PRIMEIRO_TEMPO_PRORROGACAO' ||
          evento.periodo === 'SEGUNDO_TEMPO_PRORROGACAO'
        ) {
          if (creditoMandante) prorrogacao.mandante += 1;
          else prorrogacao.visitante += 1;
        }
      } else if (evento.tipo === 'PENALTI_DISPUTA_CONVERTIDO') {
        if (evento.timeCampeonatoId === mandanteId) penaltis.mandante += 1;
        else penaltis.visitante += 1;
      }
    }
    return { regulamentar, prorrogacao, penaltis };
  }, [dados, eventos]);

  if (carregando) return <p role="status">Carregando Súmula...</p>;
  if (!dados) {
    return (
      <Card className="p-6">
        <h1 className="font-display text-2xl font-semibold">
          Súmula indisponível
        </h1>
        <p role="alert" className="mt-2 text-sm text-destructive">
          {erro}
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Se a partida não tiver escalações enviadas e precisar ser encerrada
          por WO, acesse a aba Partidas do campeonato.
        </p>
        <Button asChild variant="campoOutline" className="mt-4">
          <Link href={`/organizador/campeonato/${campeonatoId}?secao=partidas`}>
            Voltar para Partidas
          </Link>
        </Button>
      </Card>
    );
  }

  const { detalhe, publico, mandante, visitante } = dados;
  const encerradaSumula = detalhe.estado === 'ENCERRADA_SUMULA';
  const podePublicar = detalhe.operacoesPermitidas.includes('PUBLICAR_SUMULA');
  const mataMata = publico.fase.tipo === 'MATA_MATA';

  const goleirosMandante = mandante.atletas.filter(
    (atleta) => atleta.posicaoUsada === 'GOLEIRO',
  );
  const goleirosVisitante = visitante.atletas.filter(
    (atleta) => atleta.posicaoUsada === 'GOLEIRO',
  );
  const todosGoleiros = [
    ...goleirosMandante.map((atleta) => ({
      ...atleta,
      nomeTime: detalhe.mandante.nome,
    })),
    ...goleirosVisitante.map((atleta) => ({
      ...atleta,
      nomeTime: detalhe.visitante.nome,
    })),
  ];

  const totalMandante =
    placarCalculado.regulamentar.mandante +
    (prorrogacaoAtiva ? placarCalculado.prorrogacao.mandante : 0);
  const totalVisitante =
    placarCalculado.regulamentar.visitante +
    (prorrogacaoAtiva ? placarCalculado.prorrogacao.visitante : 0);
  const empatadoNoTempo = totalMandante === totalVisitante;
  const penaltisEmpatados =
    !penaltisAtivos ||
    placarCalculado.penaltis.mandante === placarCalculado.penaltis.visitante;
  const mataMataSemVencedor = mataMata && empatadoNoTempo && penaltisEmpatados;

  const atletasTimeSelecionado =
    novoTimeId === detalhe.visitante.timeCampeonatoId
      ? visitante.atletas
      : mandante.atletas;
  const titularesTimeSelecionado = atletasTimeSelecionado.filter(
    (item) => item.situacao === 'TITULAR',
  );
  const reservasTimeSelecionado = atletasTimeSelecionado.filter(
    (item) => item.situacao === 'RESERVA',
  );
  const atletasElegiveisPrincipal =
    novoTipo === 'DEFESA_PENALTI'
      ? atletasTimeSelecionado.filter((item) => item.posicaoUsada === 'GOLEIRO')
      : novoTipo === 'SUBSTITUICAO'
        ? titularesTimeSelecionado.length > 0
          ? titularesTimeSelecionado
          : atletasTimeSelecionado
        : atletasTimeSelecionado;
  const atletasElegiveisEntrada =
    reservasTimeSelecionado.length > 0
      ? reservasTimeSelecionado
      : atletasTimeSelecionado.filter(
          (item) => item.atletaCampeonatoId !== novoAtletaPrincipalId,
        );
  const goleirosVazadosElegiveis =
    novoTipo === 'GOL'
      ? novoTimeId === detalhe.mandante.timeCampeonatoId
        ? goleirosVisitante
        : goleirosMandante
      : novoTimeId === detalhe.mandante.timeCampeonatoId
        ? goleirosMandante
        : goleirosVisitante;

  const periodosDisponiveis: PeriodoEventoSumula[] = (() => {
    if (novoTipo === 'PENALTI_DISPUTA_CONVERTIDO') {
      return ['DISPUTA_PENALTIS'];
    }
    const base: PeriodoEventoSumula[] = ['PRIMEIRO_TEMPO', 'SEGUNDO_TEMPO'];
    if (prorrogacaoAtiva) {
      base.push('PRIMEIRO_TEMPO_PRORROGACAO', 'SEGUNDO_TEMPO_PRORROGACAO');
    }
    if (novoTipo === 'DEFESA_PENALTI' && penaltisAtivos) {
      base.push('DISPUTA_PENALTIS');
    }
    return base;
  })();

  const periodoEfetivo: PeriodoEventoSumula = periodosDisponiveis.includes(
    novoPeriodo,
  )
    ? novoPeriodo
    : periodosDisponiveis[0]!;
  const eventoDeDisputaPenaltis = periodoEfetivo === 'DISPUTA_PENALTIS';
  const eventoDeGol = novoTipo === 'GOL' || novoTipo === 'GOL_CONTRA';
  const eventoDeSubstituicao = novoTipo === 'SUBSTITUICAO';

  function sincronizarSeletores(
    proximoTipo: TipoEventoSumula,
    proximoTimeId: string,
  ) {
    const atletasTime =
      proximoTimeId === detalhe.visitante.timeCampeonatoId
        ? visitante.atletas
        : mandante.atletas;
    const titulares = atletasTime.filter((item) => item.situacao === 'TITULAR');
    const reservas = atletasTime.filter((item) => item.situacao === 'RESERVA');
    const candidatosPrincipal =
      proximoTipo === 'DEFESA_PENALTI'
        ? atletasTime.filter((item) => item.posicaoUsada === 'GOLEIRO')
        : proximoTipo === 'SUBSTITUICAO'
          ? titulares.length > 0
            ? titulares
            : atletasTime
          : atletasTime;
    const primeiroPrincipal = candidatosPrincipal[0]?.atletaCampeonatoId ?? '';
    setNovoAtletaPrincipalId(primeiroPrincipal);
    const segundoAtleta =
      (proximoTipo === 'SUBSTITUICAO' && reservas.length > 0
        ? reservas[0]?.atletaCampeonatoId
        : atletasTime.find(
            (item) => item.atletaCampeonatoId !== primeiroPrincipal,
          )?.atletaCampeonatoId) ?? '';
    setNovoAtletaEntradaId(segundoAtleta);
    const goleirosAlvo =
      proximoTipo === 'GOL'
        ? proximoTimeId === detalhe.mandante.timeCampeonatoId
          ? goleirosVisitante
          : goleirosMandante
        : proximoTimeId === detalhe.mandante.timeCampeonatoId
          ? goleirosMandante
          : goleirosVisitante;
    setNovoGoleiroVazadoId(goleirosAlvo[0]?.atletaCampeonatoId ?? '');
    if (proximoTipo === 'PENALTI_DISPUTA_CONVERTIDO') {
      setNovoPeriodo('DISPUTA_PENALTIS');
    } else if (novoPeriodo === 'DISPUTA_PENALTIS') {
      setNovoPeriodo('PRIMEIRO_TEMPO');
    }
  }

  function adicionarEvento() {
    setErroEvento('');
    if (!novoAtletaPrincipalId) {
      setErroEvento('Selecione o atleta principal para registrar o evento.');
      return;
    }
    if (eventoDeSubstituicao) {
      if (
        !novoAtletaEntradaId ||
        novoAtletaEntradaId === novoAtletaPrincipalId
      ) {
        setErroEvento(
          'Selecione atletas diferentes para saída e entrada na substituição.',
        );
        return;
      }
    }
    if (eventoDeGol && !novoGoleiroVazadoId) {
      setErroEvento(
        'Selecione o goleiro vazado (é obrigatório haver um goleiro escalado).',
      );
      return;
    }
    let minutoRegulamentar: number | null = null;
    let acrescimo: number | null = null;
    let ordemCobrancaPenalti: number | null = null;

    if (eventoDeDisputaPenaltis) {
      const ordem = Number(novaOrdemPenalti);
      if (!Number.isInteger(ordem) || ordem < 1) {
        setErroEvento('Informe uma ordem de cobrança válida (>= 1).');
        return;
      }
      if (eventos.some((item) => item.ordemCobrancaPenalti === ordem)) {
        setErroEvento('Essa ordem de cobrança de pênalti já foi registrada.');
        return;
      }
      ordemCobrancaPenalti = ordem;
    } else {
      const minuto = Number(novoMinuto);
      if (!Number.isInteger(minuto) || minuto < 0) {
        setErroEvento('Informe um minuto regulamentar válido (>= 0).');
        return;
      }
      minutoRegulamentar = minuto;
      if (novoAcrescimo.trim()) {
        const valorAcrescimo = Number(novoAcrescimo);
        if (!Number.isInteger(valorAcrescimo) || valorAcrescimo < 0) {
          setErroEvento('Informe um acréscimo válido (>= 0).');
          return;
        }
        acrescimo = valorAcrescimo;
      }
    }

    const novoEvento: EventoLocal = {
      idLocal: `ev-${++sequenciaEvento.current}`,
      tipo: novoTipo,
      periodo: periodoEfetivo,
      minutoRegulamentar,
      acrescimo,
      ordemCobrancaPenalti,
      timeCampeonatoId: novoTimeId,
      atletaPrincipalId: novoAtletaPrincipalId,
      atletaEntradaId: eventoDeSubstituicao ? novoAtletaEntradaId : null,
      goleiroVazadoId: eventoDeGol ? novoGoleiroVazadoId : null,
    };
    setEventos((atual) => [...atual, novoEvento]);
    if (eventoDeDisputaPenaltis && ordemCobrancaPenalti !== null) {
      setNovaOrdemPenalti(String(ordemCobrancaPenalti + 1));
    }
  }

  function removerEvento(idLocal: string) {
    setEventos((atual) => atual.filter((item) => item.idLocal !== idLocal));
  }

  async function baixarPdf() {
    if (!api.baixarPdfSumula) return;
    setBaixandoPdf(true);
    setErroPdf('');
    try {
      const arquivo = await executarAutenticado((token) =>
        api.baixarPdfSumula!(partidaId, token),
      );
      dispararDownloadBlob(
        arquivo.blob,
        arquivo.filename ?? `sumula-${partidaId}.pdf`,
      );
    } catch {
      setErroPdf('Não foi possível baixar o PDF oficial da súmula.');
    } finally {
      setBaixandoPdf(false);
    }
  }

  async function continuar() {
    setErro('');
    if (!arbitro.trim()) {
      setErro('Informe o árbitro da partida.');
      return;
    }
    if (mataMataSemVencedor) {
      setErro(
        'Mata-mata exige um vencedor. Registre gols, prorrogação ou disputa de pênaltis.',
      );
      return;
    }
    if (!confirmado) {
      setErro('Confirme que revisou os dados da Súmula.');
      return;
    }
    if (!revisando) {
      setRevisando(true);
      return;
    }
    if (!api.publicarSumula) {
      setErro('A publicação integrada não está disponível.');
      return;
    }

    const defesasNormais = Object.entries(defesasPorGoleiro)
      .filter(
        ([, quantidade]) => Number.isInteger(quantidade) && quantidade > 0,
      )
      .map(([atletaCampeonatoId, quantidade]) => ({
        atletaCampeonatoId,
        quantidade,
      }));

    const input: SumulaDefinitivaInput = {
      confirmacaoDefinitiva: true,
      placar: {
        regulamentar: placarCalculado.regulamentar,
        prorrogacao: prorrogacaoAtiva ? placarCalculado.prorrogacao : null,
        penaltis: penaltisAtivos ? placarCalculado.penaltis : null,
      },
      arbitragem: {
        arbitro: arbitro.trim(),
        assistente1: textoOpcional(assistente1),
        assistente2: textoOpcional(assistente2),
        quartoArbitro: textoOpcional(quartoArbitro),
      },
      relatorio: textoOpcional(relatorio),
      defesasNormais,
      eventos: eventos.map(({ idLocal: _idLocal, ...evento }) => evento),
    };

    setEnviando(true);
    try {
      const publicada = await executarAutenticado((token) =>
        api.publicarSumula!(partidaId, token, input, chaveIdempotencia.current),
      );
      setStatusPdf({
        partidaId,
        sumulaId: publicada.sumulaId,
        status: publicada.pdf.status,
        tentativas: 0,
        geradoEm: null,
        podeBaixar: publicada.pdf.status === 'GERADO',
      });
      router.push(
        mataMata
          ? `/organizador/campeonato/${campeonatoId}/partidas?sumula=confirmada&mataMata=1`
          : `/organizador/campeonato/${campeonatoId}/partidas?sumula=confirmada`,
      );
    } catch (erroCapturado: unknown) {
      if (
        erroCapturado instanceof ErroApi &&
        erroCapturado.problem.detail &&
        erroCapturado.problem.detail !== erroCapturado.problem.codigo
      ) {
        setErro(erroCapturado.problem.detail);
      } else {
        setErro(
          'Não foi possível publicar a Súmula. Revise o estado do campeonato e tente novamente.',
        );
      }
    } finally {
      setEnviando(false);
    }
  }

  const golsRegistrados = eventos.filter(
    (item) => item.tipo === 'GOL' || item.tipo === 'GOL_CONTRA',
  );
  const cartoesRegistrados = eventos.filter(
    (item) => item.tipo === 'CARTAO_AMARELO' || item.tipo === 'CARTAO_VERMELHO',
  );
  const substituicoesRegistradas = eventos.filter(
    (item) => item.tipo === 'SUBSTITUICAO',
  );
  const penaltisRegistrados = eventos.filter(
    (item) =>
      item.tipo === 'DEFESA_PENALTI' ||
      item.tipo === 'PENALTI_DISPUTA_CONVERTIDO',
  );

  const placarExibicaoMandante = encerradaSumula
    ? (publico.resultado?.placarRegulamentar.mandante ?? 0)
    : placarCalculado.regulamentar.mandante;
  const placarExibicaoVisitante = encerradaSumula
    ? (publico.resultado?.placarRegulamentar.visitante ?? 0)
    : placarCalculado.regulamentar.visitante;

  return (
    <>
      <Button className="mb-5" variant="ghost" asChild>
        <Link href={`/organizador/campeonato/${campeonatoId}/partidas`}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar para Partidas
        </Link>
      </Button>
      <CabecalhoPagina
        title="Súmula da partida"
        subtitle="Registre os fatos do jogo e confirme o resultado definitivo"
      />

      <Card className="mb-6 border-green-dark/25 p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-green-dark uppercase">
          Rodada {detalhe.rodada} · {publico.fase.nome}
        </p>
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-center">
          <strong className="font-display text-xl">
            {detalhe.mandante.nome}
          </strong>
          <PlacarAnimado
            golsMandante={placarExibicaoMandante}
            golsVisitante={placarExibicaoVisitante}
            tamanho="lg"
            className="justify-self-center"
          />
          <strong className="font-display text-xl">
            {detalhe.visitante.nome}
          </strong>
        </div>
        {prorrogacaoAtiva ? (
          <p className="mt-2 text-center text-sm font-semibold text-foreground">
            Prorrogação: {placarCalculado.prorrogacao.mandante} ×{' '}
            {placarCalculado.prorrogacao.visitante}
          </p>
        ) : null}
        {penaltisAtivos ? (
          <p className="mt-1 text-center text-sm font-semibold text-foreground">
            Pênaltis: {placarCalculado.penaltis.mandante} ×{' '}
            {placarCalculado.penaltis.visitante}
          </p>
        ) : null}
        <p className="mt-3 text-center text-sm text-muted-foreground">
          O placar é calculado automaticamente pelos eventos esportivos
          registrados.
        </p>
      </Card>

      {encerradaSumula || statusPdf ? (
        <section
          aria-labelledby="pdf-sumula-oficial"
          className="mb-8 border-y border-border py-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2
                id="pdf-sumula-oficial"
                className="font-display text-2xl font-semibold"
              >
                PDF oficial da súmula
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {carregandoPdf
                  ? 'Consultando status do documento...'
                  : statusPdf
                    ? `Situação: ${rotulosStatusPdf[statusPdf.status]}`
                    : `Situação: ${rotulosStatusPdf[detalhe.pdfOficial.status]}`}
              </p>
              {erroPdf ? (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {erroPdf}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {api.consultarStatusPdfSumula ? (
                <Button
                  type="button"
                  variant="campoOutline"
                  onClick={() => void consultarPdf()}
                  disabled={carregandoPdf}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Atualizar status
                </Button>
              ) : null}
              {api.baixarPdfSumula && statusPdf?.podeBaixar ? (
                <Button
                  type="button"
                  variant="campo"
                  onClick={() => void baixarPdf()}
                  disabled={baixandoPdf}
                >
                  <Download className="mr-2 h-4 w-4" />
                  {baixandoPdf ? 'Baixando...' : 'Baixar PDF da súmula'}
                </Button>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold">Escalações</h2>
        <p className="text-sm text-muted-foreground">
          No modo integrado, as escalações são registradas pelos capitães e
          apresentadas ao organizador somente para leitura.
        </p>
        <div className="grid gap-4 lg:grid-cols-2">
          <EscalacaoLeitura
            nomeTime={detalhe.mandante.nome}
            escalacao={mandante}
          />
          <EscalacaoLeitura
            nomeTime={detalhe.visitante.nome}
            escalacao={visitante}
          />
        </div>
      </section>

      {!encerradaSumula ? (
        <>
          <section className="mt-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold">
              Equipe de arbitragem
            </h2>
            <Card className="grid gap-4 p-5 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                Árbitro
                <Input
                  className="mt-2"
                  value={arbitro}
                  onChange={(event) => setArbitro(event.target.value)}
                  disabled={revisando}
                />
              </label>
              <label className="text-sm font-semibold">
                Primeiro assistente
                <Input
                  className="mt-2"
                  value={assistente1}
                  onChange={(event) => setAssistente1(event.target.value)}
                  disabled={revisando}
                />
              </label>
              <label className="text-sm font-semibold">
                Segundo assistente
                <Input
                  className="mt-2"
                  value={assistente2}
                  onChange={(event) => setAssistente2(event.target.value)}
                  disabled={revisando}
                />
              </label>
              <label className="text-sm font-semibold">
                Quarto árbitro
                <Input
                  className="mt-2"
                  value={quartoArbitro}
                  onChange={(event) => setQuartoArbitro(event.target.value)}
                  disabled={revisando}
                />
              </label>
            </Card>
          </section>

          {mataMata ? (
            <section className="mt-8 space-y-3 border-y border-border py-5">
              <h2 className="font-display text-2xl font-semibold">
                Desempate eliminatório
              </h2>
              <p className="text-sm text-muted-foreground">
                Ative prorrogação ou disputa de pênaltis quando a partida
                eliminatória terminar empatada.
              </p>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={prorrogacaoAtiva}
                    disabled={revisando}
                    onChange={(event) => {
                      const ativo = event.target.checked;
                      setProrrogacaoAtiva(ativo);
                      if (!ativo) {
                        setEventos((atual) =>
                          atual.filter(
                            (item) => !item.periodo.includes('PRORROGACAO'),
                          ),
                        );
                      }
                    }}
                  />
                  Houve prorrogação
                </label>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={penaltisAtivos}
                    disabled={revisando}
                    onChange={(event) => {
                      const ativo = event.target.checked;
                      setPenaltisAtivos(ativo);
                      if (!ativo) {
                        setEventos((atual) =>
                          atual.filter(
                            (item) => item.periodo !== 'DISPUTA_PENALTIS',
                          ),
                        );
                      }
                    }}
                  />
                  Houve disputa de pênaltis
                </label>
              </div>
            </section>
          ) : null}

          <section className="mt-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold">
              Registrar ocorrência esportiva
            </h2>
            <Card className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-sm font-semibold">
                  Tipo de evento
                  <select
                    aria-label="Tipo de evento"
                    className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                    value={novoTipo}
                    disabled={revisando}
                    onChange={(event) => {
                      const tipo = event.target.value as TipoEventoSumula;
                      setNovoTipo(tipo);
                      sincronizarSeletores(tipo, novoTimeId);
                    }}
                  >
                    <option value="GOL">{rotulosTipoEvento.GOL}</option>
                    <option value="GOL_CONTRA">
                      {rotulosTipoEvento.GOL_CONTRA}
                    </option>
                    <option value="CARTAO_AMARELO">
                      {rotulosTipoEvento.CARTAO_AMARELO}
                    </option>
                    <option value="CARTAO_VERMELHO">
                      {rotulosTipoEvento.CARTAO_VERMELHO}
                    </option>
                    <option value="SUBSTITUICAO">
                      {rotulosTipoEvento.SUBSTITUICAO}
                    </option>
                    <option value="DEFESA_PENALTI">
                      {rotulosTipoEvento.DEFESA_PENALTI}
                    </option>
                    {penaltisAtivos ? (
                      <option value="PENALTI_DISPUTA_CONVERTIDO">
                        {rotulosTipoEvento.PENALTI_DISPUTA_CONVERTIDO}
                      </option>
                    ) : null}
                  </select>
                </label>

                <label className="text-sm font-semibold">
                  Período
                  <select
                    aria-label="Período do evento"
                    className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                    value={periodoEfetivo}
                    disabled={revisando}
                    onChange={(event) =>
                      setNovoPeriodo(event.target.value as PeriodoEventoSumula)
                    }
                  >
                    {periodosDisponiveis.map((periodo) => (
                      <option key={periodo} value={periodo}>
                        {rotulosPeriodo[periodo]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm font-semibold">
                  Time do evento
                  <select
                    aria-label="Time do evento"
                    className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                    value={novoTimeId}
                    disabled={revisando}
                    onChange={(event) => {
                      const timeId = event.target.value;
                      setNovoTimeId(timeId);
                      sincronizarSeletores(novoTipo, timeId);
                    }}
                  >
                    <option value={detalhe.mandante.timeCampeonatoId}>
                      {detalhe.mandante.nome}
                    </option>
                    <option value={detalhe.visitante.timeCampeonatoId}>
                      {detalhe.visitante.nome}
                    </option>
                  </select>
                </label>

                <label className="text-sm font-semibold">
                  {eventoDeSubstituicao
                    ? 'Atleta que sai (Titular)'
                    : novoTipo === 'DEFESA_PENALTI'
                      ? 'Goleiro'
                      : 'Atleta principal'}
                  <select
                    aria-label="Atleta principal"
                    className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                    value={novoAtletaPrincipalId}
                    disabled={revisando}
                    onChange={(event) =>
                      setNovoAtletaPrincipalId(event.target.value)
                    }
                  >
                    {atletasElegiveisPrincipal.map((atleta) => (
                      <option
                        key={atleta.atletaCampeonatoId}
                        value={atleta.atletaCampeonatoId}
                      >
                        {formatarOpcaoAtleta(atleta)}
                      </option>
                    ))}
                  </select>
                </label>

                {eventoDeSubstituicao ? (
                  <label className="text-sm font-semibold">
                    Atleta que entra (Reserva)
                    <select
                      aria-label="Atleta que entra"
                      className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                      value={novoAtletaEntradaId}
                      disabled={revisando}
                      onChange={(event) =>
                        setNovoAtletaEntradaId(event.target.value)
                      }
                    >
                      {atletasElegiveisEntrada.map((atleta) => (
                        <option
                          key={atleta.atletaCampeonatoId}
                          value={atleta.atletaCampeonatoId}
                        >
                          {formatarOpcaoAtleta(atleta)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                {eventoDeGol ? (
                  <label className="text-sm font-semibold">
                    Goleiro vazado
                    <select
                      aria-label="Goleiro vazado"
                      className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 font-normal"
                      value={novoGoleiroVazadoId}
                      disabled={revisando}
                      onChange={(event) =>
                        setNovoGoleiroVazadoId(event.target.value)
                      }
                    >
                      {goleirosVazadosElegiveis.map((goleiro) => (
                        <option
                          key={goleiro.atletaCampeonatoId}
                          value={goleiro.atletaCampeonatoId}
                        >
                          {formatarOpcaoAtleta(goleiro)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                {eventoDeDisputaPenaltis ? (
                  <label className="text-sm font-semibold">
                    Ordem da cobrança
                    <Input
                      aria-label="Ordem da cobrança"
                      type="number"
                      min={1}
                      className="mt-2"
                      value={novaOrdemPenalti}
                      disabled={revisando}
                      onChange={(event) =>
                        setNovaOrdemPenalti(event.target.value)
                      }
                    />
                  </label>
                ) : (
                  <>
                    <label className="text-sm font-semibold">
                      Minuto
                      <Input
                        aria-label="Minuto"
                        type="number"
                        min={0}
                        className="mt-2"
                        value={novoMinuto}
                        disabled={revisando}
                        onChange={(event) => setNovoMinuto(event.target.value)}
                      />
                    </label>
                    <label className="text-sm font-semibold">
                      Acréscimo (opcional)
                      <Input
                        aria-label="Acréscimo"
                        type="number"
                        min={0}
                        className="mt-2"
                        value={novoAcrescimo}
                        disabled={revisando}
                        onChange={(event) =>
                          setNovoAcrescimo(event.target.value)
                        }
                        placeholder="Ex.: 2"
                      />
                    </label>
                  </>
                )}
              </div>

              {erroEvento ? (
                <p role="alert" className="text-sm text-destructive">
                  {erroEvento}
                </p>
              ) : null}

              <Button
                type="button"
                variant="campoOutline"
                disabled={revisando}
                onClick={adicionarEvento}
              >
                <Plus className="mr-2 h-4 w-4" />
                Adicionar evento
              </Button>
            </Card>
          </section>

          <section className="mt-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold">Gols</h2>
            {golsRegistrados.length ? (
              <div className="divide-y divide-border border-y border-border">
                {golsRegistrados.map((evento) => (
                  <div
                    key={evento.idLocal}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <strong>
                        {evento.minutoRegulamentar}&apos;
                        {evento.acrescimo ? `+${evento.acrescimo}` : ''} (
                        {rotulosPeriodoCurto[evento.periodo]}) ·{' '}
                        {rotulosTipoEvento[evento.tipo]}
                      </strong>{' '}
                      —{' '}
                      {atletasPorId.get(evento.atletaPrincipalId)
                        ?.nomeExibicao ?? 'Atleta'}
                    </div>
                    {!revisando ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removerEvento(evento.idLocal)}
                      >
                        <Trash2 className="mr-1 h-4 w-4" />
                        Remover
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nenhum gol registrado.
              </p>
            )}
          </section>

          <section className="mt-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold">Cartões</h2>
            {cartoesRegistrados.length ? (
              <div className="divide-y divide-border border-y border-border">
                {cartoesRegistrados.map((evento) => (
                  <div
                    key={evento.idLocal}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <strong>
                        {evento.minutoRegulamentar}&apos;
                        {evento.acrescimo ? `+${evento.acrescimo}` : ''} (
                        {rotulosPeriodoCurto[evento.periodo]}) ·{' '}
                        {rotulosTipoEvento[evento.tipo]}
                      </strong>{' '}
                      —{' '}
                      {atletasPorId.get(evento.atletaPrincipalId)
                        ?.nomeExibicao ?? 'Atleta'}
                    </div>
                    {!revisando ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removerEvento(evento.idLocal)}
                      >
                        <Trash2 className="mr-1 h-4 w-4" />
                        Remover
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nenhum cartão registrado.
              </p>
            )}
          </section>

          <section className="mt-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold">
              Substituições
            </h2>
            {substituicoesRegistradas.length ? (
              <div className="divide-y divide-border border-y border-border">
                {substituicoesRegistradas.map((evento) => (
                  <div
                    key={evento.idLocal}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <strong>
                        {evento.minutoRegulamentar}&apos;
                        {evento.acrescimo ? `+${evento.acrescimo}` : ''} (
                        {rotulosPeriodoCurto[evento.periodo]})
                      </strong>{' '}
                      · Sai{' '}
                      {atletasPorId.get(evento.atletaPrincipalId)
                        ?.nomeExibicao ?? 'Atleta'}{' '}
                      / Entra{' '}
                      {(evento.atletaEntradaId &&
                        atletasPorId.get(evento.atletaEntradaId)
                          ?.nomeExibicao) ||
                        'Atleta'}
                    </div>
                    {!revisando ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removerEvento(evento.idLocal)}
                      >
                        <Trash2 className="mr-1 h-4 w-4" />
                        Remover
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nenhuma substituição registrada.
              </p>
            )}
          </section>

          {penaltisRegistrados.length ? (
            <section className="mt-8 space-y-4">
              <h2 className="font-display text-2xl font-semibold">
                Pênaltis e defesas de pênalti
              </h2>
              <div className="divide-y divide-border border-y border-border">
                {penaltisRegistrados.map((evento) => (
                  <div
                    key={evento.idLocal}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <strong>
                        {evento.ordemCobrancaPenalti !== null
                          ? `Cobrança #${evento.ordemCobrancaPenalti}`
                          : `${evento.minutoRegulamentar}'`}{' '}
                        · {rotulosTipoEvento[evento.tipo]}
                      </strong>{' '}
                      —{' '}
                      {atletasPorId.get(evento.atletaPrincipalId)
                        ?.nomeExibicao ?? 'Atleta'}
                    </div>
                    {!revisando ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removerEvento(evento.idLocal)}
                      >
                        <Trash2 className="mr-1 h-4 w-4" />
                        Remover
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {todosGoleiros.length ? (
            <section className="mt-8 space-y-4">
              <h2 className="font-display text-2xl font-semibold">
                Defesas normais dos goleiros
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {todosGoleiros.map((goleiro) => (
                  <label
                    key={goleiro.atletaCampeonatoId}
                    className="block border border-border bg-card p-4 text-sm font-semibold"
                  >
                    {goleiro.nomeExibicao} ({goleiro.nomeTime})
                    <Input
                      aria-label={`Defesas de ${goleiro.nomeExibicao}`}
                      type="number"
                      min={0}
                      className="mt-2"
                      value={defesasPorGoleiro[goleiro.atletaCampeonatoId] ?? 0}
                      disabled={revisando}
                      onChange={(event) => {
                        const valor = Math.max(
                          0,
                          Number.parseInt(event.target.value || '0', 10) || 0,
                        );
                        setDefesasPorGoleiro((atual) => ({
                          ...atual,
                          [goleiro.atletaCampeonatoId]: valor,
                        }));
                      }}
                    />
                  </label>
                ))}
              </div>
            </section>
          ) : null}

          {mataMataSemVencedor ? (
            <Card className="mt-6 border-warning p-5">
              <p className="text-sm font-semibold">
                Mata-mata exige um vencedor. Registre gols, prorrogação ou
                disputa de pênaltis para definir o classificado.
              </p>
            </Card>
          ) : null}

          <section className="mt-8 space-y-4">
            <h2 className="font-display text-2xl font-semibold">Relatório</h2>
            <Textarea
              aria-label="Relatório da partida"
              value={relatorio}
              onChange={(event) => setRelatorio(event.target.value)}
              disabled={revisando}
              placeholder="Observações oficiais da partida"
            />
          </section>

          {revisando ? (
            <Card className="mt-6 border-warning p-5">
              <h2 className="font-display text-xl font-semibold">
                Publicação definitiva
              </h2>
              <p className="mt-2 text-sm">
                A partida será encerrada em{' '}
                {placarCalculado.regulamentar.mandante} ×{' '}
                {placarCalculado.regulamentar.visitante}
                {prorrogacaoAtiva
                  ? ` (prorrogação ${placarCalculado.prorrogacao.mandante} × ${placarCalculado.prorrogacao.visitante})`
                  : ''}
                {penaltisAtivos
                  ? ` (pênaltis ${placarCalculado.penaltis.mandante} × ${placarCalculado.penaltis.visitante})`
                  : ''}
                , com {eventos.length} evento(s) registrado(s). Essa operação
                não admite correção posterior.
              </p>
            </Card>
          ) : null}

          <label className="mt-6 flex items-start gap-3 text-sm font-medium">
            <input
              type="checkbox"
              checked={confirmado}
              onChange={(event) => setConfirmado(event.target.checked)}
              disabled={revisando}
            />
            Confirmo que revisei os dados e compreendo que a publicação é
            definitiva.
          </label>

          {erro ? (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {erro}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              type="button"
              variant="campo"
              onClick={() => void continuar()}
              disabled={!podePublicar || mataMataSemVencedor || enviando}
            >
              {enviando
                ? 'Publicando...'
                : revisando
                  ? 'Publicar Súmula definitivamente'
                  : 'Revisar Súmula'}
            </Button>
            {revisando ? (
              <Button
                type="button"
                variant="campoOutline"
                onClick={() => setRevisando(false)}
                disabled={enviando}
              >
                Voltar e editar
              </Button>
            ) : null}
          </div>
        </>
      ) : null}
    </>
  );
}
