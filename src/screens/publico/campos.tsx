'use client';

import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { BarraBusca } from '@/components/layout/barra-busca';
import { DestaquePagina } from '@/components/layout/destaque-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { CarregandoCampo } from '@/components/ui/animacoes-futebol';
import { Button } from '@/components/ui/button';
import { useCamposApi } from '@/contexts/campos-api';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import type { PaginaCampos, StatusOperacionalCampo } from '@/types/api/campos';
import type { Municipio } from '@/types/api/municipios';

const selectClass =
  'h-11 min-w-0 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const rotulosEstado: Record<StatusOperacionalCampo, string> = {
  ATIVO: 'Ativo',
  INATIVO: 'Inativo',
  EM_MANUTENCAO: 'Em manutenção',
};

export function TelaCampos() {
  const api = useCamposApi();
  const municipiosApi = useMunicipiosApi();
  const [busca, setBusca] = useState('');
  const [municipioId, setMunicipioId] = useState('');
  const [statusOperacional, setStatusOperacional] = useState<
    StatusOperacionalCampo | ''
  >('');
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [pagina, setPagina] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [resultado, setResultado] = useState<PaginaCampos | null>(null);
  const [falhou, setFalhou] = useState(false);
  const geracao = useRef(0);

  useEffect(() => {
    let ativo = true;
    void municipiosApi
      .listarMunicipios({ pagina: 1, tamanho: 100 })
      .then((resposta) => {
        if (ativo) setMunicipios(resposta.itens);
      })
      .catch(() => {
        if (ativo) setMunicipios([]);
      });
    return () => {
      ativo = false;
    };
  }, [municipiosApi]);

  useEffect(() => {
    const geracaoAtual = ++geracao.current;
    const timer = window.setTimeout(
      () => {
        setCarregando(true);
        setFalhou(false);
        const filtros = {
          pagina,
          tamanho: 20,
          ...(busca.trim() ? { nome: busca.trim() } : {}),
          ...(municipioId ? { municipioId } : {}),
          ...(statusOperacional ? { statusOperacional } : {}),
        };
        void api.listarCampos(filtros).then(
          (resposta) => {
            if (geracao.current !== geracaoAtual) return;
            setResultado(resposta);
            setCarregando(false);
          },
          () => {
            if (geracao.current !== geracaoAtual) return;
            setResultado(null);
            setFalhou(true);
            setCarregando(false);
          },
        );
      },
      busca ? 250 : 0,
    );

    return () => {
      geracao.current += 1;
      window.clearTimeout(timer);
    };
  }, [api, busca, municipioId, pagina, statusOperacional]);

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <DestaquePagina
        eyebrow="Equipamentos municipais"
        title="Campos"
        description="Consulte os campos cadastrados e o estado operacional informado pelas Prefeituras. O cadastro não representa reserva ou autorização de uso."
      />

      <section
        aria-label="Filtros de campos"
        className="mb-7 rounded-md border border-border/70 bg-card p-4 sm:p-5"
      >
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_15rem_13rem]">
          <label className="grid gap-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            Buscar por nome
            <BarraBusca
              placeholder="Buscar campo por nome..."
              value={busca}
              onChange={(valor) => {
                setBusca(valor);
                setPagina(1);
              }}
            />
          </label>

          <label
            htmlFor="filtro-municipio-campos"
            className="grid gap-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
          >
            Município
            <select
              id="filtro-municipio-campos"
              className={selectClass}
              value={municipioId}
              onChange={(event) => {
                setMunicipioId(event.target.value);
                setPagina(1);
              }}
            >
              <option value="">Todos os municípios</option>
              {municipios.map((municipio) => (
                <option key={municipio.id} value={municipio.id}>
                  {municipio.nome}/{municipio.uf}
                </option>
              ))}
            </select>
          </label>

          <label
            htmlFor="filtro-status-campos"
            className="grid gap-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
          >
            Status operacional
            <select
              id="filtro-status-campos"
              className={selectClass}
              value={statusOperacional}
              onChange={(event) => {
                setStatusOperacional(
                  event.target.value as StatusOperacionalCampo | '',
                );
                setPagina(1);
              }}
            >
              <option value="">Todos</option>
              <option value="ATIVO">Ativo</option>
              <option value="EM_MANUTENCAO">Em manutenção</option>
              <option value="INATIVO">Inativo</option>
            </select>
          </label>
        </div>
      </section>

      {carregando ? (
        <CarregandoCampo mensagem="Carregando campos..." compacto />
      ) : null}
      {!carregando && falhou ? (
        <EstadoRecurso
          kind="error"
          title="Não foi possível consultar os campos"
          description="Tente novamente em alguns instantes."
        />
      ) : null}
      {!carregando && !falhou && resultado?.itens.length === 0 ? (
        <EstadoRecurso
          kind="empty"
          title="Nenhum campo encontrado"
          description="Ajuste a busca ou os filtros de município e status operacional para consultar outros campos."
        />
      ) : null}

      {!carregando && resultado?.itens.length ? (
        <>
          <div
            key={`${municipioId}-${statusOperacional}-${pagina}`}
            className="cl-aba-entrada cl-anim-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {resultado.itens.map((campo) => (
              <article
                key={campo.id}
                className="border-t-2 border-green-dark bg-card p-5"
              >
                <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                  {rotulosEstado[campo.statusOperacional]}
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold">
                  {campo.nome}
                </h2>
                <p className="mt-3 text-sm text-muted-foreground">
                  {campo.endereco}
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  {campo.municipio.nome}/{campo.municipio.uf}
                </p>
                <Button className="mt-5" variant="campoOutline" asChild>
                  <Link href={`/campos/${campo.id}`}>Consultar campo</Link>
                </Button>
              </article>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <Button
              variant="campoOutline"
              disabled={pagina <= 1}
              onClick={() => setPagina((atual) => atual - 1)}
            >
              Anterior
            </Button>
            <span className="text-sm text-muted-foreground">
              Página {resultado.pagina} de {Math.max(1, resultado.totalPaginas)}
            </span>
            <Button
              variant="campoOutline"
              disabled={pagina >= resultado.totalPaginas}
              onClick={() => setPagina((atual) => atual + 1)}
            >
              Próxima
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
