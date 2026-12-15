'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Button } from '@/components/ui/button';
import { useCamposApi } from '@/contexts/campos-api';
import { useGestaoCamposApi } from '@/contexts/gestao-campos-api';
import { usePrefeiturasApi } from '@/contexts/prefeituras-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type {
  CampoDetalhado,
  StatusOperacionalCampo,
} from '@/types/api/campos';

function traduzirErroCampo(error: unknown, fallback: string): string {
  if (error instanceof ErroApi) {
    const mensagens: Record<string, string> = {
      PARTIDA_BLOQUEANTE_ASSOCIADA:
        'Não é possível alterar o estado operacional porque há partida agendada ou em andamento associada a este campo.',
      PREFEITURA_INATIVA:
        'A Prefeitura responsável por este campo não está ativa.',
      NAO_AUTORIZADO:
        'Somente o responsável pela prefeitura pode alterar campos.',
      DADOS_INVALIDOS:
        error.problem.erros?.[0]?.mensagem ??
        'Revise os dados informados e tente novamente.',
    };
    const traduzida = mensagens[error.problem.codigo ?? ''];
    if (traduzida) return traduzida;
    if (error.problem.detail) return error.problem.detail;
  }
  return fallback;
}

export function TelaGerenciarCampo() {
  const { id } = useParams<{ id: string }>();
  const camposApi = useCamposApi();
  const gestaoApi = useGestaoCamposApi();
  const prefeiturasApi = usePrefeiturasApi();
  const { executarAutenticado } = useSessao();
  const [campo, setCampo] = useState<CampoDetalhado | null>(null);
  const [erro, setErro] = useState(false);
  const [podeEditar, setPodeEditar] = useState(true);
  const [nome, setNome] = useState('');
  const [endereco, setEndereco] = useState('');
  const [descricao, setDescricao] = useState('');
  const [estadoDestino, setEstadoDestino] =
    useState<StatusOperacionalCampo>('ATIVO');
  const [motivo, setMotivo] = useState('');
  const [confirmacao, setConfirmacao] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erroOperacao, setErroOperacao] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const atual = await camposApi.consultarCampo(id);
      setCampo(atual);
      setNome(atual.nome);
      setEndereco(atual.endereco);
      setDescricao(atual.descricao ?? '');
      setEstadoDestino(atual.statusOperacional);
      setErro(false);

      if (typeof prefeiturasApi?.listarMinhasPrefeituras === 'function') {
        try {
          const paginaPrefeituras = await executarAutenticado((accessToken) =>
            prefeiturasApi.listarMinhasPrefeituras(accessToken, 1, 100),
          );
          const vinculo = paginaPrefeituras.itens.find(
            (item) => item.prefeitura.municipio.id === atual.municipio.id,
          );
          if (vinculo) {
            setPodeEditar(
              vinculo.papel === 'RESPONSAVEL' &&
                vinculo.prefeitura.status === 'ATIVA',
            );
          } else if (paginaPrefeituras.itens.length > 0) {
            setPodeEditar(
              paginaPrefeituras.itens.some(
                (item) =>
                  item.papel === 'RESPONSAVEL' &&
                  item.prefeitura.status === 'ATIVA',
              ),
            );
          }
        } catch {
          // Mantém o backend como fonte de verdade caso a consulta de vínculos falhe.
        }
      }
    } catch {
      setErro(true);
    }
  }, [camposApi, executarAutenticado, id, prefeiturasApi]);

  useEffect(() => {
    void Promise.resolve().then(carregar);
  }, [carregar]);

  async function salvar(event: FormEvent) {
    event.preventDefault();
    if (!podeEditar || processando) return;
    setProcessando(true);
    setMensagem(null);
    setErroOperacao(null);
    try {
      await executarAutenticado((accessToken) =>
        gestaoApi.atualizarCampo(id, accessToken, {
          nome: nome.trim(),
          endereco: endereco.trim(),
          descricao: descricao.trim() || null,
        }),
      );
      await carregar();
      setMensagem('Campo atualizado.');
    } catch (error) {
      setErroOperacao(
        traduzirErroCampo(error, 'Não foi possível atualizar o Campo.'),
      );
    } finally {
      setProcessando(false);
    }
  }

  async function alterarEstado() {
    if (!podeEditar || !confirmacao || !motivo.trim() || processando) return;
    setProcessando(true);
    setMensagem(null);
    setErroOperacao(null);
    try {
      await executarAutenticado((accessToken) =>
        gestaoApi.alterarEstadoOperacional(id, accessToken, {
          statusOperacional: estadoDestino,
          motivo: motivo.trim(),
          confirmacao: true,
        }),
      );
      await carregar();
      setMotivo('');
      setConfirmacao(false);
      setMensagem('Estado operacional atualizado.');
    } catch (error) {
      setErroOperacao(
        traduzirErroCampo(
          error,
          'Não foi possível alterar o estado operacional.',
        ),
      );
    } finally {
      setProcessando(false);
    }
  }

  if (erro) {
    return (
      <EstadoRecurso
        kind="error"
        title="Campo não disponível"
        description="O Campo não existe ou não pôde ser recuperado."
      />
    );
  }
  if (!campo) return <p role="status">Carregando Campo...</p>;

  return (
    <div className="space-y-8">
      <CabecalhoPagina
        title="Gerenciar Campo"
        subtitle={`${campo.prefeitura.nomeOficial} · ${campo.municipio.nome}/${campo.municipio.uf}`}
      />

      {!podeEditar ? (
        <p
          role="alert"
          className="rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
        >
          Somente o responsável pela prefeitura pode alterar campos.
        </p>
      ) : null}

      {erroOperacao ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {erroOperacao}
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

      <form className="space-y-4" onSubmit={salvar}>
        <div>
          <label htmlFor="nome-campo" className="text-sm font-medium">
            Nome do campo
          </label>
          <input
            id="nome-campo"
            value={nome}
            disabled={!podeEditar || processando}
            onChange={(event) => setNome(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-60"
            required
          />
        </div>
        <div>
          <label htmlFor="endereco-campo" className="text-sm font-medium">
            Endereço completo
          </label>
          <input
            id="endereco-campo"
            value={endereco}
            disabled={!podeEditar || processando}
            onChange={(event) => setEndereco(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-60"
            required
          />
        </div>
        <div>
          <label htmlFor="descricao-campo" className="text-sm font-medium">
            Descrição pública
          </label>
          <textarea
            id="descricao-campo"
            value={descricao}
            disabled={!podeEditar || processando}
            onChange={(event) => setDescricao(event.target.value)}
            className="mt-1 min-h-28 w-full rounded-md border border-border bg-background p-3 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
        <Button type="submit" tone="navy" disabled={!podeEditar || processando}>
          {processando ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      </form>

      <section className="border-t border-border pt-6">
        <h2 className="font-display text-2xl font-semibold">
          Estado operacional
        </h2>
        <div className="mt-4 grid gap-4">
          <div>
            <label htmlFor="estado-campo" className="text-sm font-medium">
              Novo estado operacional
            </label>
            <select
              id="estado-campo"
              value={estadoDestino}
              disabled={!podeEditar || processando}
              onChange={(event) =>
                setEstadoDestino(event.target.value as StatusOperacionalCampo)
              }
              className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="ATIVO">Ativo</option>
              <option value="EM_MANUTENCAO">Em manutenção</option>
              <option value="INATIVO">Inativo</option>
            </select>
          </div>
          <div>
            <label htmlFor="motivo-estado" className="text-sm font-medium">
              Motivo da alteração
            </label>
            <textarea
              id="motivo-estado"
              value={motivo}
              disabled={!podeEditar || processando}
              onChange={(event) => setMotivo(event.target.value)}
              className="mt-1 min-h-24 w-full rounded-md border border-border bg-background p-3 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={confirmacao}
              disabled={!podeEditar || processando}
              onChange={(event) => setConfirmacao(event.target.checked)}
            />
            Confirmo a alteração do estado operacional
          </label>
          <Button
            tone="danger"
            disabled={
              !podeEditar || !confirmacao || !motivo.trim() || processando
            }
            onClick={() => void alterarEstado()}
          >
            {processando ? 'Alterando…' : 'Alterar estado'}
          </Button>
        </div>
      </section>
    </div>
  );
}
