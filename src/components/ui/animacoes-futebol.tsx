'use client';

import type { ReactNode } from 'react';
import { cn } from '@/utils/classes';

export interface CarregandoCampoProps {
  mensagem?: string;
  descricao?: string;
  compacto?: boolean;
  className?: string;
}

export function CarregandoCampo({
  mensagem = 'Carregando...',
  descricao,
  compacto = false,
  className,
}: CarregandoCampoProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'cl-anim-entrada flex items-center text-foreground',
        compacto
          ? 'gap-3 rounded-md border border-border bg-card px-4 py-3 text-left'
          : 'flex-col justify-center gap-3 px-6 py-8 text-center',
        className,
      )}
    >
      <div
        className={cn('relative shrink-0', compacto ? 'h-9 w-14' : 'h-14 w-24')}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 96 56"
          fill="none"
          className="h-full w-full"
          focusable="false"
        >
          <rect
            x="2"
            y="6"
            width="92"
            height="44"
            rx="4"
            fill="#DFE8D9"
            stroke="#216447"
            strokeWidth="1.5"
          />
          <line
            x1="48"
            y1="6"
            x2="48"
            y2="50"
            stroke="#173F2F"
            strokeOpacity="0.4"
            strokeWidth="1.25"
          />
          <circle
            cx="48"
            cy="28"
            r="14"
            stroke="#216447"
            strokeWidth="1.5"
            className="cl-circulo-central"
          />
          <g className="cl-bola-quicando">
            <g className="cl-bola-girando">
              <circle
                cx="48"
                cy="28"
                r="7.5"
                fill="#F5F1E6"
                stroke="#173F2F"
                strokeWidth="1.6"
              />
              <polygon
                points="48,23.5 51.6,26.1 50.2,30.3 45.8,30.3 44.4,26.1"
                fill="#173F2F"
              />
              <line
                x1="48"
                y1="20.5"
                x2="48"
                y2="23.5"
                stroke="#173F2F"
                strokeWidth="1.1"
              />
              <line
                x1="54.6"
                y1="25.2"
                x2="51.6"
                y2="26.1"
                stroke="#173F2F"
                strokeWidth="1.1"
              />
              <line
                x1="41.4"
                y1="25.2"
                x2="44.4"
                y2="26.1"
                stroke="#173F2F"
                strokeWidth="1.1"
              />
            </g>
          </g>
        </svg>
      </div>
      <div className="min-w-0">
        <p
          className={cn(
            'font-display font-bold tracking-[0.02em] text-green-dark uppercase',
            compacto ? 'text-sm' : 'text-lg',
          )}
        >
          {mensagem}
        </p>
        {descricao ? (
          <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground sm:text-sm">
            {descricao}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export interface PlacarAnimadoProps {
  golsMandante: number | null;
  golsVisitante: number | null;
  rotuloMandante?: string;
  rotuloVisitante?: string;
  tamanho?: 'sm' | 'md' | 'lg';
  destaque?: boolean;
  className?: string;
}

const placarTamanhos: Record<
  NonNullable<PlacarAnimadoProps['tamanho']>,
  { digito: string; caixa: string; rotulo: string }
> = {
  sm: {
    digito: 'text-xl sm:text-2xl',
    caixa: 'gap-2 px-2.5 py-1',
    rotulo: 'text-xs',
  },
  md: {
    digito: 'text-3xl sm:text-4xl',
    caixa: 'gap-3 px-3.5 py-2',
    rotulo: 'text-xs sm:text-sm',
  },
  lg: {
    digito: 'text-4xl sm:text-5xl',
    caixa: 'gap-4 px-5 py-3',
    rotulo: 'text-sm sm:text-base',
  },
};

export function PlacarAnimado({
  golsMandante,
  golsVisitante,
  rotuloMandante,
  rotuloVisitante,
  tamanho = 'md',
  destaque = false,
  className,
}: PlacarAnimadoProps) {
  const escala = placarTamanhos[tamanho];
  const textoMandante = golsMandante === null ? '–' : String(golsMandante);
  const textoVisitante = golsVisitante === null ? '–' : String(golsVisitante);
  const resumoAcessivel =
    rotuloMandante && rotuloVisitante
      ? `Placar: ${rotuloMandante} ${textoMandante} a ${textoVisitante} ${rotuloVisitante}`
      : `Placar: ${textoMandante} a ${textoVisitante}`;

  return (
    <div
      aria-label={resumoAcessivel}
      className={cn(
        'inline-flex items-center rounded-md border font-display',
        escala.caixa,
        destaque
          ? 'border-accent bg-navy-dark text-[#F5F1E6]'
          : 'border-border bg-card text-foreground',
        className,
      )}
    >
      {rotuloMandante ? (
        <span
          className={cn(
            'max-w-28 truncate font-semibold tracking-[0.04em] uppercase',
            escala.rotulo,
            destaque ? 'text-[#F5F1E6]/90' : 'text-muted-foreground',
          )}
        >
          {rotuloMandante}
        </span>
      ) : null}

      <div className="inline-flex items-center gap-2 font-bold tabular-nums">
        <span
          key={`m-${textoMandante}`}
          data-testid="placar-mandante"
          className={cn(
            'cl-placar-pop min-w-[1.2ch] text-center leading-none',
            escala.digito,
            destaque ? 'text-accent' : 'text-green-dark',
          )}
        >
          {textoMandante}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'text-base leading-none font-bold',
            destaque ? 'text-[#F5F1E6]/60' : 'text-muted-foreground',
          )}
        >
          ×
        </span>
        <span
          key={`v-${textoVisitante}`}
          data-testid="placar-visitante"
          className={cn(
            'cl-placar-pop min-w-[1.2ch] text-center leading-none',
            escala.digito,
            destaque ? 'text-accent' : 'text-green-dark',
          )}
        >
          {textoVisitante}
        </span>
      </div>

      {rotuloVisitante ? (
        <span
          className={cn(
            'max-w-28 truncate font-semibold tracking-[0.04em] uppercase',
            escala.rotulo,
            destaque ? 'text-[#F5F1E6]/90' : 'text-muted-foreground',
          )}
        >
          {rotuloVisitante}
        </span>
      ) : null}
    </div>
  );
}

export type TipoBannerCelebracao = 'gol' | 'campeonato' | 'time' | 'sumula';

export interface BannerCelebracaoCampoProps {
  titulo: string;
  descricao?: string;
  tipo?: TipoBannerCelebracao;
  acao?: ReactNode;
  className?: string;
}

function IconeCelebracao({ tipo }: { tipo: TipoBannerCelebracao }) {
  if (tipo === 'campeonato') {
    return (
      <svg
        viewBox="0 0 28 28"
        fill="none"
        className="h-7 w-7 shrink-0"
        aria-hidden="true"
      >
        <path
          d="M8 5h12v5a6 6 0 0 1-12 0V5Z"
          stroke="#F2C94C"
          strokeWidth="1.8"
          fill="#F2C94C"
          fillOpacity="0.16"
        />
        <path
          d="M8 7H5a3 3 0 0 0 3 3M20 7h3a3 3 0 0 1-3 3"
          stroke="#F2C94C"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M14 16v5M10 23h8"
          stroke="#F5F1E6"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (tipo === 'time') {
    return (
      <svg
        viewBox="0 0 28 28"
        fill="none"
        className="h-7 w-7 shrink-0"
        aria-hidden="true"
      >
        <path
          d="M14 4 22 7.2v6.6c0 4.8-3.3 8.5-8 10.2-4.7-1.7-8-5.4-8-10.2V7.2L14 4Z"
          stroke="#F2C94C"
          strokeWidth="1.8"
          fill="#F2C94C"
          fillOpacity="0.16"
        />
        <path
          d="M14 9v10M9.5 13.5h9"
          stroke="#F5F1E6"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (tipo === 'sumula') {
    return (
      <svg
        viewBox="0 0 28 28"
        fill="none"
        className="h-7 w-7 shrink-0"
        aria-hidden="true"
      >
        <rect
          x="6"
          y="5"
          width="16"
          height="19"
          rx="2"
          stroke="#F2C94C"
          strokeWidth="1.8"
          fill="#F2C94C"
          fillOpacity="0.14"
        />
        <path
          d="M10 10h8M10 14h8M10 18h5"
          stroke="#F5F1E6"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className="h-7 w-7 shrink-0"
      aria-hidden="true"
    >
      <circle
        cx="14"
        cy="14"
        r="9.5"
        stroke="#F2C94C"
        strokeWidth="1.8"
        fill="#F2C94C"
        fillOpacity="0.16"
      />
      <polygon points="14,9 18.2,12 16.6,17 11.4,17 9.8,12" fill="#F5F1E6" />
    </svg>
  );
}

const seloCelebracao: Record<TipoBannerCelebracao, string> = {
  gol: 'Placar atualizado',
  campeonato: 'Campeonato oficial',
  time: 'Clube em campo',
  sumula: 'Súmula registrada',
};

export function BannerCelebracaoCampo({
  titulo,
  descricao,
  tipo = 'gol',
  acao,
  className,
}: BannerCelebracaoCampoProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'cl-anim-entrada cl-faixa-gramado flex flex-col gap-3 rounded-md border border-green-mid border-l-4 border-l-accent px-5 py-4 text-[#F5F1E6] sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-start gap-3.5">
        <div className="mt-0.5 rounded-sm border border-[#F5F1E6]/20 bg-navy-dark/50 p-1.5">
          <IconeCelebracao tipo={tipo} />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-accent uppercase">
            {seloCelebracao[tipo]}
          </p>
          <p className="mt-0.5 font-display text-xl leading-tight font-bold tracking-[0.01em] uppercase sm:text-2xl">
            {titulo}
          </p>
          {descricao ? (
            <p className="mt-1 text-sm leading-5 text-[#F5F1E6]/85">
              {descricao}
            </p>
          ) : null}
        </div>
      </div>
      {acao ? <div className="shrink-0">{acao}</div> : null}
    </div>
  );
}

export type EtapaCampeonato =
  'INSCRICOES' | 'SORTEIO' | 'EM_ANDAMENTO' | 'ENCERRADO';

export interface IndicadorEtapasCampeonatoProps {
  etapaAtual: EtapaCampeonato | string;
  className?: string;
}

const ETAPAS_CAMPEONATO: ReadonlyArray<{
  chave: EtapaCampeonato;
  rotulo: string;
}> = [
  { chave: 'INSCRICOES', rotulo: 'Inscrições' },
  { chave: 'SORTEIO', rotulo: 'Sorteio' },
  { chave: 'EM_ANDAMENTO', rotulo: 'Em andamento' },
  { chave: 'ENCERRADO', rotulo: 'Encerrado' },
];

function resolverIndiceEtapa(etapaAtual: string): number {
  const normalizada = etapaAtual
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

  if (
    normalizada === 'ENCERRADO' ||
    normalizada === 'FINALIZADO' ||
    normalizada === 'CONCLUIDO'
  ) {
    return 3;
  }

  if (
    normalizada === 'EM_ANDAMENTO' ||
    normalizada === 'AO_VIVO' ||
    normalizada === 'FASE_FINAL'
  ) {
    return 2;
  }

  if (
    normalizada === 'SORTEIO' ||
    normalizada === 'AGUARDANDO_SORTEIO' ||
    normalizada === 'SORTEIO_REALIZADO' ||
    normalizada === 'AGUARDANDO_INICIO' ||
    normalizada === 'INSCRICOES_ENCERRADAS'
  ) {
    return 1;
  }

  return 0;
}

export function IndicadorEtapasCampeonato({
  etapaAtual,
  className,
}: IndicadorEtapasCampeonatoProps) {
  const indiceAtivo = resolverIndiceEtapa(etapaAtual);
  const progressoPercentual =
    (indiceAtivo / (ETAPAS_CAMPEONATO.length - 1)) * 100;

  return (
    <nav
      aria-label="Etapas do campeonato"
      className={cn(
        'cl-anim-entrada rounded-md border border-border bg-card px-4 py-4',
        className,
      )}
    >
      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute top-3.5 right-4 left-4 h-0.5 bg-[#C9C8BC]"
        >
          <div
            className="cl-anim-linha-giz h-full bg-green-mid transition-[width] duration-300"
            style={{ width: `${progressoPercentual}%` }}
          />
        </div>

        <ol className="relative grid grid-cols-4 gap-2">
          {ETAPAS_CAMPEONATO.map((etapa, index) => {
            const concluida = index < indiceAtivo;
            const ativa = index === indiceAtivo;

            return (
              <li
                key={etapa.chave}
                aria-current={ativa ? 'step' : undefined}
                className="flex flex-col items-center text-center"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors',
                    ativa && 'border-accent bg-green-dark text-[#F5F1E6]',
                    concluida && 'border-[#2D8A56] bg-[#2D8A56] text-white',
                    !ativa &&
                      !concluida &&
                      'border-[#C9C8BC] bg-background text-muted-foreground',
                  )}
                >
                  {ativa ? (
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      className="cl-bola-girando h-4 w-4"
                      focusable="false"
                    >
                      <circle
                        cx="8"
                        cy="8"
                        r="6"
                        fill="#F5F1E6"
                        stroke="#173F2F"
                        strokeWidth="1.2"
                      />
                      <polygon
                        points="8,4.8 10.6,6.7 9.6,9.8 6.4,9.8 5.4,6.7"
                        fill="#173F2F"
                      />
                    </svg>
                  ) : concluida ? (
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      className="h-3.5 w-3.5"
                      focusable="false"
                    >
                      <path
                        d="M3.5 8.5 6.5 11.5 12.5 5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={cn(
                    'mt-2 font-display text-xs leading-tight font-bold tracking-[0.03em] uppercase sm:text-sm',
                    ativa && 'text-green-dark',
                    concluida && 'text-foreground',
                    !ativa && !concluida && 'text-muted-foreground',
                  )}
                >
                  {etapa.rotulo}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

export interface LinhaCampoDecorativaProps {
  tom?: 'verde' | 'noite' | 'cal';
  className?: string;
}

const tonsLinhaCampo: Record<
  NonNullable<LinhaCampoDecorativaProps['tom']>,
  { traco: string; circulo: string }
> = {
  verde: {
    traco: 'bg-green-dark/70',
    circulo: 'border-green-dark/70 bg-background',
  },
  noite: {
    traco: 'bg-navy-dark/75',
    circulo: 'border-navy-dark/75 bg-background',
  },
  cal: {
    traco: 'bg-[#C9C8BC]',
    circulo: 'border-[#C9C8BC] bg-background',
  },
};

export function LinhaCampoDecorativa({
  tom = 'verde',
  className,
}: LinhaCampoDecorativaProps) {
  const estilo = tonsLinhaCampo[tom];

  return (
    <div
      aria-hidden="true"
      className={cn('relative flex items-center py-1', className)}
    >
      <div className={cn('cl-anim-linha-giz h-0.5 w-full', estilo.traco)} />
      <span
        className={cn(
          'absolute left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2',
          estilo.circulo,
        )}
      />
    </div>
  );
}
