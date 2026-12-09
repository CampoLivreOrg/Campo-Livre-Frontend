'use client';

import { CalendarDays, Download, MapPin, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { useModoAplicacao } from '@/contexts/modo-aplicacao';
import { usePartidasApi } from '@/contexts/partidas-api';
import { useTimesApi } from '@/contexts/times-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type { ElencoContextualCampeonato } from '@/types/api/campeonatos';
import type {
  AtletaEscalacaoInput,
  ItemAgendaPartida,
  PosicaoEscalacaoCanonica,
} from '@/types/api/partidas';

type LinhaRascunhoEscalacao = {
  atletaCampeonatoId: string;
  nomeExibicao: string;
  selecionado: boolean;
  situacao: 'TITULAR' | 'RESERVA';
  posicaoUsada: PosicaoEscalacaoCanonica;
  numeroCamisa: string;
};

const posicoesDisponiveis: Array<{
  valor: PosicaoEscalacaoCanonica;
  rotulo: string;
}> = [
  { valor: 'GOLEIRO', rotulo: 'Goleiro' },
  { valor: 'DEFENSOR', rotulo: 'Defensor' },
  { valor: 'MEIO_CAMPISTA', rotulo: 'Meio-campista' },
  { valor: 'ATACANTE', rotulo: 'Atacante' },
];

function formatarData(dataIso: string | null) {
  if (!dataIso) return 'Data a definir';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(dataIso));
}

function ordenarPartidas(partidas: ItemAgendaPartida[]) {
  return partidas.sort((a, b) => {
    if (!a.inicioEm) return 1;
    if (!b.inicioEm) return -1;
    return a.inicioEm.localeCompare(b.inicioEm);
  });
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

export function TelaMeusEventos() {
  const timesApi = useTimesApi();
  const partidasApi = usePartidasApi();
  const campeonatosApi = useCampeonatosApi();
  const modo = useModoAplicacao();
  const { session, executarAutenticado } = useSessao();
  const modoIntegrado = modo === 'integrado' && !session?.prototipo;

  const [partidas, setPartidas] = useState<ItemAgendaPartida[]>([]);
  const [timesCapitaoIds, setTimesCapitaoIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>(
    'carregando',
  );
  const [feedbackGeral, setFeedbackGeral] = useState('');
  const [erroGeral, setErroGeral] = useState('');
  const [baixandoPdfId, setBaixandoPdfId] = useState<string | null>(null);

  // Modal de escalação
  const [modalPartida, setModalPartida] = useState<{
    partida: ItemAgendaPartida;
    timeId: string;
    timeNome: string;
    timeCampeonatoId: string;
  } | null>(null);
  const [carregandoEscalacao, setCarregandoEscalacao] = useState(false);
  const [salvandoEscalacao, setSalvandoEscalacao] = useState(false);
  const [erroEscalacao, setErroEscalacao] = useState('');
  const [elencoContexto, setElencoContexto] =
    useState<ElencoContextualCampeonato | null>(null);
  const [linhasEscalacao, setLinhasEscalacao] = useState<
    LinhaRascunhoEscalacao[]
  >([]);

  useEffect(() => {
    let ativo = true;

    void executarAutenticado(async (token) => {
      const vinculos = await timesApi.listarMeusTimes(token, 1, 100);
      const ativos = vinculos.itens.filter(
        (vinculo) => vinculo.time.status === 'ATIVO',
      );
      const capitaoIds = new Set(
        ativos
          .filter((vinculo) => vinculo.funcao === 'CAPITAO')
          .map((vinculo) => vinculo.time.id),
      );
      const agendas = await Promise.all(
        ativos.map((vinculo) =>
          partidasApi.listarAgenda({
            timeId: vinculo.time.id,
            pagina: 1,
            tamanho: 100,
          }),
        ),
      );

      const unicas = new Map<string, ItemAgendaPartida>();
      for (const agenda of agendas) {
        for (const partida of agenda.itens) {
          unicas.set(partida.partidaId, partida);
        }
      }
      return {
        capitaoIds,
        partidas: ordenarPartidas(Array.from(unicas.values())),
      };
    }).then(
      (resultado) => {
        if (!ativo) return;
        setTimesCapitaoIds(resultado.capitaoIds);
        setPartidas(resultado.partidas);
        setEstado('pronto');
      },
      () => {
        if (!ativo) return;
        setEstado('erro');
      },
    );

    return () => {
      ativo = false;
    };
  }, [executarAutenticado, partidasApi, timesApi]);

  async function abrirModalEscalacao(
    partida: ItemAgendaPartida,
    timeId: string,
    timeNome: string,
  ) {
    setModalPartida({
      partida,
      timeId,
      timeNome,
      timeCampeonatoId: timeId,
    });
    setCarregandoEscalacao(true);
    setErroEscalacao('');
    setElencoContexto(null);
    setLinhasEscalacao([]);

    try {
      const { elenco, timeCampeonatoId, escalacaoAtual } =
        await executarAutenticado(async (token) => {
          const elencoCarregado =
            await campeonatosApi.consultarElencoContextual(
              partida.campeonato.id,
              timeId,
              token,
            );
          let resolvidoTimeCampId = timeId;
          try {
            const admin = await partidasApi.consultarAdministracao(
              partida.partidaId,
              token,
            );
            if (admin.mandante.timeId === timeId) {
              resolvidoTimeCampId = admin.mandante.timeCampeonatoId;
            } else if (admin.visitante.timeId === timeId) {
              resolvidoTimeCampId = admin.visitante.timeCampeonatoId;
            }
          } catch {
            // capitão sem papel de organizador mantém o identificador disponível
          }
          let escalacaoSalva = null;
          if (partidasApi.consultarEscalacao) {
            try {
              escalacaoSalva = await partidasApi.consultarEscalacao(
                partida.partidaId,
                resolvidoTimeCampId,
                token,
              );
            } catch {
              escalacaoSalva = null;
            }
          }
          return {
            elenco: elencoCarregado,
            timeCampeonatoId: resolvidoTimeCampId,
            escalacaoAtual: escalacaoSalva,
          };
        });

      const mapaSalvo = new Map(
        (escalacaoAtual?.atletas ?? []).map((item) => [
          item.atletaCampeonatoId,
          item,
        ]),
      );
      setModalPartida((atual) =>
        atual ? { ...atual, timeCampeonatoId } : null,
      );
      setElencoContexto(elenco);
      setLinhasEscalacao(
        elenco.atletas
          .filter((atleta) => atleta.status === 'ATIVO')
          .map((atleta, indice) => {
            const salvo = mapaSalvo.get(atleta.atletaCampeonatoId);
            return {
              atletaCampeonatoId: atleta.atletaCampeonatoId,
              nomeExibicao: atleta.nomeExibicao,
              selecionado: salvo ? true : indice < 11,
              situacao: salvo?.situacao ?? 'TITULAR',
              posicaoUsada:
                salvo?.posicaoUsada ?? (indice === 0 ? 'GOLEIRO' : 'ATACANTE'),
              numeroCamisa:
                salvo?.numeroCamisa !== null &&
                salvo?.numeroCamisa !== undefined
                  ? String(salvo.numeroCamisa)
                  : '',
            };
          }),
      );
    } catch {
      setErroEscalacao(
        'Não foi possível carregar o elenco contextual do campeonato para escalação.',
      );
    } finally {
      setCarregandoEscalacao(false);
    }
  }

  async function salvarEscalacao() {
    if (!modalPartida || !partidasApi.salvarEscalacao) return;
    const selecionados = linhasEscalacao.filter((linha) => linha.selecionado);
    if (selecionados.length === 0) {
      setErroEscalacao('Selecione pelo menos um atleta para a escalação.');
      return;
    }

    const atletas: AtletaEscalacaoInput[] = selecionados.map(
      (linha, indice) => {
        const camisaTexto = linha.numeroCamisa.trim();
        const numeroCamisa = camisaTexto
          ? Number.parseInt(camisaTexto, 10)
          : null;
        return {
          atletaCampeonatoId: linha.atletaCampeonatoId,
          situacao: linha.situacao,
          posicaoUsada: linha.posicaoUsada,
          numeroCamisa:
            numeroCamisa !== null &&
            Number.isInteger(numeroCamisa) &&
            numeroCamisa >= 1 &&
            numeroCamisa <= 999
              ? numeroCamisa
              : null,
          ordem: indice + 1,
        };
      },
    );

    setSalvandoEscalacao(true);
    setErroEscalacao('');
    try {
      await executarAutenticado((token) =>
        partidasApi.salvarEscalacao!(
          modalPartida.partida.partidaId,
          modalPartida.timeCampeonatoId,
          token,
          { atletas },
        ),
      );
      setFeedbackGeral(
        `Escalação de ${modalPartida.timeNome} salva com ${atletas.length} atleta(s).`,
      );
      setModalPartida(null);
    } catch (error) {
      if (error instanceof ErroApi && error.problem.detail) {
        setErroEscalacao(error.problem.detail);
      } else {
        setErroEscalacao(
          'Não foi possível salvar a escalação. Verifique se a partida já está aberta para envio.',
        );
      }
    } finally {
      setSalvandoEscalacao(false);
    }
  }

  async function baixarPdfSumula(partidaId: string) {
    if (!partidasApi.baixarPdfSumula) return;
    setBaixandoPdfId(partidaId);
    setErroGeral('');
    setFeedbackGeral('');
    try {
      const arquivo = await executarAutenticado(async (token) => {
        if (partidasApi.consultarStatusPdfSumula) {
          const status = await partidasApi.consultarStatusPdfSumula(
            partidaId,
            token,
          );
          if (!status.podeBaixar) {
            throw new ErroApi({
              type: 'about:blank',
              title: 'PDF ainda não disponível',
              status: 409,
              codigo: 'PDF_AINDA_NAO_GERADO',
              detail:
                'O PDF oficial da súmula ainda está em processamento. Tente novamente em instantes.',
            });
          }
        }
        return partidasApi.baixarPdfSumula!(partidaId, token);
      });
      dispararDownloadBlob(
        arquivo.blob,
        arquivo.filename ?? `sumula-${partidaId}.pdf`,
      );
    } catch (error) {
      if (error instanceof ErroApi && error.problem.detail) {
        setErroGeral(error.problem.detail);
      } else {
        setErroGeral('Não foi possível baixar o PDF oficial da súmula.');
      }
    } finally {
      setBaixandoPdfId(null);
    }
  }

  return (
    <>
      <CabecalhoPagina
        title="Meus eventos"
        subtitle="Agenda esportiva dos seus times"
      />

      {feedbackGeral ? (
        <p
          role="status"
          className="mb-4 border-l-2 border-green-mid bg-green-pale px-4 py-3 text-sm font-medium text-green-dark"
        >
          {feedbackGeral}
        </p>
      ) : null}

      {erroGeral ? (
        <p
          role="alert"
          className="mb-4 border-l-2 border-danger bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {erroGeral}
        </p>
      ) : null}

      {estado === 'carregando' ? (
        <p role="status" className="py-8 text-sm text-muted-foreground">
          Carregando seus eventos...
        </p>
      ) : null}

      {estado === 'erro' ? (
        <EstadoRecurso
          kind="error"
          title="Não foi possível carregar a agenda"
          description="Tente novamente mais tarde. Nenhum dado demonstrativo foi usado como substituto."
        />
      ) : null}

      {estado === 'pronto' && partidas.length === 0 ? (
        <EstadoRecurso
          kind="empty"
          title="Nenhum evento encontrado"
          description="Quando um dos seus times tiver uma partida, ela aparecerá aqui."
        />
      ) : null}

      {estado === 'pronto' && partidas.length > 0 ? (
        <div className="divide-y divide-border border-y border-border bg-card">
          {partidas.map((partida) => {
            const timeCapitao = timesCapitaoIds.has(partida.mandante.timeId)
              ? partida.mandante
              : timesCapitaoIds.has(partida.visitante.timeId)
                ? partida.visitante
                : null;
            const podeEscalar =
              modoIntegrado &&
              Boolean(timeCapitao) &&
              Boolean(partidasApi.salvarEscalacao) &&
              partida.estado === 'AGENDADA';
            const podeBaixarPdf =
              modoIntegrado &&
              Boolean(timeCapitao) &&
              Boolean(partidasApi.baixarPdfSumula) &&
              partida.estado === 'ENCERRADA_SUMULA';

            return (
              <article
                key={partida.partidaId}
                className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center"
              >
                <div>
                  <p className="text-xs font-semibold tracking-wide text-green-mid uppercase">
                    {partida.campeonato.nome} · Rodada {partida.rodada}
                  </p>
                  <h2 className="mt-2 font-display text-xl font-bold uppercase">
                    {partida.mandante.nome} × {partida.visitante.nome}
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                    <span className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4" aria-hidden="true" />
                      {formatarData(partida.inicioEm)}
                    </span>
                    <span className="flex items-center gap-2">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      {partida.campo?.nome ?? 'Campo a definir'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {podeEscalar && timeCapitao ? (
                    <Button
                      type="button"
                      variant="campo"
                      onClick={() =>
                        void abrirModalEscalacao(
                          partida,
                          timeCapitao.timeId,
                          timeCapitao.nome,
                        )
                      }
                    >
                      <Users className="mr-2 h-4 w-4" />
                      Escalação
                    </Button>
                  ) : null}
                  {podeBaixarPdf ? (
                    <Button
                      type="button"
                      variant="campoOutline"
                      disabled={baixandoPdfId === partida.partidaId}
                      onClick={() => void baixarPdfSumula(partida.partidaId)}
                    >
                      <Download className="mr-2 h-4 w-4" />
                      {baixandoPdfId === partida.partidaId
                        ? 'Baixando...'
                        : 'Baixar PDF da súmula'}
                    </Button>
                  ) : null}
                  <Button variant="campoOutline" asChild>
                    <Link href={`/partidas/${partida.partidaId}`}>
                      Ver partida
                    </Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      <Dialog
        open={Boolean(modalPartida)}
        onOpenChange={(open) => !open && setModalPartida(null)}
      >
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Escalação · {modalPartida?.timeNome ?? ''}
            </DialogTitle>
            <DialogDescription>
              Selecione os atletas do elenco contextual para esta partida e
              defina situação e posição em campo.
            </DialogDescription>
          </DialogHeader>

          {carregandoEscalacao ? (
            <p role="status" className="py-4 text-sm text-muted-foreground">
              Carregando elenco contextual...
            </p>
          ) : null}

          {!carregandoEscalacao && elencoContexto ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Limite do campeonato: {elencoContexto.limiteAtletasPorTime}{' '}
                atletas · Ativos inscritos: {elencoContexto.quantidadeAtivos}
              </p>
              <div className="divide-y divide-border border-y border-border">
                {linhasEscalacao.map((linha) => (
                  <div
                    key={linha.atletaCampeonatoId}
                    className="grid gap-2 py-3 sm:grid-cols-[1fr_auto_auto_5rem] sm:items-center"
                  >
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={linha.selecionado}
                        onChange={(event) =>
                          setLinhasEscalacao((atuais) =>
                            atuais.map((item) =>
                              item.atletaCampeonatoId ===
                              linha.atletaCampeonatoId
                                ? { ...item, selecionado: event.target.checked }
                                : item,
                            ),
                          )
                        }
                      />
                      {linha.nomeExibicao}
                    </label>
                    <select
                      aria-label={`Situação de ${linha.nomeExibicao}`}
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                      value={linha.situacao}
                      disabled={!linha.selecionado}
                      onChange={(event) =>
                        setLinhasEscalacao((atuais) =>
                          atuais.map((item) =>
                            item.atletaCampeonatoId === linha.atletaCampeonatoId
                              ? {
                                  ...item,
                                  situacao: event.target.value as
                                    'TITULAR' | 'RESERVA',
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      <option value="TITULAR">Titular</option>
                      <option value="RESERVA">Reserva</option>
                    </select>
                    <select
                      aria-label={`Posição de ${linha.nomeExibicao}`}
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                      value={linha.posicaoUsada}
                      disabled={!linha.selecionado}
                      onChange={(event) =>
                        setLinhasEscalacao((atuais) =>
                          atuais.map((item) =>
                            item.atletaCampeonatoId === linha.atletaCampeonatoId
                              ? {
                                  ...item,
                                  posicaoUsada: event.target
                                    .value as PosicaoEscalacaoCanonica,
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      {posicoesDisponiveis.map((pos) => (
                        <option key={pos.valor} value={pos.valor}>
                          {pos.rotulo}
                        </option>
                      ))}
                    </select>
                    <Input
                      aria-label={`Camisa de ${linha.nomeExibicao}`}
                      type="number"
                      min={1}
                      max={999}
                      placeholder="Nº"
                      className="h-9 text-xs"
                      value={linha.numeroCamisa}
                      disabled={!linha.selecionado}
                      onChange={(event) =>
                        setLinhasEscalacao((atuais) =>
                          atuais.map((item) =>
                            item.atletaCampeonatoId === linha.atletaCampeonatoId
                              ? { ...item, numeroCamisa: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {erroEscalacao ? (
            <p role="alert" className="text-sm text-danger">
              {erroEscalacao}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="campoOutline"
              disabled={salvandoEscalacao}
              onClick={() => setModalPartida(null)}
            >
              Fechar
            </Button>
            <Button
              type="button"
              variant="campo"
              disabled={
                carregandoEscalacao ||
                salvandoEscalacao ||
                linhasEscalacao.length === 0
              }
              onClick={() => void salvarEscalacao()}
            >
              {salvandoEscalacao ? 'Salvando...' : 'Salvar escalação'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
