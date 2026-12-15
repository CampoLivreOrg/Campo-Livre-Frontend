'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { Cartao } from '@/components/layout/cartao';
import { Button } from '@/components/ui/button';
import { useAdministracaoGlobalApi } from '@/contexts/administracao-global-api';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type {
  EntradaEdicaoPrefeitura,
  PrefeituraAdministrativa,
  UsuarioInstitucional,
} from '@/types/api/administracao-global';
import type { Municipio } from '@/types/api/municipios';

const ROTULOS_STATUS_PREFEITURA: Record<string, string> = {
  EM_CONFIGURACAO: 'Em configuração',
  ATIVA: 'Ativa',
  INATIVA: 'Inativa',
  BLOQUEADA: 'Bloqueada',
};

function traduzirErroPrefeituras(error: unknown, fallback: string): string {
  if (error instanceof ErroApi) {
    const mensagens: Record<string, string> = {
      PREFEITURA_JA_CADASTRADA:
        'Já existe uma Prefeitura cadastrada para este município.',
      IDENTIFICADOR_INVALIDO:
        'Informe um endereço de e-mail válido para buscar o responsável.',
      CONTA_NAO_ATIVA: 'O responsável inicial precisa possuir uma conta ativa.',
      MUNICIPIO_NAO_ENCONTRADO: 'O município selecionado não foi encontrado.',
      MUNICIPIO_INATIVO: 'O município selecionado não está disponível.',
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

export function TelaPrefeiturasAdministracao() {
  const api = useAdministracaoGlobalApi();
  const municipiosApi = useMunicipiosApi();
  const { executarAutenticado } = useSessao();
  const apiRef = useRef(api);
  const municipiosApiRef = useRef(municipiosApi);
  const executarAutenticadoRef = useRef(executarAutenticado);
  useEffect(() => {
    apiRef.current = api;
    municipiosApiRef.current = municipiosApi;
    executarAutenticadoRef.current = executarAutenticado;
  }, [api, executarAutenticado, municipiosApi]);
  const [itens, setItens] = useState<PrefeituraAdministrativa[]>([]);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [buscandoResponsavel, setBuscandoResponsavel] = useState(false);
  const [criando, setCriando] = useState(false);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [nome, setNome] = useState('');
  const [emailPublico, setEmailPublico] = useState('');
  const [municipioId, setMunicipioId] = useState('');
  const [emailResponsavel, setEmailResponsavel] = useState('');
  const [responsavel, setResponsavel] = useState<UsuarioInstitucional | null>(
    null,
  );
  const [editando, setEditando] = useState<PrefeituraAdministrativa | null>(
    null,
  );
  const [nomeEdicao, setNomeEdicao] = useState('');
  const [emailEdicao, setEmailEdicao] = useState('');
  const [telefoneEdicao, setTelefoneEdicao] = useState('');
  const [removerTelefone, setRemoverTelefone] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const pagina = await executarAutenticadoRef.current((token) =>
        apiRef.current.listarPrefeituras(token, { pagina: 1, tamanho: 100 }),
      );
      setItens(pagina.itens);
    } catch (error) {
      setMensagem('');
      setErro(
        traduzirErroPrefeituras(
          error,
          'Não foi possível carregar as Prefeituras.',
        ),
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(carregar);
    void municipiosApiRef.current
      .listarMunicipios({ pagina: 1, tamanho: 100 })
      .then((pagina) => {
        setMunicipios(pagina.itens);
        setMunicipioId((atual) => atual || pagina.itens[0]?.id || '');
      })
      .catch(() => {
        setErro('Não foi possível carregar os municípios disponíveis.');
      });
  }, [carregar]);

  async function buscarResponsavel() {
    const emailNormalizado = emailResponsavel.trim().toLowerCase();
    if (!emailNormalizado) {
      setMensagem('');
      setErro('Informe o e-mail do responsável inicial.');
      return;
    }
    setBuscandoResponsavel(true);
    setErro('');
    setMensagem('');
    setResponsavel(null);
    try {
      const pagina = await executarAutenticado((token) =>
        api.buscarUsuarioPorEmail(emailNormalizado, token),
      );
      const encontrado = pagina.itens[0] ?? null;
      setResponsavel(encontrado);
      if (!encontrado) {
        setErro(
          'Nenhuma conta ativa e elegível encontrada para o e-mail do responsável.',
        );
      }
    } catch (error) {
      setErro(
        traduzirErroPrefeituras(
          error,
          'Não foi possível buscar a conta do responsável.',
        ),
      );
    } finally {
      setBuscandoResponsavel(false);
    }
  }

  async function criar(event: FormEvent) {
    event.preventDefault();
    if (!responsavel || !municipioId || criando) return;
    setCriando(true);
    setErro('');
    setMensagem('');
    try {
      await executarAutenticado((token) =>
        api.criarPrefeitura(
          {
            municipioId,
            nomeOficial: nome.trim(),
            cnpj: null,
            emailContatoPublico: emailPublico.trim().toLowerCase(),
            telefoneContatoPublico: null,
            responsavelInicialUsuarioId: responsavel.usuarioId,
          },
          token,
          crypto.randomUUID(),
        ),
      );
      setMensagem('Prefeitura criada e convite inicial emitido.');
      setNome('');
      setEmailPublico('');
      setEmailResponsavel('');
      setResponsavel(null);
      await carregar();
    } catch (error) {
      setMensagem('');
      setErro(
        traduzirErroPrefeituras(error, 'Não foi possível criar a Prefeitura.'),
      );
    } finally {
      setCriando(false);
    }
  }

  async function salvarEdicao() {
    if (!editando || salvandoEdicao) return;
    const entrada: EntradaEdicaoPrefeitura = {};
    const novoNome = nomeEdicao.trim();
    const novoEmail = emailEdicao.trim().toLowerCase();
    const novoTelefone = telefoneEdicao.trim();
    if (novoNome && novoNome !== editando.nomeOficial)
      entrada.nomeOficial = novoNome;
    if (novoEmail) entrada.emailContatoPublico = novoEmail;
    if (removerTelefone) entrada.telefoneContatoPublico = null;
    else if (novoTelefone) entrada.telefoneContatoPublico = novoTelefone;
    if (Object.keys(entrada).length === 0) {
      setErro('');
      setMensagem('Informe ao menos um campo para atualizar.');
      return;
    }
    setSalvandoEdicao(true);
    setErro('');
    setMensagem('');
    try {
      await executarAutenticado((token) =>
        api.editarPrefeitura(editando.id, entrada, token),
      );
      setMensagem('Prefeitura atualizada.');
      setEditando(null);
      await carregar();
    } catch (error) {
      setMensagem('');
      setErro(
        traduzirErroPrefeituras(
          error,
          'Não foi possível atualizar a Prefeitura.',
        ),
      );
    } finally {
      setSalvandoEdicao(false);
    }
  }

  return (
    <div className="space-y-8">
      <CabecalhoPagina
        title="Prefeituras"
        subtitle="Cadastro institucional global"
      />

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
          Carregando Prefeituras...
        </p>
      ) : itens.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-5 text-sm text-muted-foreground">
          Nenhuma Prefeitura cadastrada até o momento.
        </p>
      ) : (
        <div className="space-y-3">
          {itens.map((prefeitura) => (
            <Cartao
              key={prefeitura.id}
              className="flex flex-wrap items-center gap-3"
            >
              <div className="flex-1">
                <h2 className="font-display text-lg font-semibold">
                  {prefeitura.nomeOficial}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {prefeitura.municipio.nome}/{prefeitura.municipio.uf} ·{' '}
                  {ROTULOS_STATUS_PREFEITURA[prefeitura.status] ??
                    prefeitura.status}
                </p>
              </div>
              <Button
                variant="campoOutline"
                onClick={() => {
                  setErro('');
                  setMensagem('');
                  setEditando(prefeitura);
                  setNomeEdicao(prefeitura.nomeOficial);
                  setEmailEdicao('');
                  setTelefoneEdicao('');
                  setRemoverTelefone(false);
                }}
              >
                Editar
              </Button>
            </Cartao>
          ))}
        </div>
      )}

      {editando ? (
        <section className="border-y py-5">
          <h2 className="font-display text-xl font-semibold">
            Editar Prefeitura
          </h2>
          <label className="mt-3 block text-sm">
            Novo nome oficial
            <input
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={nomeEdicao}
              onChange={(e) => setNomeEdicao(e.target.value)}
            />
          </label>
          <label className="mt-3 block text-sm">
            Novo e-mail público
            <input
              type="email"
              placeholder="contato@prefeitura.gov.br"
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={emailEdicao}
              onChange={(e) => setEmailEdicao(e.target.value)}
            />
          </label>
          <label className="mt-3 block text-sm">
            Novo telefone público
            <input
              placeholder="(16) 3711-0000"
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={telefoneEdicao}
              disabled={removerTelefone}
              onChange={(e) => setTelefoneEdicao(e.target.value)}
            />
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={removerTelefone}
              onChange={(e) => setRemoverTelefone(e.target.checked)}
            />
            Remover telefone público atual
          </label>
          <p className="mt-2 text-xs text-muted-foreground">
            A listagem administrativa não retorna os contatos atuais. Campos de
            contato vazios permanecem inalterados; marque a opção acima para
            remover explicitamente o telefone.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button
              disabled={salvandoEdicao}
              onClick={() => void salvarEdicao()}
            >
              {salvandoEdicao ? 'Salvando…' : 'Salvar edição'}
            </Button>
            <Button
              type="button"
              variant="campoOutline"
              disabled={salvandoEdicao}
              onClick={() => {
                setEditando(null);
                setErro('');
              }}
            >
              Cancelar
            </Button>
          </div>
        </section>
      ) : null}

      <section className="border-t pt-6">
        <h2 className="font-display text-2xl font-semibold">
          Criar Prefeitura
        </h2>
        <form className="mt-4 space-y-4" onSubmit={criar}>
          <label className="block text-sm">
            Município
            <select
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={municipioId}
              onChange={(e) => setMunicipioId(e.target.value)}
            >
              {municipios.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}/{m.uf}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Nome oficial
            <input
              required
              placeholder="Prefeitura Municipal de..."
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            E-mail público
            <input
              required
              type="email"
              placeholder="esportes@municipio.gov.br"
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={emailPublico}
              onChange={(e) => setEmailPublico(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            E-mail do responsável inicial
            <input
              required
              type="email"
              placeholder="responsavel@exemplo.com"
              className="mt-1 min-h-11 w-full rounded-md border border-input bg-background px-3"
              value={emailResponsavel}
              onChange={(e) => setEmailResponsavel(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="campoOutline"
              disabled={buscandoResponsavel}
              onClick={() => void buscarResponsavel()}
            >
              {buscandoResponsavel ? 'Buscando…' : 'Buscar responsável'}
            </Button>
            {responsavel ? (
              <Button
                type="button"
                variant="campoOutline"
                onClick={() => {
                  setResponsavel(null);
                  setEmailResponsavel('');
                }}
              >
                Cancelar
              </Button>
            ) : null}
          </div>
          {responsavel ? (
            <p className="text-sm">
              <strong>{responsavel.nome}</strong> · @{responsavel.nomeUsuario}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={criando || !responsavel || !municipioId}
          >
            {criando ? 'Criando…' : 'Criar Prefeitura'}
          </Button>
        </form>
      </section>
    </div>
  );
}
