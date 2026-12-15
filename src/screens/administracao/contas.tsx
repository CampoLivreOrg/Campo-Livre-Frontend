'use client';

import { useState, type FormEvent } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { Button } from '@/components/ui/button';
import { useAdministracaoGlobalApi } from '@/contexts/administracao-global-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type {
  CategoriaBloqueio,
  UsuarioInstitucional,
} from '@/types/api/administracao-global';

type ModoAcao = 'bloquear' | 'desbloquear' | null;

const ROTULOS_STATUS_CONTA: Record<string, string> = {
  ATIVA: 'Ativa',
  BLOQUEADA: 'Bloqueada',
  DESATIVADA: 'Desativada',
  PENDENTE_CONFIRMACAO: 'Pendente de confirmação',
  AGUARDANDO_CONSENTIMENTO: 'Aguardando consentimento',
};

function traduzirErroContas(error: unknown, fallback: string): string {
  if (error instanceof ErroApi) {
    const mensagens: Record<string, string> = {
      IDENTIFICADOR_INVALIDO: 'Informe um endereço de e-mail válido.',
      DADOS_INVALIDOS:
        error.problem.erros?.[0]?.mensagem ??
        'Revise os dados informados e tente novamente.',
      AUTOBLOQUEIO_PROIBIDO:
        'O administrador não pode bloquear a própria conta.',
      CONTA_JA_BLOQUEADA: 'Esta conta já está bloqueada.',
      CONTA_NAO_BLOQUEADA: 'Esta conta não está bloqueada.',
      CONTA_NAO_ATIVA: 'Esta conta não está ativa para bloqueio.',
      NAO_ENCONTRADO: 'Nenhuma conta encontrada para esse e-mail.',
    };
    const traduzida = mensagens[error.problem.codigo ?? ''];
    if (traduzida) return traduzida;
    if (error.problem.detail) return error.problem.detail;
  }
  return fallback;
}

export function TelaContasAdministracao() {
  const api = useAdministracaoGlobalApi();
  const { session, executarAutenticado } = useSessao();
  const [email, setEmail] = useState('');
  const [usuario, setUsuario] = useState<UsuarioInstitucional | null>(null);
  const [modoAcao, setModoAcao] = useState<ModoAcao>(null);
  const [categoria, setCategoria] = useState<CategoriaBloqueio>('SEGURANCA');
  const [motivo, setMotivo] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function buscar(event: FormEvent) {
    event.preventDefault();
    const emailNormalizado = email.trim().toLowerCase();
    if (!emailNormalizado) {
      setMensagem(null);
      setErro('Informe o e-mail exato da conta.');
      return;
    }
    setBuscando(true);
    setMensagem(null);
    setErro(null);
    setModoAcao(null);
    setUsuario(null);
    try {
      const resposta = await executarAutenticado((token) =>
        api.buscarUsuarioPorEmail(emailNormalizado, token, {
          incluirBloqueadas: true,
        }),
      );
      const encontrado = resposta.itens[0] ?? null;
      setUsuario(encontrado);
      if (!encontrado) {
        setMensagem('Nenhuma conta encontrada.');
      }
    } catch (error) {
      setErro(
        traduzirErroContas(error, 'Não foi possível buscar a conta informada.'),
      );
    } finally {
      setBuscando(false);
    }
  }

  async function bloquear() {
    if (
      !usuario ||
      usuario.usuarioId === session?.account.id ||
      !motivo.trim() ||
      processando
    ) {
      return;
    }
    setProcessando(true);
    setErro(null);
    setMensagem(null);
    try {
      await executarAutenticado((token) =>
        api.bloquearUsuario(
          usuario.usuarioId,
          { categoria, motivo: motivo.trim() },
          token,
        ),
      );
      setUsuario({ ...usuario, status: 'BLOQUEADA' });
      setMensagem('Conta bloqueada e sessões revogadas.');
      setModoAcao(null);
      setMotivo('');
    } catch (error) {
      setErro(
        traduzirErroContas(error, 'Não foi possível bloquear a conta agora.'),
      );
    } finally {
      setProcessando(false);
    }
  }

  async function desbloquear() {
    if (!usuario || !justificativa.trim() || processando) return;
    setProcessando(true);
    setErro(null);
    setMensagem(null);
    try {
      const resposta = await executarAutenticado((token) =>
        api.desbloquearUsuario(usuario.usuarioId, justificativa.trim(), token),
      );
      setUsuario({ ...usuario, status: 'ATIVA' });
      setMensagem(
        resposta.novoLoginNecessario
          ? 'Conta desbloqueada; um novo login será necessário.'
          : 'Conta desbloqueada.',
      );
      setModoAcao(null);
      setJustificativa('');
    } catch (error) {
      setErro(
        traduzirErroContas(
          error,
          'Não foi possível desbloquear a conta agora.',
        ),
      );
    } finally {
      setProcessando(false);
    }
  }

  function limparFiltros() {
    setEmail('');
    setUsuario(null);
    setModoAcao(null);
    setMotivo('');
    setJustificativa('');
    setMensagem(null);
    setErro(null);
  }

  const statusUsuario = usuario?.status ?? 'ATIVA';
  const contaBloqueada = statusUsuario === 'BLOQUEADA';

  return (
    <div className="space-y-8">
      <CabecalhoPagina
        title="Contas"
        subtitle="Bloqueio e desbloqueio administrativo de contas"
      />
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={buscar}
      >
        <label className="flex-1 text-sm">
          E-mail exato da conta
          <input
            type="email"
            required
            placeholder="usuario@exemplo.com"
            className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <Button type="submit" disabled={buscando}>
          {buscando ? 'Buscando…' : 'Buscar conta'}
        </Button>
        <Button
          type="button"
          variant="campoOutline"
          disabled={buscando || (!email && !usuario && !mensagem && !erro)}
          onClick={limparFiltros}
        >
          Limpar filtros
        </Button>
      </form>

      {erro ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {erro}
        </p>
      ) : null}

      {mensagem ? (
        <p
          role="status"
          className="rounded-md border border-green-dark/30 bg-green-pale px-4 py-3 text-sm font-medium text-green-dark"
        >
          {mensagem}
        </p>
      ) : null}

      {usuario ? (
        <section className="border-y py-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-xl font-semibold">
              {usuario.nome}
            </h2>
            <span
              className={
                contaBloqueada
                  ? 'rounded-sm border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive uppercase'
                  : 'rounded-sm border border-green-dark/30 bg-green-pale px-2.5 py-0.5 text-xs font-semibold text-green-dark uppercase'
              }
            >
              {ROTULOS_STATUS_CONTA[statusUsuario] ?? statusUsuario}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            @{usuario.nomeUsuario}
          </p>

          {contaBloqueada ? (
            <Button
              className="mt-3"
              variant="campo"
              disabled={processando}
              onClick={() => {
                setErro(null);
                setModoAcao('desbloquear');
              }}
            >
              Desbloquear conta
            </Button>
          ) : usuario.usuarioId === session?.account.id ? (
            <p role="alert" className="mt-3 text-sm text-danger">
              O administrador não pode bloquear a própria conta.
            </p>
          ) : (
            <Button
              className="mt-3"
              tone="danger"
              disabled={processando}
              onClick={() => {
                setErro(null);
                setModoAcao('bloquear');
              }}
            >
              Bloquear conta
            </Button>
          )}
        </section>
      ) : null}

      {modoAcao === 'bloquear' ? (
        <section className="border-y py-5">
          <h2 className="font-display text-xl font-semibold">
            Confirmar bloqueio
          </h2>
          <label className="mt-3 block text-sm">
            Categoria do bloqueio
            <select
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={categoria}
              onChange={(event) =>
                setCategoria(event.target.value as CategoriaBloqueio)
              }
            >
              <option value="SEGURANCA">Segurança</option>
              <option value="FRAUDE">Fraude</option>
              <option value="VIOLACAO_TERMOS">Violação dos termos</option>
              <option value="OUTRO">Outro</option>
            </select>
          </label>
          <label className="mt-3 block text-sm">
            Motivo do bloqueio
            <textarea
              className="mt-1 min-h-24 w-full rounded-md border border-input bg-background p-3"
              value={motivo}
              onChange={(event) => setMotivo(event.target.value)}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button
              tone="danger"
              disabled={!motivo.trim() || processando}
              onClick={() => void bloquear()}
            >
              {processando ? 'Bloqueando…' : 'Confirmar bloqueio'}
            </Button>
            <Button
              type="button"
              variant="campoOutline"
              disabled={processando}
              onClick={() => {
                setModoAcao(null);
                setMotivo('');
                setErro(null);
              }}
            >
              Cancelar
            </Button>
          </div>
        </section>
      ) : null}

      {modoAcao === 'desbloquear' ? (
        <section className="border-y py-5">
          <h2 className="font-display text-xl font-semibold">
            Confirmar desbloqueio
          </h2>
          <label className="mt-3 block text-sm">
            Justificativa do desbloqueio
            <textarea
              className="mt-1 min-h-24 w-full rounded-md border border-input bg-background p-3"
              value={justificativa}
              onChange={(event) => setJustificativa(event.target.value)}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button
              variant="campo"
              disabled={!justificativa.trim() || processando}
              onClick={() => void desbloquear()}
            >
              {processando ? 'Desbloqueando…' : 'Confirmar desbloqueio'}
            </Button>
            <Button
              type="button"
              variant="campoOutline"
              disabled={processando}
              onClick={() => {
                setModoAcao(null);
                setJustificativa('');
                setErro(null);
              }}
            >
              Cancelar
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
