'use client';

import { CalendarDays, Clock, Download, MapPin, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useContext, useEffect, useState } from 'react';

import { DestaquePagina } from '@/components/layout/destaque-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import {
  LinhaCampoDecorativa,
  PlacarAnimado,
} from '@/components/ui/animacoes-futebol';
import { Button } from '@/components/ui/button';
import { usePartidasApi } from '@/contexts/partidas-api';
import { ErroApi } from '@/services/api/problem-details';
import { ContextoSessao } from '@/stores/sessao';
import type {
  DetalhePublicoPartida,
  EscalacaoPartida,
  PosicaoEscalacaoCanonica,
  StatusPdfSumula,
} from '@/types/api/partidas';
import { normalizarUrlMidia } from '@/utils/url-midia';

const estadoLabel: Record<DetalhePublicoPartida['estado'], string> = {
  PENDENTE_AGENDAMENTO: 'Aguardando agendamento',
  AGENDADA: 'Agendada',
  ADIADA: 'Adiada',
  CANCELADA: 'Cancelada',
  ENCERRADA_SUMULA: 'Encerrada com súmula',
  ENCERRADA_WO: 'Encerrada por WO',
};

const motivoLabel: Record<
  NonNullable<DetalhePublicoPartida['motivoPublico']>,
  string
> = {
  CLIMA: 'Condições climáticas',
  CONDICAO_CAMPO: 'Condição do campo',
  INDISPONIBILIDADE_LOGISTICA: 'Indisponibilidade logística',
  DECISAO_ADMINISTRATIVA: 'Decisão administrativa',
  DESISTENCIA: 'Desistência',
  FORCA_MAIOR: 'Força maior',
};

const posicaoLabel: Record<PosicaoEscalacaoCanonica, string> = {
  GOLEIRO: 'Goleiro',
  DEFENSOR: 'Defensor',
  MEIO_CAMPISTA: 'Meio-campista',
  ATACANTE: 'Atacante',
};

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

function BlocoEscalacaoPublica({
  nomeTime,
  escalacao,
}: {
  nomeTime: string;
  escalacao: EscalacaoPartida;
}) {
  const titulares = escalacao.atletas.filter((a) => a.situacao === 'TITULAR');
  const reservas = escalacao.atletas.filter((a) => a.situacao === 'RESERVA');
  return (
    <div className="border-t border-border pt-4">
      <h3 className="font-display text-2xl font-bold uppercase">{nomeTime}</h3>
      {titulares.length > 0 ? (
        <div className="mt-3">
          <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Titulares
          </p>
          <ul className="mt-2 divide-y divide-border/70 text-sm">
            {titulares.map((atleta) => (
              <li
                key={atleta.atletaCampeonatoId}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span>
                  {atleta.numeroCamisa !== null ? (
                    <span className="mr-2 font-semibold text-muted-foreground">
                      #{atleta.numeroCamisa}
                    </span>
                  ) : null}
                  <strong>{atleta.nomeExibicao}</strong>
                </span>
                <span className="text-xs text-muted-foreground">
                  {posicaoLabel[atleta.posicaoUsada]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {reservas.length > 0 ? (
        <div className="mt-4">
          <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Reservas
          </p>
          <ul className="mt-2 divide-y divide-border/70 text-sm">
            {reservas.map((atleta) => (
              <li
                key={atleta.atletaCampeonatoId}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span>
                  {atleta.numeroCamisa !== null ? (
                    <span className="mr-2 font-semibold text-muted-foreground">
                      #{atleta.numeroCamisa}
                    </span>
                  ) : null}
                  <strong>{atleta.nomeExibicao}</strong>
                </span>
                <span className="text-xs text-muted-foreground">
                  {posicaoLabel[atleta.posicaoUsada]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function TelaDetalhesPartida() {
  const { id } = useParams<{ id: string }>();
  const api = usePartidasApi();
  const sessao = useContext(ContextoSessao);
  const [partida, setPartida] = useState<DetalhePublicoPartida | null>(null);
  const [escalacaoMandante, setEscalacaoMandante] =
    useState<EscalacaoPartida | null>(null);
  const [escalacaoVisitante, setEscalacaoVisitante] =
    useState<EscalacaoPartida | null>(null);
  const [statusPdf, setStatusPdf] = useState<StatusPdfSumula | null>(null);
  const [pdfAutorizado, setPdfAutorizado] = useState(false);
  const [carregandoPdf, setCarregandoPdf] = useState(false);
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const [erroPdf, setErroPdf] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  const consultarStatusPdf = useCallback(async () => {
    if (!sessao?.session || !api.consultarStatusPdfSumula) return;
    setCarregandoPdf(true);
    setErroPdf('');
    try {
      const status = await sessao.executarAutenticado((token) =>
        api.consultarStatusPdfSumula!(id, token),
      );
      setStatusPdf(status);
      setPdfAutorizado(true);
    } catch (erro: unknown) {
      if (erro instanceof ErroApi && erro.problem.status === 403) {
        setPdfAutorizado(false);
        setStatusPdf(null);
      } else {
        setErroPdf('Não foi possível consultar o status do documento oficial.');
      }
    } finally {
      setCarregandoPdf(false);
    }
  }, [api, id, sessao]);

  useEffect(() => {
    const controller = new AbortController();
    const carregar = async () => {
      await Promise.resolve();
      if (controller.signal.aborted)
        throw new DOMException('Aborted', 'AbortError');
      setCarregando(true);
      setFalhou(false);
      setPartida(null);
      setEscalacaoMandante(null);
      setEscalacaoVisitante(null);
      setStatusPdf(null);
      setPdfAutorizado(false);
      setErroPdf('');
      const detalhe = await api.consultarPartida(id, {
        signal: controller.signal,
      });
      let mandante: EscalacaoPartida | null = null;
      let visitante: EscalacaoPartida | null = null;
      if (
        detalhe.estado === 'ENCERRADA_SUMULA' &&
        typeof api.consultarEscalacao === 'function'
      ) {
        const [escM, escV] = await Promise.all([
          detalhe.mandante.timeCampeonatoId
            ? api
                .consultarEscalacao(
                  detalhe.partidaId,
                  detalhe.mandante.timeCampeonatoId,
                )
                .catch(() => null)
            : Promise.resolve(null),
          detalhe.visitante.timeCampeonatoId
            ? api
                .consultarEscalacao(
                  detalhe.partidaId,
                  detalhe.visitante.timeCampeonatoId,
                )
                .catch(() => null)
            : Promise.resolve(null),
        ]);
        mandante = escM;
        visitante = escV;
      }
      return { detalhe, mandante, visitante };
    };
    void carregar().then(
      ({ detalhe, mandante, visitante }) => {
        if (controller.signal.aborted) return;
        setPartida(detalhe);
        setEscalacaoMandante(mandante);
        setEscalacaoVisitante(visitante);
        setCarregando(false);
      },
      (erro: unknown) => {
        if (controller.signal.aborted) return;
        if (erro instanceof DOMException && erro.name === 'AbortError') return;
        setFalhou(true);
        setCarregando(false);
      },
    );
    return () => controller.abort();
  }, [api, id, tentativa]);

  useEffect(() => {
    if (
      !partida ||
      partida.estado !== 'ENCERRADA_SUMULA' ||
      !sessao?.session ||
      typeof api.baixarPdfSumula !== 'function'
    ) {
      return;
    }
    let ativo = true;
    void Promise.resolve().then(() => {
      if (!ativo) return;
      if (typeof api.consultarStatusPdfSumula === 'function') {
        void consultarStatusPdf();
      } else {
        setPdfAutorizado(true);
      }
    });
    return () => {
      ativo = false;
    };
  }, [api, consultarStatusPdf, partida, sessao?.session]);

  async function baixarSumulaOficial() {
    if (!sessao?.session || !api.baixarPdfSumula) return;
    setBaixandoPdf(true);
    setErroPdf('');
    try {
      const arquivo = await sessao.executarAutenticado((token) =>
        api.baixarPdfSumula!(id, token),
      );
      dispararDownloadBlob(
        arquivo.blob,
        arquivo.filename ?? `sumula-${id}.pdf`,
      );
    } catch (erro: unknown) {
      if (erro instanceof ErroApi && erro.problem.codigo === 'NAO_AUTORIZADO') {
        setErroPdf(
          'Somente organizadores da competição e capitães dos times participantes podem baixar a súmula oficial.',
        );
      } else if (
        erro instanceof ErroApi &&
        erro.problem.codigo === 'PDF_AINDA_NAO_GERADO'
      ) {
        setErroPdf(
          'O PDF oficial ainda está sendo gerado. Tente novamente em instantes.',
        );
      } else {
        setErroPdf('Não foi possível baixar a súmula oficial em PDF.');
      }
    } finally {
      setBaixandoPdf(false);
    }
  }

  if (carregando) {
    return <p role="status">Carregando partida...</p>;
  }
  if (falhou || !partida) {
    return (
      <div className="mx-auto w-full max-w-[1100px] space-y-4 px-4 py-10 sm:px-6 lg:px-8">
        <EstadoRecurso
          kind="error"
          title="Partida não encontrada"
          description="O link pode estar incorreto, a partida pode não estar publicada ou a API está indisponível."
        />
        <Button
          variant="campoOutline"
          onClick={() => setTentativa((valor) => valor + 1)}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  const placar = partida.resultado?.placarRegulamentar;
  const penaltis = partida.resultado?.placarPenaltis;
  const partidaEncerrada =
    partida.estado === 'ENCERRADA_SUMULA' || partida.estado === 'ENCERRADA_WO';
  const inicio = partida.agendamento.inicioEm
    ? new Date(partida.agendamento.inicioEm)
    : null;
  const escudoMandante = normalizarUrlMidia(partida.mandante.escudoUrl);
  const escudoVisitante = normalizarUrlMidia(partida.visitante.escudoUrl);
  const possuiEscalacoes = Boolean(escalacaoMandante || escalacaoVisitante);
  const mostrarAcaoPdf =
    partida.estado === 'ENCERRADA_SUMULA' &&
    Boolean(sessao?.session) &&
    typeof api.baixarPdfSumula === 'function' &&
    pdfAutorizado;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      <DestaquePagina
        eyebrow={`${partida.campeonato.nome} · ${partida.fase.nome}${partida.grupo ? ` · ${partida.grupo.nome}` : ''} · Rodada ${partida.rodada}`}
        title="Detalhes da partida"
        description={`${inicio ? inicio.toLocaleDateString('pt-BR') : 'Data a definir'} · ${partida.agendamento.campo?.nome ?? 'Campo a definir'}`}
      />

      <section
        aria-label="Placar da partida"
        className="overflow-hidden border-y-2 border-green-dark bg-card font-display"
      >
        <div className="campo-lines bg-green-dark px-4 py-10 text-white sm:px-8 sm:py-14">
          <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
            <Link
              href={`/times/${partida.mandante.timeId}`}
              className="flex flex-col items-center gap-2 text-xl leading-none font-bold uppercase sm:text-4xl lg:text-5xl"
            >
              {escudoMandante ? (
                <img
                  src={escudoMandante}
                  alt={`Escudo de ${partida.mandante.nome}`}
                  className="h-12 w-12 rounded-md border border-white/25 bg-card object-cover sm:h-16 sm:w-16"
                />
              ) : null}
              <span>{partida.mandante.nome}</span>
            </Link>
            {placar && partidaEncerrada ? (
              <PlacarAnimado
                golsMandante={placar.mandante}
                golsVisitante={placar.visitante}
                tamanho="lg"
                destaque
              />
            ) : (
              <div className="border-x-2 border-accent px-4 py-2 text-3xl leading-none font-extrabold text-accent sm:px-7 sm:text-6xl">
                {placar ? `${placar.mandante} × ${placar.visitante}` : '×'}
              </div>
            )}
            <Link
              href={`/times/${partida.visitante.timeId}`}
              className="flex flex-col items-center gap-2 text-xl leading-none font-bold uppercase sm:text-4xl lg:text-5xl"
            >
              {escudoVisitante ? (
                <img
                  src={escudoVisitante}
                  alt={`Escudo de ${partida.visitante.nome}`}
                  className="h-12 w-12 rounded-md border border-white/25 bg-card object-cover sm:h-16 sm:w-16"
                />
              ) : null}
              <span>{partida.visitante.nome}</span>
            </Link>
          </div>
        </div>

        <div className="grid font-sans sm:grid-cols-2 lg:grid-cols-4">
          {[
            [
              CalendarDays,
              'Data',
              inicio?.toLocaleDateString('pt-BR') ?? 'A definir',
            ],
            [
              Clock,
              'Horário',
              inicio?.toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              }) ?? 'A definir',
            ],
            [MapPin, 'Local', partida.agendamento.campo?.nome ?? 'A definir'],
          ].map(([Icon, label, value]) => {
            const ItemIcon = Icon as typeof CalendarDays;
            return (
              <div
                key={String(label)}
                className="flex gap-3 border-b p-5 sm:border-r"
              >
                <ItemIcon
                  className="h-4 w-4 text-green-dark"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {String(label)}
                  </p>
                  <p className="mt-1 text-sm font-semibold">{String(value)}</p>
                </div>
              </div>
            );
          })}
          <div className="p-5">
            <p className="text-xs text-muted-foreground">Estado</p>
            <p className="mt-1 text-sm font-semibold">
              {estadoLabel[partida.estado]}
            </p>
            {partida.motivoPublico ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {motivoLabel[partida.motivoPublico]}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section
        aria-label="Resumo da partida"
        className="mt-8 border-t-2 border-green-dark bg-card/70 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-green-dark uppercase">
              Resultado oficial
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold uppercase">
              Resumo da partida
            </h2>
          </div>

          {mostrarAcaoPdf ? (
            <div className="flex flex-wrap items-center gap-2">
              {statusPdf && !statusPdf.podeBaixar ? (
                <Button
                  type="button"
                  variant="campoOutline"
                  size="sm"
                  disabled={carregandoPdf}
                  onClick={() => void consultarStatusPdf()}
                >
                  <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
                  {carregandoPdf
                    ? 'Verificando PDF...'
                    : 'Atualizar status do PDF'}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="campo"
                  disabled={baixandoPdf}
                  onClick={() => void baixarSumulaOficial()}
                >
                  <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                  {baixandoPdf
                    ? 'Baixando súmula...'
                    : 'Baixar súmula oficial (PDF)'}
                </Button>
              )}
            </div>
          ) : null}
        </div>

        {mostrarAcaoPdf && statusPdf && !statusPdf.podeBaixar ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {statusPdf.status === 'PENDENTE'
              ? 'O documento oficial da súmula está sendo gerado.'
              : 'O PDF oficial ainda não está disponível para download.'}
          </p>
        ) : null}
        {erroPdf ? (
          <p role="alert" className="mt-3 text-sm font-medium text-destructive">
            {erroPdf}
          </p>
        ) : null}

        <p className="mt-2 text-sm font-semibold">
          {partida.resultado ? 'Resultado publicado' : 'Aguardando publicação'}
        </p>
        {placar ? (
          <p className="mt-2 font-display text-2xl font-bold">
            {penaltis ? 'Placar no jogo' : 'Placar final'}: {placar.mandante} ×{' '}
            {placar.visitante}
          </p>
        ) : null}
        {penaltis ? (
          <p className="mt-2 font-display text-xl font-bold">
            Pênaltis: {penaltis.mandante} × {penaltis.visitante}
          </p>
        ) : null}
        {!partida.resultado ? (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            O resumo da partida será disponibilizado após a publicação do
            resultado.
          </p>
        ) : null}
        {partida.sumulaPublica || possuiEscalacoes ? (
          <LinhaCampoDecorativa tom="cal" className="mt-6" />
        ) : null}
        {partida.sumulaPublica ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <section aria-label="Gols" className="border-t border-border pt-4">
              <h3 className="font-display text-2xl font-bold uppercase">
                Gols
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {partida.sumulaPublica.gols.map((gol, indice) => (
                  <li key={`${gol.autor}-${gol.minuto}-${indice}`}>
                    <strong>{gol.autor}</strong> · {gol.time} · {gol.minuto}
                    &apos;
                  </li>
                ))}
              </ul>
            </section>
            {partida.sumulaPublica.cartoes?.length ? (
              <section
                aria-label="Cartões"
                className="border-t border-border pt-4"
              >
                <h3 className="font-display text-2xl font-bold uppercase">
                  Cartões
                </h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {partida.sumulaPublica.cartoes.map((cartao, indice) => (
                    <li key={`${cartao.jogador}-${cartao.minuto}-${indice}`}>
                      <strong>{cartao.jogador}</strong> · {cartao.time} ·{' '}
                      {cartao.minuto}&apos; · {cartao.tipo}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {partida.sumulaPublica.substituicoes?.length ? (
              <section
                aria-label="Substituições"
                className="border-t border-border pt-4"
              >
                <h3 className="font-display text-2xl font-bold uppercase">
                  Substituições
                </h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {partida.sumulaPublica.substituicoes.map(
                    (substituicao, indice) => (
                      <li
                        key={`${substituicao.time}-${substituicao.minuto}-${indice}`}
                      >
                        <strong>{substituicao.time}</strong> ·{' '}
                        {substituicao.sai} → {substituicao.entra} ·{' '}
                        {substituicao.minuto}&apos;
                      </li>
                    ),
                  )}
                </ul>
              </section>
            ) : null}
          </div>
        ) : null}
        {possuiEscalacoes ? (
          <section
            aria-label="Escalações da partida"
            className="mt-8 border-t-2 border-green-dark pt-5"
          >
            <h2 className="font-display text-3xl font-bold uppercase">
              Escalações
            </h2>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              {escalacaoMandante ? (
                <BlocoEscalacaoPublica
                  nomeTime={partida.mandante.nome}
                  escalacao={escalacaoMandante}
                />
              ) : null}
              {escalacaoVisitante ? (
                <BlocoEscalacaoPublica
                  nomeTime={partida.visitante.nome}
                  escalacao={escalacaoVisitante}
                />
              ) : null}
            </div>
          </section>
        ) : null}
      </section>
    </div>
  );
}
