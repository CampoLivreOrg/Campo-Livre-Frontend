'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useRouter } from 'next/navigation';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { Cartao } from '@/components/layout/cartao';
import { Button } from '@/components/ui/button';
import { useAdministracaoGlobalApi } from '@/contexts/administracao-global-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type {
  ResumoAdministrador,
  UsuarioInstitucional,
} from '@/types/api/administracao-global';

type Acao =
  | { tipo: 'conceder'; usuario: UsuarioInstitucional }
  | { tipo: 'desbloquear' | 'revogar'; usuario: ResumoAdministrador }
  | null;

function traduzirErroAdministradores(error: unknown, fallback: string): string {
  if (error instanceof ErroApi) {
    const mensagens: Record<string, string> = {
      IDENTIFICADOR_INVALIDO: 'Informe um e-mail válido para a busca.',
      DADOS_INVALIDOS:
        error.problem.erros?.[0]?.mensagem ??
        'Revise os dados informados e tente novamente.',
      CONTA_NAO_ATIVA:
        'A conta selecionada precisa estar ativa para concluir esta operação.',
      CONTA_JA_ADMINISTRADORA:
        'Esta conta já possui autoridade administrativa.',
      AUTOREVOGACAO_PROIBIDA:
        'Você não pode revogar a própria autoridade administrativa.',
      ULTIMO_ADMINISTRADOR:
        'Não é possível revogar o último administrador ativo do sistema.',
      NAO_ENCONTRADO: 'Conta não encontrada.',
    };
    const traduzida = mensagens[error.problem.codigo ?? ''];
    if (traduzida) return traduzida;
    if (error.problem.detail) return error.problem.detail;
  }
  return fallback;
}

export function TelaAdministradores() {
  const api = useAdministracaoGlobalApi();
  const { session, executarAutenticado, recarregarMinhaConta } = useSessao();
  const router = useRouter();
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);
  const [itens, setItens] = useState<ResumoAdministrador[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [filtros, setFiltros] = useState({ nome: '', email: '' });
  const [emailBusca, setEmailBusca] = useState('');
  const [usuario, setUsuario] = useState<UsuarioInstitucional | null>(null);
  const [buscaRealizada, setBuscaRealizada] = useState(false);
  const [acao, setAcao] = useState<Acao>(null);
  const [justificativa, setJustificativa] = useState('');
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const resposta = await executarAutenticado((token) =>
        api.listarAdministradores(token, {
          pagina,
          tamanho: 20,
          nome: filtros.nome || undefined,
          email: filtros.email || undefined,
        }),
      );
      setItens(resposta.itens);
      setTotalPaginas(Math.max(1, resposta.totalPaginas));
      setErro(null);
    } catch (error) {
      if (error instanceof ErroApi && error.problem.status === 403) {
        setItens([]);
        await recarregarMinhaConta();
        routerRef.current.replace('/minha-area');
        return;
      }
      setMensagem(null);
      setErro(
        traduzirErroAdministradores(
          error,
          'Não foi possível carregar os administradores.',
        ),
      );
    } finally {
      setCarregando(false);
    }
  }, [api, executarAutenticado, filtros, pagina, recarregarMinhaConta]);

  useEffect(() => {
    void Promise.resolve().then(carregar);
  }, [carregar]);

  async function buscar(event: FormEvent) {
    event.preventDefault();
    const emailNormalizado = emailBusca.trim().toLowerCase();
    if (!emailNormalizado) {
      setMensagem(null);
      setErro('Informe o e-mail da conta elegível.');
      return;
    }
    setBuscando(true);
    setErro(null);
    setMensagem(null);
    setUsuario(null);
    setBuscaRealizada(false);
    try {
      const paginaUsuarios = await executarAutenticado((token) =>
        api.buscarUsuarioPorEmail(emailNormalizado, token),
      );
      const encontrado = paginaUsuarios.itens[0] ?? null;
      setUsuario(encontrado);
      setBuscaRealizada(true);
      if (!encontrado) {
        setErro(
          'Nenhuma conta ativa e elegível encontrada para esse e-mail. Verifique se o endereço está correto e confirmado.',
        );
      }
    } catch (error) {
      setErro(
        traduzirErroAdministradores(
          error,
          'Não foi possível buscar a conta informada.',
        ),
      );
    } finally {
      setBuscando(false);
    }
  }

  async function confirmar() {
    if (!acao || processando) return;
    setProcessando(true);
    setErro(null);
    setMensagem(null);
    try {
      if (acao.tipo === 'conceder') {
        await executarAutenticado((token) =>
          api.concederAdministrador(acao.usuario.usuarioId, token),
        );
        setMensagem('Autoridade administrativa concedida.');
      } else if (acao.tipo === 'desbloquear') {
        const resposta = await executarAutenticado((token) =>
          api.desbloquearUsuario(acao.usuario.usuarioId, justificativa, token),
        );
        setMensagem(
          resposta.novoLoginNecessario
            ? 'Conta desbloqueada; um novo login será necessário.'
            : 'Conta desbloqueada.',
        );
      } else {
        await executarAutenticado((token) =>
          api.revogarAdministrador(
            acao.usuario.usuarioId,
            justificativa,
            token,
          ),
        );
        setMensagem('Autoridade administrativa revogada.');
        if (acao.usuario.usuarioId === session?.account.id) {
          await recarregarMinhaConta();
          router.replace('/minha-area');
          return;
        }
      }
      setAcao(null);
      setJustificativa('');
      setUsuario(null);
      setBuscaRealizada(false);
      await carregar();
    } catch (error) {
      setMensagem(null);
      setErro(
        traduzirErroAdministradores(
          error,
          'Não foi possível concluir a operação administrativa.',
        ),
      );
    } finally {
      setProcessando(false);
    }
  }

  function limparFiltros() {
    setNome('');
    setEmail('');
    setPagina(1);
    setErro(null);
    setFiltros({ nome: '', email: '' });
  }

  const temFiltrosAtivos = Boolean(filtros.nome || filtros.email);

  return (
    <div className="space-y-8">
      <CabecalhoPagina
        title="Administradores"
        subtitle="Autoridade global explícita"
      />
      <form
        className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          const emailNormalizado = email.trim().toLowerCase();
          if (
            emailNormalizado &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)
          ) {
            setMensagem(null);
            setErro('Informe um e-mail completo para filtrar por e-mail.');
            return;
          }
          setErro(null);
          setPagina(1);
          setFiltros({ nome: nome.trim(), email: emailNormalizado });
        }}
      >
        <label className="text-sm">
          Nome do administrador
          <input
            className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
            placeholder="Filtrar por nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </label>
        <label className="text-sm">
          E-mail do administrador
          <input
            type="email"
            className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
            placeholder="admin@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={carregando}>
          Aplicar filtros
        </Button>
        <Button
          type="button"
          variant="campoOutline"
          disabled={carregando || (!nome && !email && !temFiltrosAtivos)}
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

      {carregando ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando administradores...
        </p>
      ) : itens.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-5 text-sm text-muted-foreground">
          {temFiltrosAtivos
            ? 'Nenhum administrador encontrado para os filtros informados.'
            : 'Nenhum administrador cadastrado.'}
        </p>
      ) : (
        <div className="space-y-3">
          {itens.map((admin) => (
            <Cartao
              key={admin.usuarioId}
              className="flex flex-wrap items-center gap-3"
            >
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg font-semibold">
                  {admin.nome}
                </h2>
                <p className="text-sm text-muted-foreground">{admin.email}</p>
                <p
                  className={
                    admin.status === 'BLOQUEADA'
                      ? 'mt-1 text-xs font-semibold text-destructive uppercase'
                      : 'mt-1 text-xs font-semibold text-green-dark uppercase'
                  }
                >
                  {admin.status === 'BLOQUEADA' ? 'Bloqueada' : 'Ativa'}
                </p>
              </div>
              {admin.status === 'BLOQUEADA' ? (
                <Button
                  aria-label={`Desbloquear ${admin.nome}`}
                  disabled={processando}
                  onClick={() => {
                    setErro(null);
                    setJustificativa('');
                    setAcao({ tipo: 'desbloquear', usuario: admin });
                  }}
                >
                  Desbloquear
                </Button>
              ) : null}
              {admin.usuarioId !== session?.account.id ? (
                <Button
                  tone="danger"
                  aria-label={`Revogar administração de ${admin.nome}`}
                  disabled={processando}
                  onClick={() => {
                    setErro(null);
                    setJustificativa('');
                    setAcao({ tipo: 'revogar', usuario: admin });
                  }}
                >
                  Revogar
                </Button>
              ) : null}
            </Cartao>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Button
          variant="campoOutline"
          disabled={carregando || pagina <= 1}
          onClick={() => setPagina((p) => p - 1)}
        >
          Página anterior
        </Button>
        <Button
          variant="campoOutline"
          disabled={carregando || pagina >= totalPaginas}
          onClick={() => setPagina((p) => p + 1)}
        >
          Próxima página
        </Button>
      </div>

      <section className="border-t pt-6">
        <h2 className="font-display text-xl font-semibold">
          Conceder administração
        </h2>
        <form
          className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={buscar}
        >
          <label className="flex-1 text-sm">
            E-mail da conta elegível
            <input
              type="email"
              required
              placeholder="usuario@exemplo.com"
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={emailBusca}
              onChange={(e) => setEmailBusca(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={buscando}>
            {buscando ? 'Buscando…' : 'Buscar conta'}
          </Button>
        </form>
        {usuario ? (
          <div className="mt-4 border-y py-4">
            <strong>{usuario.nome}</strong>
            <p className="text-sm text-muted-foreground">
              @{usuario.nomeUsuario}
            </p>
            <Button
              className="mt-3"
              disabled={processando}
              onClick={() => {
                setErro(null);
                setAcao({ tipo: 'conceder', usuario });
              }}
            >
              Conceder administração
            </Button>
          </div>
        ) : buscaRealizada && !erro ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nenhuma conta encontrada.
          </p>
        ) : null}
      </section>

      {acao ? (
        <section className="border-y py-5">
          <h2 className="font-display text-xl font-semibold">
            {acao.tipo === 'conceder'
              ? 'Confirmar concessão'
              : acao.tipo === 'desbloquear'
                ? 'Confirmar desbloqueio'
                : 'Confirmar revogação'}
          </h2>
          {acao.tipo !== 'conceder' ? (
            <label className="mt-3 block text-sm">
              {acao.tipo === 'desbloquear'
                ? 'Justificativa do desbloqueio'
                : 'Justificativa da revogação'}
              <textarea
                className="mt-1 min-h-24 w-full rounded-md border border-input bg-background p-3"
                value={justificativa}
                onChange={(e) => setJustificativa(e.target.value)}
              />
            </label>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-3">
            <Button
              disabled={
                processando ||
                (acao.tipo !== 'conceder' && !justificativa.trim())
              }
              onClick={() => void confirmar()}
            >
              {processando
                ? 'Processando…'
                : acao.tipo === 'conceder'
                  ? 'Confirmar concessão'
                  : acao.tipo === 'desbloquear'
                    ? 'Confirmar desbloqueio'
                    : 'Confirmar revogação'}
            </Button>
            <Button
              type="button"
              variant="campoOutline"
              disabled={processando}
              onClick={() => {
                setAcao(null);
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
