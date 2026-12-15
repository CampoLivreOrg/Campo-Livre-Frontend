'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { CampoFormulario } from '@/components/layout/campo-formulario';
import { CartaoFormulario } from '@/components/layout/cartao-formulario';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import { useTimesApi } from '@/contexts/times-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi, mapearErrosDeCampo } from '@/services/api/problem-details';
import type { Municipio } from '@/types/api/municipios';

type CampoCriarTime = 'nome' | 'sigla' | 'municipioId' | 'descricao';
type ErrosCriarTime = Partial<Record<CampoCriarTime, string | undefined>>;

function novaChave(): string {
  return globalThis.crypto?.randomUUID?.() ?? `criar-time-${Date.now()}`;
}

export function TelaCriarTime() {
  const router = useRouter();
  const timesApi = useTimesApi();
  const municipiosApi = useMunicipiosApi();
  const { executarAutenticado } = useSessao();
  const [nome, setNome] = useState('');
  const [sigla, setSigla] = useState('');
  const [municipioId, setMunicipioId] = useState('');
  const [descricao, setDescricao] = useState('');
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [carregandoMunicipios, setCarregandoMunicipios] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [errosCampo, setErrosCampo] = useState<ErrosCriarTime>({});
  const chave = useRef<string | null>(null);

  useEffect(() => {
    let ativo = true;
    void municipiosApi.listarMunicipios({ pagina: 1, tamanho: 100 }).then(
      (pagina) => {
        if (!ativo) return;
        setMunicipios(pagina.itens);
        setCarregandoMunicipios(false);
      },
      () => {
        if (!ativo) return;
        setErro('Não foi possível carregar o catálogo de Municípios.');
        setCarregandoMunicipios(false);
      },
    );
    return () => {
      ativo = false;
    };
  }, [municipiosApi]);

  function novaIntencao(campo: CampoCriarTime, acao: () => void) {
    chave.current = null;
    setErro('');
    setErrosCampo((atuais) =>
      atuais[campo] ? { ...atuais, [campo]: undefined } : atuais,
    );
    acao();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nomeNormalizado = nome.trim().replace(/\s+/g, ' ');
    const siglaNormalizada = sigla.trim().toUpperCase();
    const descricaoNormalizada = descricao.trim() || null;

    const novosErros: ErrosCriarTime = {};
    if (nomeNormalizado.length < 3 || nomeNormalizado.length > 120) {
      novosErros.nome = 'O nome deve ter entre 3 e 120 caracteres.';
    }
    if (!/^[A-Z]{3}$/.test(siglaNormalizada)) {
      novosErros.sigla =
        'A sigla deve conter exatamente 3 letras maiúsculas de A a Z (ex.: AFR).';
    }
    if (!municipioId) {
      novosErros.municipioId = 'Selecione um município da lista.';
    }
    if ((descricaoNormalizada?.length ?? 0) > 500) {
      novosErros.descricao = 'A descrição deve ter no máximo 500 caracteres.';
    }

    if (Object.keys(novosErros).length > 0) {
      setErrosCampo(novosErros);
      setErro('Corrija os campos destacados antes de criar o time.');
      return;
    }

    chave.current ??= novaChave();
    setSalvando(true);
    setErro('');
    setErrosCampo({});
    try {
      const criado = await executarAutenticado((accessToken) =>
        timesApi.criarTime(
          accessToken,
          {
            nome: nomeNormalizado,
            sigla: siglaNormalizada,
            municipioId,
            descricao: descricaoNormalizada,
          },
          chave.current!,
        ),
      );
      chave.current = null;
      router.push(`/atleta/time/${criado.id}`);
    } catch (error) {
      if (error instanceof ErroApi) {
        const mapeados = mapearErrosDeCampo(error.problem, [
          'nome',
          'sigla',
          'municipioId',
          'descricao',
        ]);
        if (Object.keys(mapeados).length > 0) {
          setErrosCampo(mapeados);
        }
        setErro(
          error.problem.detail &&
            !/^[A-Z0-9_]+$/.test(error.problem.detail.trim())
            ? error.problem.detail
            : 'Não foi possível criar o Time. Revise os campos e tente novamente.',
        );
      } else {
        setErro(
          'Não foi possível criar o Time. Você pode tentar novamente sem duplicar a criação.',
        );
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <CabecalhoPagina
        title="Criar novo time"
        subtitle="Você será o único capitão ativo após a criação"
      />

      <form onSubmit={handleSubmit} noValidate>
        <CartaoFormulario>
          <p className="border-l-2 border-accent pl-3 text-sm text-muted-foreground">
            O Município não poderá ser alterado depois. O escudo é opcional e
            pode ser enviado na gestão do Time após a criação.
          </p>

          <CampoFormulario label="Nome do time" htmlFor="nome-do-time-field">
            <Input
              id="nome-do-time-field"
              value={nome}
              maxLength={120}
              required
              aria-invalid={Boolean(errosCampo.nome) || undefined}
              className={errosCampo.nome ? 'border-danger' : undefined}
              placeholder="Ex.: Leões FC"
              onChange={(event) =>
                novaIntencao('nome', () => setNome(event.target.value))
              }
            />
            <p className="text-xs text-muted-foreground">
              Entre 3 e 120 caracteres.
            </p>
            {errosCampo.nome ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {errosCampo.nome}
              </p>
            ) : null}
          </CampoFormulario>

          <CampoFormulario label="Sigla" htmlFor="sigla-time-field">
            <Input
              id="sigla-time-field"
              value={sigla}
              maxLength={3}
              required
              aria-invalid={Boolean(errosCampo.sigla) || undefined}
              className={errosCampo.sigla ? 'border-danger' : undefined}
              placeholder="Ex.: AFR"
              onChange={(event) =>
                novaIntencao('sigla', () =>
                  setSigla(event.target.value.toUpperCase()),
                )
              }
            />
            <p className="text-xs text-muted-foreground">
              Exatamente 3 letras maiúsculas de A a Z (ex.: AFR).
            </p>
            {errosCampo.sigla ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {errosCampo.sigla}
              </p>
            ) : null}
          </CampoFormulario>

          <CampoFormulario label="Município" htmlFor="municipio-time-field">
            <select
              id="municipio-time-field"
              className={`h-10 w-full rounded-md border bg-background px-3 text-sm ${
                errosCampo.municipioId ? 'border-danger' : 'border-input'
              }`}
              value={municipioId}
              required
              aria-invalid={Boolean(errosCampo.municipioId) || undefined}
              disabled={carregandoMunicipios}
              onChange={(event) =>
                novaIntencao('municipioId', () =>
                  setMunicipioId(event.target.value),
                )
              }
            >
              <option value="">
                {carregandoMunicipios
                  ? 'Carregando municípios...'
                  : 'Selecione um município'}
              </option>
              {municipios.map((municipio) => (
                <option key={municipio.id} value={municipio.id}>
                  {municipio.nome}/{municipio.uf}
                </option>
              ))}
            </select>
            {errosCampo.municipioId ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {errosCampo.municipioId}
              </p>
            ) : null}
          </CampoFormulario>

          <CampoFormulario label="Descrição pública" htmlFor="descricao-field">
            <Textarea
              id="descricao-field"
              value={descricao}
              rows={4}
              maxLength={500}
              aria-invalid={Boolean(errosCampo.descricao) || undefined}
              className={errosCampo.descricao ? 'border-danger' : undefined}
              placeholder="Conte um pouco sobre o time"
              onChange={(event) =>
                novaIntencao('descricao', () =>
                  setDescricao(event.target.value),
                )
              }
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {descricao.length}/500 caracteres
            </p>
            {errosCampo.descricao ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {errosCampo.descricao}
              </p>
            ) : null}
          </CampoFormulario>

          {erro ? (
            <p role="alert" className="text-sm text-danger">
              {erro}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="campo"
            className="w-full"
            disabled={salvando || carregandoMunicipios}
          >
            {salvando ? 'Criando Time...' : 'Criar Time'}
          </Button>
        </CartaoFormulario>
      </form>
    </>
  );
}
