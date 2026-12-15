'use client';

import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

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
import { useTimesApi } from '@/contexts/times-api';
import { useSessao } from '@/hooks/use-sessao';
import type {
  AtletaParaConvite,
  ConviteTimeEnviado,
  ConviteTimeEnviadoPendente,
} from '@/types/api/times';

function novaChave(): string {
  return crypto.randomUUID();
}

type AlvoCancelamento =
  | { tipo: 'atual'; conviteId: string; nome?: string | undefined }
  | { tipo: 'pendente'; item: ConviteTimeEnviadoPendente };

export function GerenciarConvitesTime({ timeId }: { timeId: string }) {
  const api = useTimesApi();
  const { executarAutenticado } = useSessao();
  const [email, setEmail] = useState('');
  const [atleta, setAtleta] = useState<AtletaParaConvite | null>(null);
  const [convite, setConvite] = useState<ConviteTimeEnviado | null>(null);
  const [convitesPendentes, setConvitesPendentes] = useState<
    ConviteTimeEnviadoPendente[]
  >([]);
  const [linksPorConvite, setLinksPorConvite] = useState<
    Record<string, string>
  >({});
  const [copiadoId, setCopiadoId] = useState<string | null>(null);
  const [alvoCancelamento, setAlvoCancelamento] =
    useState<AlvoCancelamento | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [sucesso, setSucesso] = useState('');
  const [erro, setErro] = useState('');
  const chaveEnvio = useRef<string | null>(null);
  const chaveReenvio = useRef<string | null>(null);
  const chavesReenvioPendentes = useRef(new Map<string, string>());

  const recarregarPendentes = useCallback(async () => {
    try {
      const pagina = await executarAutenticado((accessToken) =>
        api.listarConvitesEnviados(timeId, accessToken, 1, 20),
      );
      setConvitesPendentes(pagina.itens);
    } catch {
      // mantém estado atual em caso de erro de atualização secundária
    }
  }, [api, executarAutenticado, timeId]);

  useEffect(() => {
    let ativo = true;
    void executarAutenticado((accessToken) =>
      api.listarConvitesEnviados(timeId, accessToken, 1, 20),
    ).then(
      (pagina) => {
        if (ativo) setConvitesPendentes(pagina.itens);
      },
      () => {
        if (ativo) setErro('Não foi possível carregar os convites pendentes.');
      },
    );
    return () => {
      ativo = false;
    };
  }, [api, executarAutenticado, timeId]);

  async function copiarLink(chaveFeedback: string, link: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
      }
      setCopiadoId(chaveFeedback);
      window.setTimeout(() => {
        setCopiadoId((atual) => (atual === chaveFeedback ? null : atual));
      }, 2500);
    } catch {
      setErro('Não foi possível copiar o link. Copie diretamente do campo.');
    }
  }

  async function buscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOcupado(true);
    setErro('');
    setSucesso('');
    setAtleta(null);
    setConvite(null);
    chaveEnvio.current = null;
    try {
      const resultado = await executarAutenticado((accessToken) =>
        api.buscarAtletaParaConvite(email.trim(), accessToken),
      );
      setAtleta(resultado);
    } catch {
      setErro('Nenhuma conta ativa foi encontrada para esse e-mail.');
    } finally {
      setOcupado(false);
    }
  }

  async function enviar() {
    if (!atleta) return;
    chaveEnvio.current ??= novaChave();
    setOcupado(true);
    setErro('');
    setSucesso('');
    try {
      const resultado = await executarAutenticado((accessToken) =>
        api.enviarConvite(
          timeId,
          accessToken,
          atleta.usuarioId,
          chaveEnvio.current!,
        ),
      );
      setConvite(resultado);
      setLinksPorConvite((atuais) => ({
        ...atuais,
        [resultado.id]: resultado.linkCompartilhavel,
      }));
      chaveEnvio.current = null;
      setSucesso('Convite enviado.');
      void recarregarPendentes();
    } catch {
      setErro('Não foi possível enviar o convite.');
    } finally {
      setOcupado(false);
    }
  }

  async function reenviar() {
    if (!convite) return;
    chaveReenvio.current ??= novaChave();
    setOcupado(true);
    setErro('');
    setSucesso('');
    try {
      const resultado = await executarAutenticado((accessToken) =>
        api.reenviarConvite(
          timeId,
          convite.id,
          accessToken,
          chaveReenvio.current!,
        ),
      );
      setConvite((atual) =>
        atual
          ? {
              ...atual,
              linkCompartilhavel: resultado.linkCompartilhavel,
              expiraEm: resultado.expiraEm,
              emailEnvioAceito: resultado.emailEnvioAceito,
            }
          : atual,
      );
      setLinksPorConvite((atuais) => ({
        ...atuais,
        [convite.id]: resultado.linkCompartilhavel,
      }));
      chaveReenvio.current = null;
      setSucesso('Convite reenviado e token rotacionado.');
      void recarregarPendentes();
    } catch {
      setErro('Não foi possível reenviar o convite.');
    } finally {
      setOcupado(false);
    }
  }

  async function reenviarPendente(item: ConviteTimeEnviadoPendente) {
    const chave =
      chavesReenvioPendentes.current.get(item.conviteId) ?? novaChave();
    chavesReenvioPendentes.current.set(item.conviteId, chave);
    setOcupado(true);
    setErro('');
    setSucesso('');
    try {
      const resposta = await executarAutenticado((accessToken) =>
        api.reenviarConvite(timeId, item.conviteId, accessToken, chave),
      );
      chavesReenvioPendentes.current.delete(item.conviteId);
      setConvitesPendentes((atuais) =>
        atuais.map((atual) =>
          atual.conviteId === item.conviteId
            ? { ...atual, expiraEm: resposta.expiraEm }
            : atual,
        ),
      );
      setLinksPorConvite((atuais) => ({
        ...atuais,
        [item.conviteId]: resposta.linkCompartilhavel,
      }));
      setSucesso('Convite reenviado com novo link compartilhável.');
    } catch {
      setErro('Não foi possível reenviar o convite.');
    } finally {
      setOcupado(false);
    }
  }

  async function confirmarCancelamento() {
    if (!alvoCancelamento) return;
    setOcupado(true);
    setErro('');
    setSucesso('');
    const conviteId =
      alvoCancelamento.tipo === 'atual'
        ? alvoCancelamento.conviteId
        : alvoCancelamento.item.conviteId;

    try {
      await executarAutenticado((accessToken) =>
        api.cancelarConvite(timeId, conviteId, accessToken),
      );
      setConvitesPendentes((atuais) =>
        atuais.filter((atual) => atual.conviteId !== conviteId),
      );
      if (convite?.id === conviteId) {
        setConvite(null);
      }
      setAlvoCancelamento(null);
      setSucesso('Convite cancelado.');
      void recarregarPendentes();
    } catch {
      setAlvoCancelamento(null);
      setErro('Não foi possível cancelar o convite.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="mt-6" aria-labelledby="convites-time-title">
      <CartaoFormulario>
        <div>
          <h2
            id="convites-time-title"
            className="font-display text-xl font-bold"
          >
            Convidar atleta
          </h2>
          <p className="text-sm text-muted-foreground">
            A busca é exata por e-mail e retorna somente dados minimizados.
          </p>
        </div>

        <form onSubmit={buscar} className="space-y-3">
          <CampoFormulario label="E-mail do atleta" htmlFor="email-atleta">
            <Input
              id="email-atleta"
              type="email"
              value={email}
              placeholder="atleta@exemplo.com"
              onChange={(event) => {
                setEmail(event.target.value);
                setErro('');
              }}
              required
            />
          </CampoFormulario>
          <Button type="submit" variant="campoOutline" disabled={ocupado}>
            Buscar atleta
          </Button>
        </form>

        {atleta ? (
          <div className="border-l-2 border-accent pl-3 text-sm">
            <p className="font-semibold">{atleta.nome}</p>
            <p>@{atleta.nomeUsuario}</p>
            <p>
              {atleta.municipio.nome}/{atleta.municipio.uf} ·{' '}
              {atleta.emailMascarado}
            </p>
            {!convite ? (
              <Button
                type="button"
                variant="campo"
                className="mt-3"
                disabled={ocupado}
                onClick={() => void enviar()}
              >
                Enviar convite
              </Button>
            ) : null}
          </div>
        ) : null}

        {convite ? (
          <div className="space-y-3 rounded-md border border-border p-3 text-sm">
            <p className="font-semibold">Convite enviado</p>
            <p>
              Expira em {new Date(convite.expiraEm).toLocaleString('pt-BR')}
            </p>
            <CampoFormulario label="Link compartilhável" htmlFor="link-convite">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="link-convite"
                  value={convite.linkCompartilhavel}
                  readOnly
                />
                <Button
                  type="button"
                  variant="campoOutline"
                  onClick={() =>
                    void copiarLink(convite.id, convite.linkCompartilhavel)
                  }
                >
                  {copiadoId === convite.id ? 'Link copiado!' : 'Copiar link'}
                </Button>
              </div>
            </CampoFormulario>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="campoOutline"
                disabled={ocupado}
                onClick={() => void reenviar()}
              >
                Reenviar convite
              </Button>
              <Button
                type="button"
                variant="campoOutline"
                disabled={ocupado}
                onClick={() =>
                  setAlvoCancelamento({
                    tipo: 'atual',
                    conviteId: convite.id,
                    nome: atleta?.nome,
                  })
                }
              >
                Cancelar convite
              </Button>
            </div>
          </div>
        ) : null}

        {convitesPendentes.length > 0 ? (
          <div className="space-y-3 border-t border-border pt-4">
            <h3 className="font-display text-lg font-bold">
              Convites pendentes
            </h3>
            {convitesPendentes.map((item) => {
              const linkGerado = linksPorConvite[item.conviteId];
              return (
                <article
                  key={item.conviteId}
                  className="space-y-2 border-l-2 border-accent pl-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">{item.destinatario.nome}</p>
                    <p>@{item.destinatario.nomeUsuario}</p>
                    <p>{item.destinatario.emailMascarado}</p>
                    <p>
                      Expira em{' '}
                      {new Date(item.expiraEm).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  {linkGerado ? (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        aria-label={`Link do convite para ${item.destinatario.nome}`}
                        value={linkGerado}
                        readOnly
                      />
                      <Button
                        type="button"
                        variant="campoOutline"
                        onClick={() =>
                          void copiarLink(item.conviteId, linkGerado)
                        }
                      >
                        {copiadoId === item.conviteId
                          ? 'Link copiado!'
                          : 'Copiar link'}
                      </Button>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    {item.acoesPermitidas.includes('REENVIAR') ? (
                      <Button
                        type="button"
                        variant="campoOutline"
                        disabled={ocupado}
                        onClick={() => void reenviarPendente(item)}
                      >
                        Reenviar convite para {item.destinatario.nome}
                      </Button>
                    ) : null}
                    {item.acoesPermitidas.includes('CANCELAR') ? (
                      <Button
                        type="button"
                        variant="campoOutline"
                        disabled={ocupado}
                        onClick={() =>
                          setAlvoCancelamento({ tipo: 'pendente', item })
                        }
                      >
                        Cancelar convite para {item.destinatario.nome}
                      </Button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}

        {sucesso ? (
          <p role="status" className="text-sm font-semibold text-green-dark">
            {sucesso}
          </p>
        ) : null}

        {erro ? (
          <p role="alert" className="text-sm text-danger">
            {erro}
          </p>
        ) : null}
      </CartaoFormulario>

      <Dialog
        open={Boolean(alvoCancelamento)}
        onOpenChange={(open) => !open && setAlvoCancelamento(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar convite</DialogTitle>
            <DialogDescription>
              Ao cancelar este convite
              {alvoCancelamento?.tipo === 'pendente'
                ? ` para ${alvoCancelamento.item.destinatario.nome}`
                : alvoCancelamento?.nome
                  ? ` para ${alvoCancelamento.nome}`
                  : ''}
              , o link atual deixará de funcionar imediatamente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="campoOutline"
              disabled={ocupado}
              onClick={() => setAlvoCancelamento(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="campo"
              disabled={ocupado}
              onClick={() => void confirmarCancelamento()}
            >
              {ocupado ? 'Cancelando...' : 'Confirmar cancelamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
