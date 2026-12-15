'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { BarraBusca } from '@/components/layout/barra-busca';
import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { Cartao } from '@/components/layout/cartao';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Button } from '@/components/ui/button';
import { useCamposApi } from '@/contexts/campos-api';
import { useModoAplicacao } from '@/contexts/modo-aplicacao';
import { usePrefeiturasApi } from '@/contexts/prefeituras-api';
import { useSessao } from '@/hooks/use-sessao';
import { useEstadoOperacionalPrefeitura } from '@/stores/estado-operacional-prefeitura';
import type { CampoResumo, StatusOperacionalCampo } from '@/types/api/campos';
import type { PrefeituraDaConta } from '@/types/api/prefeituras';

const STATUS_OPERACIONAIS: readonly StatusOperacionalCampo[] = [
  'ATIVO',
  'EM_MANUTENCAO',
  'INATIVO',
];

const ROTULO_STATUS: Record<StatusOperacionalCampo, string> = {
  ATIVO: 'Ativo',
  EM_MANUTENCAO: 'Em manutenção',
  INATIVO: 'Inativo',
};

const CLASSE_STATUS: Record<StatusOperacionalCampo, string> = {
  ATIVO: 'text-green-dark',
  EM_MANUTENCAO: 'text-warning',
  INATIVO: 'text-danger',
};

type FiltroStatus = 'TODOS' | StatusOperacionalCampo;

function TelaCamposPrefeituraPrototipo() {
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');
  const { state, toggleFieldStatus } = useEstadoOperacionalPrefeitura();
  const fields = state.fields.filter((field) =>
    `${field.name} ${field.neighborhood}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <>
      <CabecalhoPagina
        title="Campos cadastrados"
        subtitle={`${state.fields.length} campos municipais`}
        actions={
          <Button variant="campoOutline" tone="navy" className="py-2.5" asChild>
            <Link href="/prefeitura/campos/novo">
              <Plus className="h-4 w-4" /> Novo campo
            </Link>
          </Button>
        }
      />
      <BarraBusca
        placeholder="Buscar campo"
        value={search}
        onChange={setSearch}
      />
      {feedback ? (
        <p
          role="status"
          className="rounded-md bg-blue-50 p-3 text-sm font-semibold text-navy-mid"
        >
          {feedback}
        </p>
      ) : null}

      <div className="space-y-3">
        {fields.map((field) => {
          const available = field.status === 'AVAILABLE';
          return (
            <article aria-label={field.name} key={field.id}>
              <Cartao className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display font-semibold text-foreground">
                    {field.name}
                  </h2>
                  <p className="truncate text-xs text-muted-foreground">
                    {field.address} · {field.turf}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-navy-mid">
                    {available ? 'Disponível' : 'Em manutenção'}
                  </p>
                </div>
                <Button
                  variant="campoOutline"
                  tone={available ? 'danger' : 'navy'}
                  aria-label={
                    available
                      ? `Colocar ${field.name} em manutenção`
                      : `Disponibilizar ${field.name}`
                  }
                  onClick={() => {
                    const result = toggleFieldStatus(field.id);
                    setFeedback(
                      result === 'APPROVED_RESERVATIONS'
                        ? 'Manutenção bloqueada: o campo possui reservas aprovadas.'
                        : available
                          ? 'Campo colocado em manutenção.'
                          : 'Campo disponibilizado.',
                    );
                  }}
                >
                  {available ? 'Iniciar manutenção' : 'Disponibilizar'}
                </Button>
              </Cartao>
            </article>
          );
        })}
        {fields.length === 0 ? (
          <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">
            Nenhum campo encontrado.
          </p>
        ) : null}
      </div>
    </>
  );
}

function TelaCamposPrefeituraIntegrada() {
  const prefeiturasApi = usePrefeiturasApi();
  const camposApi = useCamposApi();
  const { session, executarAutenticado } = useSessao();
  const prefeiturasApiRef = useRef(prefeiturasApi);
  const camposApiRef = useRef(camposApi);
  const executarAutenticadoRef = useRef(executarAutenticado);
  useEffect(() => {
    prefeiturasApiRef.current = prefeiturasApi;
    camposApiRef.current = camposApi;
    executarAutenticadoRef.current = executarAutenticado;
  }, [camposApi, executarAutenticado, prefeiturasApi]);
  const identidade = session?.account.id ?? null;

  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('TODOS');
  const [prefeituraSelecionadaId, setPrefeituraSelecionadaId] = useState('');
  const [estadoPrefeituras, setEstadoPrefeituras] = useState<{
    identidade: string | null;
    itens: PrefeituraDaConta[];
    falhou: boolean;
  }>({ identidade: null, itens: [], falhou: false });
  const [estadoCampos, setEstadoCampos] = useState<{
    municipioId: string | null;
    itens: CampoResumo[];
    falhou: boolean;
  }>({ municipioId: null, itens: [], falhou: false });

  useEffect(() => {
    if (!identidade) return;
    let ativo = true;
    void executarAutenticadoRef
      .current((accessToken) =>
        prefeiturasApiRef.current.listarMinhasPrefeituras(accessToken, 1, 100),
      )
      .then(
        (pagina) => {
          if (!ativo) return;
          const ativas = pagina.itens.filter(
            (item) => item.prefeitura.status === 'ATIVA',
          );
          const lista = ativas.length > 0 ? ativas : pagina.itens;
          setEstadoPrefeituras({ identidade, itens: lista, falhou: false });
          setPrefeituraSelecionadaId(
            (atual) => atual || lista[0]?.prefeitura.id || '',
          );
        },
        () => {
          if (!ativo) return;
          setEstadoPrefeituras({ identidade, itens: [], falhou: true });
        },
      );
    return () => {
      ativo = false;
    };
  }, [identidade]);

  const prefeiturasCarregadas = estadoPrefeituras.identidade === identidade;
  const prefeituras = prefeiturasCarregadas ? estadoPrefeituras.itens : [];
  const falhouPrefeituras = prefeiturasCarregadas && estadoPrefeituras.falhou;
  const prefeituraAtual =
    prefeituras.find(
      (item) => item.prefeitura.id === prefeituraSelecionadaId,
    ) ??
    prefeituras[0] ??
    null;
  const municipioId = prefeituraAtual?.prefeitura.municipio.id ?? null;

  useEffect(() => {
    if (!municipioId) return;
    let ativo = true;
    void Promise.all(
      STATUS_OPERACIONAIS.map((statusOperacional) =>
        camposApiRef.current.listarCampos({
          municipioId,
          statusOperacional,
          pagina: 1,
          tamanho: 100,
        }),
      ),
    ).then(
      (paginas) => {
        if (!ativo) return;
        const mapa = new Map<string, CampoResumo>();
        for (const pagina of paginas) {
          for (const campo of pagina.itens) {
            mapa.set(campo.id, campo);
          }
        }
        const ordenados = Array.from(mapa.values()).sort((a, b) =>
          a.nome.localeCompare(b.nome, 'pt-BR'),
        );
        setEstadoCampos({ municipioId, itens: ordenados, falhou: false });
      },
      () => {
        if (!ativo) return;
        setEstadoCampos({ municipioId, itens: [], falhou: true });
      },
    );
    return () => {
      ativo = false;
    };
  }, [municipioId]);

  const carregandoCampos =
    Boolean(municipioId) && estadoCampos.municipioId !== municipioId;
  const falhouCampos =
    Boolean(municipioId) &&
    estadoCampos.municipioId === municipioId &&
    estadoCampos.falhou;
  const camposDoMunicipio =
    municipioId && estadoCampos.municipioId === municipioId
      ? estadoCampos.itens
      : [];

  const termo = busca.trim().toLowerCase();
  const camposFiltrados = camposDoMunicipio.filter((campo) => {
    const statusOk =
      filtroStatus === 'TODOS' || campo.statusOperacional === filtroStatus;
    const textoOk =
      !termo || `${campo.nome} ${campo.endereco}`.toLowerCase().includes(termo);
    return statusOk && textoOk;
  });

  const subtitulo = prefeituraAtual
    ? `${prefeituraAtual.prefeitura.nomeOficial} · ${prefeituraAtual.prefeitura.municipio.nome}/${prefeituraAtual.prefeitura.municipio.uf}`
    : 'Infraestrutura esportiva vinculada ao seu município';
  const podeAlterarCampos =
    prefeituraAtual?.papel === 'RESPONSAVEL' &&
    prefeituraAtual.prefeitura.status === 'ATIVA';

  return (
    <>
      <CabecalhoPagina
        title="Campos cadastrados"
        subtitle={subtitulo}
        actions={
          podeAlterarCampos ? (
            <Button
              variant="campoOutline"
              tone="navy"
              className="py-2.5"
              asChild
            >
              <Link href="/prefeitura/campos/novo">
                <Plus className="h-4 w-4" aria-hidden="true" /> Novo campo
              </Link>
            </Button>
          ) : prefeituraAtual ? (
            <Button
              type="button"
              variant="campoOutline"
              tone="navy"
              className="py-2.5"
              disabled
              title="Somente o responsável pela prefeitura pode alterar campos."
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Novo campo
            </Button>
          ) : null
        }
      />

      {prefeituraAtual && !podeAlterarCampos ? (
        <p
          role="status"
          className="rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
        >
          Somente o responsável pela prefeitura pode alterar campos. Você pode
          consultar a lista e abrir a página pública de cada campo.
        </p>
      ) : null}

      {!prefeiturasCarregadas && !falhouPrefeituras ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando seus vínculos institucionais...
        </p>
      ) : null}

      {falhouPrefeituras ? (
        <EstadoRecurso
          kind="error"
          title="Não foi possível carregar sua Prefeitura"
          description="Tente novamente em alguns instantes para consultar os campos municipais."
        />
      ) : null}

      {prefeiturasCarregadas &&
      !falhouPrefeituras &&
      prefeituras.length === 0 ? (
        <EstadoRecurso
          kind="empty"
          title="Nenhuma Prefeitura vinculada"
          description="Sua conta não possui vínculo institucional municipal para listar campos."
        />
      ) : null}

      {prefeituraAtual ? (
        <div className="space-y-5">
          {prefeituras.length > 1 ? (
            <div className="max-w-md">
              <label
                htmlFor="prefeitura-campos"
                className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
              >
                Prefeitura
              </label>
              <select
                id="prefeitura-campos"
                value={prefeituraAtual.prefeitura.id}
                onChange={(event) =>
                  setPrefeituraSelecionadaId(event.target.value)
                }
                className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {prefeituras.map((vinculo) => (
                  <option key={vinculo.membroId} value={vinculo.prefeitura.id}>
                    {vinculo.prefeitura.nomeOficial} (
                    {vinculo.prefeitura.municipio.nome}/
                    {vinculo.prefeitura.municipio.uf})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid gap-3 border-y border-border py-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center">
            <BarraBusca
              placeholder="Buscar campo por nome ou endereço"
              value={busca}
              onChange={setBusca}
            />
            <div>
              <label htmlFor="filtro-status-campo" className="sr-only">
                Filtrar por estado operacional
              </label>
              <select
                id="filtro-status-campo"
                aria-label="Filtrar por estado operacional"
                value={filtroStatus}
                onChange={(event) =>
                  setFiltroStatus(event.target.value as FiltroStatus)
                }
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="TODOS">Todos os estados</option>
                <option value="ATIVO">Ativos</option>
                <option value="EM_MANUTENCAO">Em manutenção</option>
                <option value="INATIVO">Inativos</option>
              </select>
            </div>
          </div>

          {carregandoCampos ? (
            <p role="status" className="text-sm text-muted-foreground">
              Carregando campos do município...
            </p>
          ) : null}

          {falhouCampos ? (
            <EstadoRecurso
              kind="error"
              title="Não foi possível carregar os campos do município"
              description="Tente novamente em alguns instantes."
            />
          ) : null}

          {!carregandoCampos &&
          !falhouCampos &&
          camposFiltrados.length === 0 ? (
            <EstadoRecurso
              kind="empty"
              title="Nenhum campo encontrado"
              description={
                camposDoMunicipio.length === 0
                  ? 'Nenhum campo foi cadastrado para este município até o momento.'
                  : 'Nenhum campo corresponde aos filtros informados.'
              }
            />
          ) : null}

          {!carregandoCampos && !falhouCampos && camposFiltrados.length > 0 ? (
            <div className="divide-y divide-border border-y border-border">
              {camposFiltrados.map((campo) => (
                <article
                  key={campo.id}
                  aria-label={campo.nome}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-xl font-semibold text-foreground">
                      {campo.nome}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {campo.endereco} · {campo.municipio.nome}/
                      {campo.municipio.uf}
                    </p>
                    <p
                      className={`mt-1 text-xs font-semibold tracking-[0.06em] uppercase ${CLASSE_STATUS[campo.statusOperacional]}`}
                    >
                      {ROTULO_STATUS[campo.statusOperacional]}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {podeAlterarCampos ? (
                      <Button variant="campoOutline" tone="navy" asChild>
                        <Link href={`/prefeitura/campos/${campo.id}`}>
                          Gerenciar campo
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="campoOutline"
                        tone="navy"
                        disabled
                        title="Somente o responsável pela prefeitura pode alterar campos."
                      >
                        Gerenciar campo
                      </Button>
                    )}
                    <Button variant="campoOutline" tone="green" asChild>
                      <Link href={`/campos/${campo.id}`}>Página pública</Link>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export function TelaCamposPrefeitura() {
  const modo = useModoAplicacao();
  if (modo === 'integrado') {
    return <TelaCamposPrefeituraIntegrada />;
  }
  return <TelaCamposPrefeituraPrototipo />;
}
