'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { CampoFormulario } from '@/components/layout/campo-formulario';
import { CartaoFormulario } from '@/components/layout/cartao-formulario';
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
import { useTimesApi } from '@/contexts/times-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type {
  ElencoContextualCampeonato,
  EstadoCampeonato,
} from '@/types/api/campeonatos';
import type { MembroElenco } from '@/types/api/times';

type CampeonatoInscrito = {
  campeonatoId: string;
  nome: string;
  status: EstadoCampeonato | null;
  elenco: ElencoContextualCampeonato | null;
};

const rotuloEstadoCampeonato: Record<EstadoCampeonato, string> = {
  EM_INSCRICOES: 'Em inscrições',
  AGUARDANDO_SORTEIO: 'Aguardando sorteio',
  EM_ANDAMENTO: 'Em andamento',
  ENCERRADO: 'Encerrado',
  CANCELADO: 'Cancelado',
};

function traduzirPendencia(pendencia: string): string {
  const mapa: Record<string, string> = {
    ELENCO_ABAIXO_DO_MINIMO: 'Elenco abaixo do mínimo exigido pelo campeonato.',
    ELENCO_ACIMA_DO_LIMITE: 'Elenco acima do limite máximo permitido.',
    ELENCO_INCOMPLETO: 'Elenco ainda incompleto para este campeonato.',
  };
  return mapa[pendencia] ?? pendencia;
}

function mensagemErroCampeonato(error: unknown, padrao: string): string {
  if (!(error instanceof ErroApi)) return padrao;
  const { codigo, status, detail } = error.problem;
  if (codigo === 'NAO_AUTORIZADO' || status === 403) {
    return 'Apenas o capitão ativo deste time pode realizar esta operação.';
  }
  if (codigo === 'ESTADO_INCOMPATIVEL' || status === 409) {
    return 'Esta ação não é permitida no estado atual do campeonato.';
  }
  if (codigo === 'DADOS_INVALIDOS' || status === 400) {
    return 'Os dados informados não atendem às regras do campeonato.';
  }
  if (detail && !/^[A-Z0-9_]+$/.test(detail.trim())) return detail;
  return padrao;
}

export function CampeonatosDoTime({ timeId }: { timeId: string }) {
  const campeonatosApi = useCampeonatosApi();
  const timesApi = useTimesApi();
  const { executarAutenticado } = useSessao();

  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState('');
  const [campeonatos, setCampeonatos] = useState<CampeonatoInscrito[]>([]);
  const [elencoTime, setElencoTime] = useState<MembroElenco[]>([]);
  const [sucesso, setSucesso] = useState('');
  const [erroAcao, setErroAcao] = useState('');

  // Modal de elenco contextual
  const [modalElenco, setModalElenco] = useState<CampeonatoInscrito | null>(
    null,
  );
  const [selecionados, setSelecionados] = useState<Set<string>>(
    () => new Set(),
  );
  const [salvandoElenco, setSalvandoElenco] = useState(false);
  const [erroModalElenco, setErroModalElenco] = useState('');

  // Modal de retirada do campeonato
  const [modalRetirada, setModalRetirada] = useState<CampeonatoInscrito | null>(
    null,
  );
  const [motivoRetirada, setMotivoRetirada] = useState('');
  const [confirmacaoRetirada, setConfirmacaoRetirada] = useState(false);
  const [retirando, setRetirando] = useState(false);
  const [erroModalRetirada, setErroModalRetirada] = useState('');

  useEffect(() => {
    let ativo = true;
    void executarAutenticado(async (token) => {
      const [paginaElenco, paginaConvites] = await Promise.all([
        timesApi.listarElenco(timeId, 1, 100),
        campeonatosApi.listarConvitesRecebidosTime(timeId, token, 1, 100),
      ]);

      const aceitosPorCamp = new Map<
        string,
        { campeonatoId: string; campeonatoNome: string }
      >();
      for (const convite of paginaConvites.itens) {
        if (convite.status === 'ACEITO') {
          aceitosPorCamp.set(convite.campeonatoId, {
            campeonatoId: convite.campeonatoId,
            campeonatoNome: convite.campeonatoNome,
          });
        }
      }

      const detalhes = await Promise.all(
        Array.from(aceitosPorCamp.values()).map(async (item) => {
          const [resCamp, resElenco] = await Promise.allSettled([
            campeonatosApi.consultarCampeonato(item.campeonatoId, token),
            campeonatosApi.consultarElencoContextual(
              item.campeonatoId,
              timeId,
              token,
            ),
          ]);
          const camp = resCamp.status === 'fulfilled' ? resCamp.value : null;
          const elenco =
            resElenco.status === 'fulfilled' ? resElenco.value : null;
          return {
            campeonatoId: item.campeonatoId,
            nome: camp?.nome ?? item.campeonatoNome,
            status: camp?.status ?? null,
            elenco,
          } satisfies CampeonatoInscrito;
        }),
      );

      return { lista: detalhes, membros: paginaElenco.itens };
    }).then(
      ({ lista, membros }) => {
        if (!ativo) return;
        setCampeonatos(lista);
        setElencoTime(membros);
        setErroCarga('');
        setCarregando(false);
      },
      () => {
        if (!ativo) return;
        setErroCarga(
          'Não foi possível carregar os campeonatos vinculados a este time.',
        );
        setCarregando(false);
      },
    );
    return () => {
      ativo = false;
    };
  }, [campeonatosApi, executarAutenticado, timeId, timesApi]);

  function abrirModalElenco(item: CampeonatoInscrito) {
    const iniciais = new Set(
      (item.elenco?.atletas ?? [])
        .filter((atleta) => atleta.status === 'ATIVO')
        .map((atleta) => atleta.membroTimeId),
    );
    setSelecionados(iniciais);
    setErroModalElenco('');
    setErroAcao('');
    setSucesso('');
    setModalElenco(item);
  }

  function alternarMembro(membroId: string, marcado: boolean) {
    setErroModalElenco('');
    setSelecionados((atual) => {
      const proximo = new Set(atual);
      if (marcado) proximo.add(membroId);
      else proximo.delete(membroId);
      return proximo;
    });
  }

  async function salvarElencoContextual() {
    if (!modalElenco) return;
    const maximo = modalElenco.elenco?.limiteAtletasPorTime ?? null;
    if (maximo !== null && selecionados.size > maximo) {
      setErroModalElenco(
        `Selecione no máximo ${maximo} atletas para este campeonato.`,
      );
      return;
    }

    setSalvandoElenco(true);
    setErroModalElenco('');
    setErroAcao('');
    try {
      const membroIds = Array.from(selecionados);
      const atualizado = await executarAutenticado(async (token) => {
        const resposta = await campeonatosApi.comporElencoCampeonato(
          modalElenco.campeonatoId,
          timeId,
          token,
          membroIds,
        );
        let elencoAtualizado: ElencoContextualCampeonato | null = null;
        try {
          elencoAtualizado = await campeonatosApi.consultarElencoContextual(
            modalElenco.campeonatoId,
            timeId,
            token,
          );
        } catch {
          elencoAtualizado = modalElenco.elenco
            ? {
                ...modalElenco.elenco,
                quantidadeAtivos: resposta.atletasAtivos,
                pendencias: resposta.pendencias,
              }
            : null;
        }
        return { resposta, elencoAtualizado };
      });

      setCampeonatos((atuais) =>
        atuais.map((item) =>
          item.campeonatoId === modalElenco.campeonatoId
            ? { ...item, elenco: atualizado.elencoAtualizado }
            : item,
        ),
      );
      setSucesso(
        `Elenco de ${modalElenco.nome} atualizado com ${atualizado.resposta.atletasAtivos} ${atualizado.resposta.atletasAtivos === 1 ? 'atleta' : 'atletas'}.`,
      );
      setModalElenco(null);
    } catch (error) {
      setErroModalElenco(
        mensagemErroCampeonato(
          error,
          'Não foi possível salvar o elenco do campeonato.',
        ),
      );
    } finally {
      setSalvandoElenco(false);
    }
  }

  function abrirModalRetirada(item: CampeonatoInscrito) {
    setMotivoRetirada('');
    setConfirmacaoRetirada(false);
    setErroModalRetirada('');
    setErroAcao('');
    setSucesso('');
    setModalRetirada(item);
  }

  async function confirmarRetiradaTime() {
    if (!modalRetirada) return;
    if (!motivoRetirada.trim()) {
      setErroModalRetirada('Informe o motivo da retirada do time.');
      return;
    }
    if (!confirmacaoRetirada) {
      setErroModalRetirada('Confirme que deseja retirar o time do campeonato.');
      return;
    }

    setRetirando(true);
    setErroModalRetirada('');
    setErroAcao('');
    try {
      await executarAutenticado((token) =>
        campeonatosApi.retirarTimeCampeonato(
          modalRetirada.campeonatoId,
          timeId,
          token,
        ),
      );
      setCampeonatos((atuais) =>
        atuais.map((item) =>
          item.campeonatoId === modalRetirada.campeonatoId
            ? {
                ...item,
                elenco: item.elenco
                  ? {
                      ...item.elenco,
                      time: {
                        ...item.elenco.time,
                        statusParticipacao: 'INATIVO',
                      },
                    }
                  : null,
              }
            : item,
        ),
      );
      setSucesso(`Time retirado de ${modalRetirada.nome}.`);
      setModalRetirada(null);
    } catch (error) {
      setErroModalRetirada(
        mensagemErroCampeonato(
          error,
          'Não foi possível retirar o time deste campeonato.',
        ),
      );
    } finally {
      setRetirando(false);
    }
  }

  const minimoModal = modalElenco?.elenco?.minimoAtletas ?? null;
  const maximoModal = modalElenco?.elenco?.limiteAtletasPorTime ?? null;
  const podeEditarModal =
    modalElenco?.status === 'EM_INSCRICOES' || modalElenco?.status === null;

  return (
    <section
      id="campeonatos-do-time"
      className="mt-6"
      aria-labelledby="campeonatos-do-time-title"
    >
      <CartaoFormulario>
        <div>
          <h2
            id="campeonatos-do-time-title"
            className="font-display text-xl font-bold"
          >
            Campeonatos do time
          </h2>
          <p className="text-sm text-muted-foreground">
            Defina os atletas inscritos em cada competição e gerencie a
            participação do time enquanto as inscrições estiverem abertas.
          </p>
        </div>

        {sucesso ? (
          <p
            role="status"
            className="border-l-2 border-green-mid bg-green-pale px-3 py-2 text-sm font-medium text-green-dark"
          >
            {sucesso}
          </p>
        ) : null}

        {erroAcao ? (
          <p
            role="alert"
            className="border-l-2 border-danger bg-danger/5 px-3 py-2 text-sm text-danger"
          >
            {erroAcao}
          </p>
        ) : null}

        {carregando ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando campeonatos do time...
          </p>
        ) : erroCarga ? (
          <p role="alert" className="text-sm text-danger">
            {erroCarga}
          </p>
        ) : campeonatos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Este time ainda não está inscrito em campeonatos. Aceite um convite
            em Times e convites para compor o elenco.
          </p>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {campeonatos.map((item) => {
              const retirado =
                item.elenco?.time.statusParticipacao === 'INATIVO';
              const emInscricoes =
                item.status === 'EM_INSCRICOES' || item.status === null;
              const publico =
                item.status === 'EM_ANDAMENTO' ||
                item.status === 'ENCERRADO' ||
                item.status === 'CANCELADO';

              return (
                <article
                  key={item.campeonatoId}
                  className="space-y-3 py-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold">
                      {item.nome}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      {item.status ? (
                        <span className="rounded-sm border border-border bg-muted/40 px-2 py-0.5 text-xs font-semibold uppercase">
                          {rotuloEstadoCampeonato[item.status]}
                        </span>
                      ) : null}
                      <span
                        className={
                          retirado
                            ? 'rounded-sm border border-danger/40 bg-danger/5 px-2 py-0.5 text-xs font-semibold text-danger'
                            : 'rounded-sm border border-green-mid/40 bg-green-pale px-2 py-0.5 text-xs font-semibold text-green-dark'
                        }
                      >
                        {retirado ? 'Retirado' : 'Inscrito'}
                      </span>
                    </div>
                  </div>

                  {item.elenco ? (
                    <div className="space-y-1 text-muted-foreground">
                      <p>
                        Elenco inscrito:{' '}
                        <strong className="text-foreground">
                          {item.elenco.quantidadeAtivos}
                        </strong>{' '}
                        {item.elenco.quantidadeAtivos === 1
                          ? 'atleta'
                          : 'atletas'}{' '}
                        · mínimo {item.elenco.minimoAtletas} · máximo{' '}
                        {item.elenco.limiteAtletasPorTime}
                      </p>
                      {item.elenco.pendencias.length > 0 && !retirado ? (
                        <ul className="list-disc pl-5 text-xs text-warning">
                          {item.elenco.pendencias.map((pendencia) => (
                            <li key={pendencia}>
                              {traduzirPendencia(pendencia)}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    {!retirado ? (
                      <Button
                        type="button"
                        variant={emInscricoes ? 'campo' : 'campoOutline'}
                        onClick={() => abrirModalElenco(item)}
                      >
                        {emInscricoes
                          ? 'Definir elenco do campeonato'
                          : 'Ver elenco do campeonato'}
                      </Button>
                    ) : null}
                    {!retirado && emInscricoes ? (
                      <Button
                        type="button"
                        variant="campoOutline"
                        onClick={() => abrirModalRetirada(item)}
                      >
                        Retirar time do campeonato
                      </Button>
                    ) : null}
                    {publico ? (
                      <Button variant="campoOutline" asChild>
                        <Link href={`/campeonatos/${item.campeonatoId}`}>
                          Ver campeonato
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </CartaoFormulario>

      <Dialog
        open={Boolean(modalElenco)}
        onOpenChange={(open) => !open && setModalElenco(null)}
      >
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Elenco do campeonato · {modalElenco?.nome ?? ''}
            </DialogTitle>
            <DialogDescription>
              {podeEditarModal
                ? 'Marque os atletas ativos do time que participarão desta competição.'
                : 'Visualização do elenco inscrito neste campeonato.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <p className="text-xs font-medium text-muted-foreground">
              Selecionados:{' '}
              <strong className="text-foreground">{selecionados.size}</strong>
              {minimoModal !== null ? ` · mínimo ${minimoModal}` : ''}
              {maximoModal !== null ? ` · máximo ${maximoModal}` : ''}
            </p>

            {minimoModal !== null &&
            selecionados.size < minimoModal &&
            podeEditarModal ? (
              <p className="border-l-2 border-warning bg-warning/5 px-3 py-2 text-xs text-foreground">
                Faltam {minimoModal - selecionados.size}{' '}
                {minimoModal - selecionados.size === 1 ? 'atleta' : 'atletas'}{' '}
                para atingir o mínimo exigido pelo campeonato.
              </p>
            ) : null}

            {elencoTime.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum atleta ativo encontrado no elenco do time.
              </p>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {elencoTime.map((membro) => (
                  <label
                    key={membro.membroId}
                    className="flex cursor-pointer items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selecionados.has(membro.membroId)}
                        disabled={!podeEditarModal || salvandoElenco}
                        onChange={(event) =>
                          alternarMembro(membro.membroId, event.target.checked)
                        }
                      />
                      <span className="font-medium">{membro.nome}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {membro.funcao === 'CAPITAO' ? 'Capitão' : 'Atleta'} · @
                      {membro.nomeUsuario}
                    </span>
                  </label>
                ))}
              </div>
            )}

            {erroModalElenco ? (
              <p role="alert" className="text-sm text-danger">
                {erroModalElenco}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="campoOutline"
              disabled={salvandoElenco}
              onClick={() => setModalElenco(null)}
            >
              Fechar
            </Button>
            {podeEditarModal ? (
              <Button
                type="button"
                variant="campo"
                disabled={salvandoElenco || elencoTime.length === 0}
                onClick={() => void salvarElencoContextual()}
              >
                {salvandoElenco ? 'Salvando...' : 'Salvar elenco'}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(modalRetirada)}
        onOpenChange={(open) => !open && setModalRetirada(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Retirar time do campeonato</DialogTitle>
            <DialogDescription>
              Ao retirar o time de{' '}
              <strong>{modalRetirada?.nome ?? 'este campeonato'}</strong>, a
              participação ficará inativa e o time deixará a competição.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <CampoFormulario
              label="Motivo da retirada"
              htmlFor="motivo-retirada-campeonato"
            >
              <Input
                id="motivo-retirada-campeonato"
                value={motivoRetirada}
                placeholder="Ex.: Indisponibilidade do elenco nas datas"
                onChange={(event) => {
                  setMotivoRetirada(event.target.value);
                  setErroModalRetirada('');
                }}
              />
            </CampoFormulario>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={confirmacaoRetirada}
                onChange={(event) => {
                  setConfirmacaoRetirada(event.target.checked);
                  setErroModalRetirada('');
                }}
              />
              Confirmo que desejo retirar o time deste campeonato.
            </label>

            {erroModalRetirada ? (
              <p role="alert" className="text-sm text-danger">
                {erroModalRetirada}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="campoOutline"
              disabled={retirando}
              onClick={() => setModalRetirada(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="campo"
              disabled={
                retirando || !motivoRetirada.trim() || !confirmacaoRetirada
              }
              onClick={() => void confirmarRetiradaTime()}
            >
              {retirando ? 'Retirando...' : 'Confirmar retirada'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
