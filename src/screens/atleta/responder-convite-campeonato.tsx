'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type { AceiteConviteCampeonato } from '@/types/api/campeonatos';

type Acao = 'ACEITAR' | 'RECUSAR';

function mensagemErro(error: unknown): string {
  if (!(error instanceof ErroApi)) {
    return 'Não foi possível responder ao convite de campeonato. Tente novamente.';
  }
  if (error.problem.status === 403) {
    return 'Apenas o capitão ativo do time convidado pode responder a este convite.';
  }
  if (error.problem.status === 404) {
    return 'Convite não encontrado ou inválido.';
  }
  if (error.problem.status === 410) {
    return 'O prazo deste convite expirou e ele não pode mais ser respondido.';
  }
  if (error.problem.status === 409) {
    return 'Este convite já foi respondido ou o campeonato encerrou o período de inscrições.';
  }
  if (
    error.problem.detail &&
    !/^[A-Z0-9_]+$/.test(error.problem.detail.trim())
  ) {
    return error.problem.detail;
  }
  return 'Não foi possível responder ao convite de campeonato.';
}

export function TelaResponderConviteCampeonato() {
  const { token } = useParams<{ token: string }>();
  const api = useCampeonatosApi();
  const { executarAutenticado } = useSessao();
  const [acao, setAcao] = useState<Acao>('ACEITAR');
  const [dialogAberto, setDialogAberto] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState('');
  const [jaEncerrado, setJaEncerrado] = useState(false);
  const [aceite, setAceite] = useState<AceiteConviteCampeonato | null>(null);
  const [recusado, setRecusado] = useState(false);

  async function confirmar() {
    if (!dialogAberto) return;
    setProcessando(true);
    setErro('');
    try {
      if (acao === 'ACEITAR') {
        const resposta = await executarAutenticado((accessToken) =>
          api.aceitarConviteCampeonato(token, accessToken),
        );
        setAceite(resposta);
      } else {
        await executarAutenticado((accessToken) =>
          api.recusarConviteCampeonato(token, accessToken),
        );
        setRecusado(true);
      }
      setDialogAberto(false);
    } catch (error) {
      setErro(mensagemErro(error));
      if (
        error instanceof ErroApi &&
        (error.problem.status === 409 || error.problem.status === 410)
      ) {
        setJaEncerrado(true);
      }
      setDialogAberto(false);
    } finally {
      setProcessando(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-8 sm:px-6 lg:px-8">
      <CabecalhoPagina
        title="Convite para campeonato"
        subtitle="Confirme ou recuse a participação do seu time na competição"
      />

      <section className="max-w-2xl border-t-2 border-green-dark bg-card p-5 sm:p-6">
        {aceite ? (
          <div className="space-y-4">
            <p role="status" className="font-semibold text-green-dark">
              Participação confirmada no campeonato (ordem de inscrição nº{' '}
              {aceite.ordemInscricao}).
            </p>
            <p className="text-sm text-muted-foreground">
              Agora você pode definir os atletas do seu time que participarão
              deste campeonato enquanto as inscrições estiverem abertas.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="campo">
                <Link
                  href={`/atleta/time/${aceite.timeId}#campeonatos-do-time`}
                >
                  Definir elenco do campeonato
                </Link>
              </Button>
              <Button asChild variant="campoOutline">
                <Link href="/atleta/campeonatos">Meus campeonatos</Link>
              </Button>
              <Button asChild variant="campoOutline">
                <Link href="/atleta/time/buscar">Ver times e convites</Link>
              </Button>
            </div>
          </div>
        ) : recusado ? (
          <div className="space-y-4">
            <p role="status" className="font-semibold text-green-dark">
              Convite de campeonato recusado.
            </p>
            <Button asChild variant="campoOutline">
              <Link href="/atleta/time/buscar">
                Voltar para times e convites
              </Link>
            </Button>
          </div>
        ) : jaEncerrado ? (
          <div className="space-y-4">
            <p role="alert" className="text-sm font-medium text-danger">
              {erro}
            </p>
            <p className="text-sm text-muted-foreground">
              Se você já aceitou este convite anteriormente, gerencie o elenco
              pelo painel do seu time ou em Meus campeonatos.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="campo">
                <Link href="/atleta/campeonatos">Abrir meus campeonatos</Link>
              </Button>
              <Button asChild variant="campoOutline">
                <Link href="/atleta/time/buscar">Ver times e convites</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Esta resposta é exclusiva para o capitão ativo do time convidado.
              Ao aceitar, o time será inscrito no campeonato com status ativo.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="campo"
                disabled={processando}
                onClick={() => {
                  setAcao('ACEITAR');
                  setDialogAberto(true);
                }}
              >
                Aceitar convite
              </Button>
              <Button
                type="button"
                variant="campoOutline"
                disabled={processando}
                onClick={() => {
                  setAcao('RECUSAR');
                  setDialogAberto(true);
                }}
              >
                Recusar convite
              </Button>
            </div>
          </div>
        )}

        {erro && !jaEncerrado ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {erro}
          </p>
        ) : null}
      </section>

      <Dialog
        open={dialogAberto}
        onOpenChange={(open) => !open && setDialogAberto(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {acao === 'ACEITAR'
                ? 'Confirmar inscrição no campeonato'
                : 'Confirmar recusa do convite'}
            </DialogTitle>
            <DialogDescription>
              {acao === 'ACEITAR'
                ? 'Ao confirmar, seu time será inscrito oficialmente neste campeonato.'
                : 'Ao recusar, o convite será encerrado e o time não será inscrito.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="campoOutline"
              disabled={processando}
              onClick={() => setDialogAberto(false)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="campo"
              disabled={processando}
              onClick={() => void confirmar()}
            >
              {processando
                ? 'Processando...'
                : acao === 'ACEITAR'
                  ? 'Confirmar aceite'
                  : 'Confirmar recusa'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
