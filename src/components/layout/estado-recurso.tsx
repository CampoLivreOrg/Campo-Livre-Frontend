'use client';

import { AlertCircle, Inbox } from 'lucide-react';

import { CarregandoCampo } from '@/components/ui/animacoes-futebol';

type EstadoRecursoProps =
  | {
      kind: 'empty' | 'error';
      title: string;
      description: string;
    }
  | {
      kind: 'loading' | 'carregando';
      title?: string;
      description?: string;
      compacto?: boolean;
    };

export function EstadoRecurso(props: EstadoRecursoProps) {
  if (props.kind === 'loading' || props.kind === 'carregando') {
    return (
      <div className="rounded-md border border-dashed border-border bg-card">
        <CarregandoCampo
          mensagem={props.title ?? 'Carregando...'}
          {...(props.description !== undefined
            ? { descricao: props.description }
            : {})}
          {...(props.compacto !== undefined
            ? { compacto: props.compacto }
            : {})}
          className="border-0 bg-transparent"
        />
      </div>
    );
  }

  const Icon = props.kind === 'error' ? AlertCircle : Inbox;
  const animacao =
    props.kind === 'error' ? 'cl-alerta-entrada' : 'cl-anim-entrada';

  return (
    <div
      className={`${animacao} rounded-md border border-dashed border-border bg-card px-6 py-10 text-center`}
      role={props.kind === 'error' ? 'alert' : 'status'}
    >
      <Icon
        className="mx-auto h-8 w-8 text-muted-foreground"
        aria-hidden="true"
      />
      <h2 className="mt-3 font-display text-lg font-semibold">{props.title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        {props.description}
      </p>
    </div>
  );
}
