'use client';

import { ArrowUpRight, MapPin } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { DestaquePagina } from '@/components/layout/destaque-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { CarregandoCampo } from '@/components/ui/animacoes-futebol';
import { Button } from '@/components/ui/button';
import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { usePartidasApi } from '@/contexts/partidas-api';
import type { CampeonatoPublicoResumo } from '@/types/api/campeonatos';
import type {
  DetalhePublicoPartida,
  EstadoPartida,
  FiltrosAgendaPartidas,
  ItemAgendaPartida,
  PaginaAgendaPartidas,
} from '@/types/api/partidas';

type ModoAgenda = 'PROXIMAS' | 'ENCERRADAS' | 'TODAS';

const INICIO_HISTORICO = '2000-01-01T00:00:00.000Z';
const FIM_HISTORICO = '2099-12-31T23:59:59.000Z';

const selectClass =
  'h-11 min-w-0 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const estadoLabel: Record<EstadoPartida, string> = {
  PENDENTE_AGENDAMENTO: 'Aguardando agendamento',
  AGENDADA: 'Agendada',
  ADIADA: 'Adiada',
  CANCELADA: 'Cancelada',
  ENCERRADA_SUMULA: 'Encerrada com súmula',
  ENCERRADA_WO: 'Encerrada por WO',
};

const estadosFiltraveis: Array<{ valor: EstadoPartida; rotulo: string }> = [
  { valor: 'AGENDADA', rotulo: 'Agendada' },
  { valor: 'ENCERRADA_SUMULA', rotulo: 'Encerrada com súmula' },
  { valor: 'ENCERRADA_WO', rotulo: 'Encerrada por WO' },
  { valor: 'ADIADA', rotulo: 'Adiada' },
];

const modosAgenda: Array<{ valor: ModoAgenda; rotulo: string }> = [
  { valor: 'PROXIMAS', rotulo: 'Próximas' },
  { valor: 'ENCERRADAS', rotulo: 'Encerradas' },
  { valor: 'TODAS', rotulo: 'Todas' },
];

function montarFiltrosAgenda({
  modo,
  campeonatoId,
  estado,
  pagina,
}: {
  modo: ModoAgenda;
  campeonatoId: string;
  estado: EstadoPartida | '';
  pagina: number;
}): FiltrosAgendaPartidas {
  const filtros: FiltrosAgendaPartidas = { pagina, tamanho: 20 };
  if (campeonatoId) filtros.campeonatoId = campeonatoId;
  if (estado) filtros.estado = estado;

  if (modo === 'ENCERRADAS') {
    filtros.inicioDe = INICIO_HISTORICO;
    filtros.inicioAte =
      estado === 'ENCERRADA_SUMULA' || estado === 'ENCERRADA_WO'
        ? FIM_HISTORICO
        : new Date().toISOString();
  } else if (modo === 'TODAS') {
    filtros.inicioDe = INICIO_HISTORICO;
    filtros.inicioAte = FIM_HISTORICO;
  }

  return filtros;
}

function CartaoPartida({
  partida,
  resultado,
}: {
  partida: ItemAgendaPartida;
  resultado: DetalhePublicoPartida['resultado'] | undefined;
}) {
  const placar =
    (partida.estado === 'ENCERRADA_SUMULA' ||
      partida.estado === 'ENCERRADA_WO') &&
    resultado?.placarRegulamentar
      ? resultado.placarRegulamentar
      : null;
  return (
    <Link
      href={`/partidas/${partida.partidaId}`}
      className="group block rounded-md border border-border/70 bg-card p-5 transition hover:border-green-light sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-semibold text-green-dark">
          {partida.campeonato.nome}
        </span>
        <span>
          Rodada {partida.rodada} ·{' '}
          {partida.inicioEm
            ? new Date(partida.inicioEm).toLocaleString('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })
            : 'Data a definir'}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <p className="font-display text-lg font-semibold">
          {partida.mandante.nome}
        </p>
        <div className="bg-green-dark px-3 py-2 font-display font-bold text-white">
          {placar ? `${placar.mandante} × ${placar.visitante}` : '×'}
        </div>
        <p className="text-right font-display text-lg font-semibold">
          {partida.visitante.nome}
        </p>
      </div>
      <div className="mt-6 flex min-h-11 items-center justify-between gap-3 border-t border-border/70 pt-4">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {partida.campo?.nome ?? 'Campo a definir'} ·{' '}
          {estadoLabel[partida.estado]}
        </p>
        <ArrowUpRight className="h-4 w-4 text-green-dark" aria-hidden="true" />
      </div>
    </Link>
  );
}

export function TelaPartidas() {
  const api = usePartidasApi();
  const campeonatosApi = useCampeonatosApi();
  const [modo, setModo] = useState<ModoAgenda>('PROXIMAS');
  const [campeonatoId, setCampeonatoId] = useState('');
  const [estado, setEstado] = useState<EstadoPartida | ''>('');
  const [campeonatos, setCampeonatos] = useState<CampeonatoPublicoResumo[]>([]);
  const [pagina, setPagina] = useState(1);
  const [tentativa, setTentativa] = useState(0);
  const [resultado, setResultado] = useState<PaginaAgendaPartidas | null>(null);
  const [resultados, setResultados] = useState<
    Record<string, DetalhePublicoPartida['resultado']>
  >({});
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    void campeonatosApi
      .listarCampeonatosPublicos({ pagina: 1, tamanho: 50 })
      .then((resposta) => {
        if (ativo) setCampeonatos(resposta.itens);
      })
      .catch(() => {
        if (ativo) setCampeonatos([]);
      });
    return () => {
      ativo = false;
    };
  }, [campeonatosApi]);

  useEffect(() => {
    const controller = new AbortController();
    const carregar = async () => {
      await Promise.resolve();
      if (controller.signal.aborted)
        throw new DOMException('Aborted', 'AbortError');
      setCarregando(true);
      setFalhou(false);
      setResultado(null);
      setResultados({});
      const agenda = await api.listarAgenda(
        montarFiltrosAgenda({ modo, campeonatoId, estado, pagina }),
        { signal: controller.signal },
      );
      const encerradas = agenda.itens.filter(
        (partida) =>
          partida.estado === 'ENCERRADA_SUMULA' ||
          partida.estado === 'ENCERRADA_WO',
      );
      const detalhes = await Promise.all(
        encerradas.map((partida) =>
          api.consultarPartida(partida.partidaId, {
            signal: controller.signal,
          }),
        ),
      );
      return { agenda, detalhes };
    };
    void carregar().then(
      ({ agenda, detalhes }) => {
        if (controller.signal.aborted) return;
        setResultado(agenda);
        setResultados(
          Object.fromEntries(
            detalhes.map((partida) => [partida.partidaId, partida.resultado]),
          ),
        );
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
  }, [api, campeonatoId, estado, modo, pagina, tentativa]);

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <DestaquePagina
        eyebrow="Agenda e resultados"
        title="Partidas"
        description="Consulte agendamentos, estados públicos e resultados definitivos, sem simulação de acompanhamento ao vivo."
      />

      <section
        aria-label="Filtros de partidas"
        className="mb-7 space-y-4 rounded-md border border-border/70 bg-card p-4 sm:p-5"
      >
        <div
          role="tablist"
          aria-label="Período das partidas"
          className="flex flex-wrap gap-2 border-b border-border pb-3"
        >
          {modosAgenda.map((item) => {
            const ativo = modo === item.valor;
            return (
              <button
                key={item.valor}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => {
                  setModo(item.valor);
                  setPagina(1);
                }}
                className={`min-h-11 rounded-md border px-4 py-2 text-sm font-semibold transition md:min-h-0 ${
                  ativo
                    ? 'border-green-dark bg-green-dark text-white'
                    : 'border-border bg-background text-foreground hover:bg-green-pale/40'
                }`}
              >
                {item.rotulo}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label
            htmlFor="filtro-campeonato-partidas"
            className="grid gap-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
          >
            Campeonato
            <select
              id="filtro-campeonato-partidas"
              value={campeonatoId}
              onChange={(event) => {
                setCampeonatoId(event.target.value);
                setPagina(1);
              }}
              className={selectClass}
            >
              <option value="">Todos os campeonatos</option>
              {campeonatos.map((campeonato) => (
                <option key={campeonato.id} value={campeonato.id}>
                  {campeonato.nome}
                </option>
              ))}
            </select>
          </label>

          <label
            htmlFor="filtro-estado-partidas"
            className="grid gap-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
          >
            Estado
            <select
              id="filtro-estado-partidas"
              value={estado}
              onChange={(event) => {
                setEstado(event.target.value as EstadoPartida | '');
                setPagina(1);
              }}
              className={selectClass}
            >
              <option value="">Todos os estados</option>
              {estadosFiltraveis.map((item) => (
                <option key={item.valor} value={item.valor}>
                  {item.rotulo}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {carregando ? (
        <CarregandoCampo mensagem="Carregando partidas..." compacto />
      ) : null}
      {falhou ? (
        <div className="space-y-4">
          <EstadoRecurso
            kind="error"
            title="Não foi possível consultar as partidas"
            description="Tente novamente. Nenhuma agenda local será usada como substituto."
          />
          <Button
            variant="campoOutline"
            onClick={() => setTentativa((valor) => valor + 1)}
          >
            Tentar novamente
          </Button>
        </div>
      ) : null}
      {!carregando && !falhou && resultado?.itens.length === 0 ? (
        <EstadoRecurso
          kind="empty"
          title="Nenhuma partida encontrada"
          description={
            modo === 'PROXIMAS'
              ? 'Não há partidas nos próximos 30 dias para estes filtros. Alterne para Encerradas ou Todas para ver partidas passadas.'
              : 'Ajuste os filtros de período, campeonato ou estado para consultar outras partidas.'
          }
        />
      ) : null}
      {resultado?.itens.length ? (
        <div
          key={`${modo}-${campeonatoId}-${estado}-${pagina}`}
          className="cl-aba-entrada cl-anim-stagger grid gap-4 xl:grid-cols-2"
        >
          {resultado.itens.map((partida) => (
            <CartaoPartida
              key={partida.partidaId}
              partida={partida}
              resultado={resultados[partida.partidaId]}
            />
          ))}
        </div>
      ) : null}

      {resultado && resultado.totalPaginas > 1 ? (
        <nav
          aria-label="Paginação das partidas"
          className="mt-7 flex items-center justify-center gap-4"
        >
          <Button
            variant="campoOutline"
            disabled={carregando || resultado.pagina <= 1}
            onClick={() => setPagina((valor) => valor - 1)}
          >
            Anterior
          </Button>
          <span className="text-sm">
            Página {resultado.pagina} de {resultado.totalPaginas}
          </span>
          <Button
            variant="campoOutline"
            disabled={carregando || resultado.pagina >= resultado.totalPaginas}
            onClick={() => setPagina((valor) => valor + 1)}
          >
            Próxima
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
