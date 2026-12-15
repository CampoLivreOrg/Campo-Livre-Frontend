'use client';

import { Award, LogOut, Trophy } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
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
import { Textarea } from '@/components/ui/textarea';
import { useAutenticacaoApi } from '@/contexts/autenticacao-api';
import { useModoAplicacao } from '@/contexts/modo-aplicacao';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import { useSessao } from '@/hooks/use-sessao';
import { usePerfisLeaderboardsApi } from '@/layouts/provedores-aplicacao';
import { obterAtletaPublicoDaContaPrototipo } from '@/mocks/atleta/perfis-contas';
import type { MinhaConta, PosicaoPrincipal } from '@/types/api/autenticacao';
import type { Municipio } from '@/types/api/municipios';
import type {
  PerfilEsportivoJogador,
  RecorteLeaderboard,
} from '@/types/api/perfis-leaderboards';
import type { AtletaPublico } from '@/types/publico';
import { normalizarUrlMidia } from '@/utils/url-midia';

const posicoes: Array<{ value: PosicaoPrincipal; label: string }> = [
  { value: 'GOLEIRO', label: 'Goleiro' },
  { value: 'ZAGUEIRO', label: 'Zagueiro' },
  { value: 'LATERAL', label: 'Lateral' },
  { value: 'MEIO_CAMPO', label: 'Meio-campo' },
  { value: 'ATACANTE', label: 'Atacante' },
];

const recorteLabel: Record<RecorteLeaderboard, string> = {
  GLOBAL: 'Global',
  MUNICIPIO: 'Municipal',
  CAMPEONATO: 'Campeonato',
};

function EstatisticasPerfilIntegrado({ nomeUsuario }: { nomeUsuario: string }) {
  const perfisApi = usePerfisLeaderboardsApi();
  const [estado, setEstado] = useState<{
    chave: string | null;
    perfil: PerfilEsportivoJogador | null;
    falhou: boolean;
  }>({ chave: null, perfil: null, falhou: false });

  useEffect(() => {
    let ativo = true;
    void perfisApi.consultarPerfilEsportivo(nomeUsuario).then(
      (perfil) => {
        if (!ativo) return;
        setEstado({ chave: nomeUsuario, perfil, falhou: false });
      },
      () => {
        if (!ativo) return;
        setEstado({ chave: nomeUsuario, perfil: null, falhou: true });
      },
    );
    return () => {
      ativo = false;
    };
  }, [nomeUsuario, perfisApi]);

  if (estado.chave !== nomeUsuario) {
    return (
      <section
        aria-label="Suas estatísticas"
        className="mb-6 border-t-4 border-accent bg-green-dark p-5 text-white"
      >
        <p role="status" className="text-sm text-white/80">
          Carregando estatísticas esportivas...
        </p>
      </section>
    );
  }

  if (estado.falhou || !estado.perfil) {
    return (
      <section
        aria-label="Suas estatísticas"
        className="mb-6 border border-border/70 bg-card p-5"
      >
        <h2 className="font-display text-xl font-bold uppercase">
          Suas estatísticas
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Não foi possível carregar suas estatísticas esportivas agora. Você
          ainda pode editar seus dados básicos normalmente.
        </p>
      </section>
    );
  }

  const { estatisticas, posicoesLeaderboard, posicaoPrincipal } = estado.perfil;
  const mostrarDefesas =
    posicaoPrincipal === 'GOLEIRO' ||
    estatisticas.defesasNormais > 0 ||
    estatisticas.penaltisDefendidos > 0;

  return (
    <section
      aria-label="Suas estatísticas"
      className="mb-6 border-t-4 border-accent bg-green-dark p-5 text-white"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold uppercase">
            Suas estatísticas
          </h2>
          <p className="mt-1 text-sm text-white/70">
            Números publicados nas competições do CampoLivre
          </p>
        </div>
        <Link
          href={`/atletas/${encodeURIComponent(nomeUsuario)}`}
          className="text-xs font-semibold tracking-[0.08em] text-accent uppercase hover:underline"
        >
          Ver perfil público
        </Link>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div>
          <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
            Partidas
          </dt>
          <dd className="font-display text-4xl font-bold">
            {estatisticas.partidas}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
            Gols
          </dt>
          <dd className="font-display text-4xl font-bold">
            {estatisticas.gols}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
            Vitórias
          </dt>
          <dd className="font-display text-4xl font-bold">
            {estatisticas.vitorias}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-[0.06em] text-white/70">
            Empates / Derrotas
          </dt>
          <dd className="font-display text-3xl font-bold">
            {estatisticas.empates} / {estatisticas.derrotas}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-xs text-white/80">
        <span>Cartões amarelos: {estatisticas.amarelos}</span>
        <span>Cartões vermelhos: {estatisticas.vermelhos}</span>
        {mostrarDefesas ? (
          <>
            <span>Defesas normais: {estatisticas.defesasNormais}</span>
            <span>Pênaltis defendidos: {estatisticas.penaltisDefendidos}</span>
          </>
        ) : null}
      </div>

      {posicoesLeaderboard.length ? (
        <div className="mt-4 border-t border-white/15 pt-4">
          <p className="text-xs font-semibold tracking-[0.1em] text-accent uppercase">
            Posições em leaderboards
          </p>
          <ul className="mt-2 flex flex-wrap gap-3 text-xs">
            {posicoesLeaderboard.map((pos, index) => (
              <li
                key={`${pos.recorte}-${pos.referenciaId ?? 'global'}-${index}`}
                className="flex items-center gap-1.5 border border-white/20 px-2.5 py-1"
              >
                <Award className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>
                  {recorteLabel[pos.recorte]}
                  {pos.referenciaNome ? ` · ${pos.referenciaNome}` : ''}:{' '}
                  <strong>#{pos.posicao}</strong> ({pos.pontosTotais} pts)
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function EditorPerfil({
  conta,
  atletaPublico,
  modoIntegrado,
}: {
  conta: MinhaConta;
  atletaPublico?: AtletaPublico | undefined;
  modoIntegrado: boolean;
}) {
  const api = useAutenticacaoApi();
  const municipiosApi = useMunicipiosApi();
  const { executarAutenticado, recarregarMinhaConta, signOut } = useSessao();
  const municipio = conta.municipio
    ? `${conta.municipio.nome}/${conta.municipio.uf}`
    : 'Município não informado';
  const [nome, setNome] = useState(conta.nome);
  const [biografia, setBiografia] = useState(conta.biografia ?? '');
  const [posicao, setPosicao] = useState<PosicaoPrincipal | ''>(
    conta.posicaoPrincipal ?? '',
  );
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [municipioId, setMunicipioId] = useState(conta.municipio?.id ?? '');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const previaFotoUrl = useMemo(
    () => (arquivo ? URL.createObjectURL(arquivo) : null),
    [arquivo],
  );
  const [dialogRemoverFoto, setDialogRemoverFoto] = useState(false);
  const [saindoConta, setSaindoConta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [sucesso, setSucesso] = useState('');
  const [erro, setErro] = useState('');
  const inputFotoRef = useRef<HTMLInputElement | null>(null);
  const fotoUrl = normalizarUrlMidia(conta.fotoUrl);
  const imagemFotoExibida = previaFotoUrl ?? fotoUrl;
  const titulos =
    atletaPublico?.campeonatos.filter(
      (participacao) => participacao.resultado === 'Campeão',
    ) ?? [];

  useEffect(() => {
    if (!previaFotoUrl) return;
    return () => {
      URL.revokeObjectURL(previaFotoUrl);
    };
  }, [previaFotoUrl]);

  useEffect(() => {
    void municipiosApi
      .listarMunicipios({ pagina: 1, tamanho: 100 })
      .then((pagina) => {
        setMunicipios(pagina.itens);
        setMunicipioId((atual) => atual || pagina.itens[0]?.id || '');
      });
  }, [municipiosApi]);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOcupado(true);
    setSucesso('');
    setErro('');
    try {
      await executarAutenticado((accessToken) =>
        api.atualizarMinhaConta(accessToken, {
          nome: nome.trim(),
          biografia: biografia.trim() || null,
          municipioId,
          posicaoPrincipal: posicao || null,
        }),
      );
      await recarregarMinhaConta();
      setSucesso('Perfil básico atualizado.');
    } catch {
      setErro('Não foi possível atualizar o perfil. Revise os campos.');
    } finally {
      setOcupado(false);
    }
  }

  function selecionarArquivoFoto(file: File | null) {
    setErro('');
    setSucesso('');
    if (!file) {
      setArquivo(null);
      return;
    }
    if (
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setArquivo(null);
      setErro('Escolha uma foto PNG, JPEG ou WebP de até 2 MB.');
      return;
    }
    setArquivo(file);
  }

  async function enviarFoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!arquivo) return;
    setOcupado(true);
    setSucesso('');
    setErro('');
    try {
      await executarAutenticado((accessToken) =>
        api.enviarFotoMinhaConta(accessToken, arquivo),
      );
      await recarregarMinhaConta();
      setArquivo(null);
      if (inputFotoRef.current) inputFotoRef.current.value = '';
      setSucesso('Foto atualizada.');
    } catch {
      setErro('Não foi possível processar a foto selecionada.');
    } finally {
      setOcupado(false);
    }
  }

  async function confirmarRemocaoFoto() {
    setOcupado(true);
    setSucesso('');
    setErro('');
    try {
      await executarAutenticado((accessToken) =>
        api.removerFotoMinhaConta(accessToken),
      );
      await recarregarMinhaConta();
      setDialogRemoverFoto(false);
      setSucesso('Foto removida.');
    } catch {
      setDialogRemoverFoto(false);
      setErro('Não foi possível remover a foto.');
    } finally {
      setOcupado(false);
    }
  }

  async function sairDaConta() {
    if (!signOut) return;
    setSaindoConta(true);
    try {
      await signOut();
    } finally {
      setSaindoConta(false);
    }
  }

  return (
    <>
      <CabecalhoPagina
        title="Perfil básico"
        subtitle={`@${conta.nomeUsuario} · ${municipio}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="campoOutline" asChild>
              <Link href="/minha-conta">Dados privados e segurança</Link>
            </Button>
            <Button
              type="button"
              variant="campoOutline"
              disabled={saindoConta}
              onClick={() => void sairDaConta()}
            >
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              {saindoConta ? 'Saindo...' : 'Sair da conta'}
            </Button>
          </div>
        }
      />

      {modoIntegrado ? (
        <EstatisticasPerfilIntegrado nomeUsuario={conta.nomeUsuario} />
      ) : atletaPublico ? (
        <section
          aria-label="Suas estatísticas"
          className="mb-6 border-t-4 border-accent bg-green-dark p-5 text-white"
        >
          <h2 className="font-display text-xl font-bold uppercase">
            Suas estatísticas
          </h2>
          <p className="mt-1 text-sm text-white/70">
            Números publicados nas competições do CampoLivre
          </p>
          <dl className="mt-5 grid max-w-sm grid-cols-2 gap-6">
            <div>
              <dt className="text-sm text-white/70">Partidas</dt>
              <dd className="font-display text-4xl font-bold">
                {atletaPublico.partidasPublicadas}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-white/70">Gols</dt>
              <dd className="font-display text-4xl font-bold">
                {atletaPublico.golsPublicados}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      {titulos.length ? (
        <section
          aria-label="Títulos conquistados"
          className="mb-6 border-y border-border bg-card py-5 sm:p-6"
        >
          <div className="flex items-center gap-3">
            <Trophy className="h-6 w-6 text-accent" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-bold uppercase">
                Títulos conquistados
              </h2>
              <p className="text-sm text-muted-foreground">
                Campanhas publicadas em que você terminou como campeão
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {titulos.map((titulo) => (
              <article
                key={`${titulo.campeonato}-${titulo.ano}`}
                className="border-l-2 border-accent pl-4"
              >
                <h3 className="font-semibold">{titulo.campeonato}</h3>
                <p className="text-sm text-muted-foreground">
                  {titulo.resultado} · {titulo.ano}
                </p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <form onSubmit={salvar}>
        <CartaoFormulario>
          <CampoFormulario label="Nome público" htmlFor="nome-perfil">
            <Input
              id="nome-perfil"
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              required
            />
          </CampoFormulario>

          <CampoFormulario label="Biografia" htmlFor="biografia-perfil">
            <Textarea
              id="biografia-perfil"
              value={biografia}
              onChange={(event) => setBiografia(event.target.value)}
              rows={5}
            />
          </CampoFormulario>

          <CampoFormulario label="Posição principal" htmlFor="posicao-perfil">
            <select
              id="posicao-perfil"
              value={posicao}
              onChange={(event) =>
                setPosicao(event.target.value as PosicaoPrincipal | '')
              }
              className="flex min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Não informar</option>
              {posicoes.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </CampoFormulario>

          <CampoFormulario label="Município" htmlFor="municipio-perfil">
            <select
              id="municipio-perfil"
              value={municipioId}
              onChange={(event) => setMunicipioId(event.target.value)}
              className="flex min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              required
            >
              <option value="" disabled>
                Selecione um município
              </option>
              {municipios.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nome}/{item.uf}
                </option>
              ))}
            </select>
          </CampoFormulario>

          <Button type="submit" variant="campo" disabled={ocupado}>
            Salvar perfil
          </Button>
        </CartaoFormulario>
      </form>

      <form onSubmit={enviarFoto} className="mt-6">
        <CartaoFormulario>
          <div>
            <h2 className="font-display text-xl font-bold">Foto pública</h2>
            <p className="text-sm text-muted-foreground">
              PNG, JPEG ou WebP. O servidor valida o conteúdo, remove metadados
              e normaliza a imagem.
            </p>
          </div>
          <CampoFormulario label="Arquivo da foto" htmlFor="foto-perfil">
            <Input
              ref={inputFotoRef}
              id="foto-perfil"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) =>
                selecionarArquivoFoto(event.target.files?.[0] ?? null)
              }
            />
          </CampoFormulario>
          <div className="flex items-center gap-3">
            {imagemFotoExibida ? (
              <img
                src={imagemFotoExibida}
                alt={
                  previaFotoUrl
                    ? `Prévia da nova foto de ${conta.nome}`
                    : `Foto de ${conta.nome}`
                }
                className="h-16 w-16 rounded-md border border-border object-cover"
              />
            ) : null}
            <p className="text-sm text-muted-foreground">
              {previaFotoUrl
                ? 'Prévia da nova foto selecionada. Clique em "Enviar foto" para salvar.'
                : fotoUrl
                  ? 'Sua conta possui uma foto pública cadastrada.'
                  : 'Sua conta está sem foto pública cadastrada.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              variant="campo"
              disabled={ocupado || !arquivo}
            >
              Enviar foto
            </Button>
            {arquivo ? (
              <Button
                type="button"
                variant="campoOutline"
                disabled={ocupado}
                onClick={() => {
                  setArquivo(null);
                  setErro('');
                  if (inputFotoRef.current) inputFotoRef.current.value = '';
                }}
              >
                Descartar prévia
              </Button>
            ) : null}
            <Button
              type="button"
              variant="campoOutline"
              disabled={ocupado || !conta.fotoUrl}
              onClick={() => {
                setErro('');
                setSucesso('');
                setDialogRemoverFoto(true);
              }}
            >
              Remover foto
            </Button>
          </div>
        </CartaoFormulario>
      </form>

      {sucesso ? (
        <p role="status" className="mt-4 text-sm font-semibold text-green-dark">
          {sucesso}
        </p>
      ) : null}
      {erro ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {erro}
        </p>
      ) : null}

      <Dialog open={dialogRemoverFoto} onOpenChange={setDialogRemoverFoto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover foto pública</DialogTitle>
            <DialogDescription>
              Ao confirmar, sua foto pública será removida do perfil.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="campoOutline"
              disabled={ocupado}
              onClick={() => setDialogRemoverFoto(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="campo"
              disabled={ocupado}
              onClick={() => void confirmarRemocaoFoto()}
            >
              {ocupado ? 'Removendo...' : 'Confirmar remoção'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="mt-6 flex flex-wrap gap-4 text-sm font-semibold">
        <Link
          href="/minha-conta/alterar-email"
          className="text-green-dark hover:underline"
        >
          Alterar e-mail
        </Link>
        <Link
          href="/minha-conta/seguranca"
          className="text-green-dark hover:underline"
        >
          Alterar senha
        </Link>
      </div>
    </>
  );
}

export function TelaPerfilAtletaAutenticado() {
  const { session } = useSessao();
  const modo = useModoAplicacao();
  if (!session) return <p role="status">Carregando perfil...</p>;
  const usarDadosDemonstrativos = Boolean(
    session.prototipo || modo === 'hibrido',
  );
  const atletaPublico = usarDadosDemonstrativos
    ? obterAtletaPublicoDaContaPrototipo(session.minhaConta.id)
    : undefined;
  return (
    <EditorPerfil
      key={session.minhaConta.id}
      conta={session.minhaConta}
      atletaPublico={atletaPublico}
      modoIntegrado={!usarDadosDemonstrativos}
    />
  );
}
