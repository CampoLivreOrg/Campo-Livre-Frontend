'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { CampoFormulario } from '@/components/layout/campo-formulario';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCampeonatosApi } from '@/contexts/campeonatos-api';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import { usePrefeiturasApi } from '@/contexts/prefeituras-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type { FormatoCampeonato } from '@/types/api/campeonatos';
import type { Municipio } from '@/types/api/municipios';
import type { PrefeituraDaConta } from '@/types/api/prefeituras';

function novaChaveIdempotencia() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `campeonato-${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
}

function dataHojeIso(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function TelaCriarCampeonato() {
  const router = useRouter();
  const campeonatosApi = useCampeonatosApi();
  const municipiosApi = useMunicipiosApi();
  const prefeiturasApi = usePrefeiturasApi();
  const { session, executarAutenticado } = useSessao();
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [prefeituras, setPrefeituras] = useState<PrefeituraDaConta[]>([]);
  const [municipioId, setMunicipioId] = useState('');
  const [contexto, setContexto] = useState('PESSOAL');
  const [formato, setFormato] = useState<FormatoCampeonato>('PONTOS_CORRIDOS');
  const [carregandoContextos, setCarregandoContextos] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [erroMunicipio, setErroMunicipio] = useState<string | null>(null);
  const [erroDataInicio, setErroDataInicio] = useState<string | null>(null);
  const chaveTentativa = useRef(novaChaveIdempotencia());
  const hojeIso = dataHojeIso();

  useEffect(() => {
    if (!session) return;
    let ativo = true;
    Promise.all([
      municipiosApi.listarMunicipios({ pagina: 1, tamanho: 100 }),
      executarAutenticado((accessToken) =>
        prefeiturasApi.listarMinhasPrefeituras(accessToken, 1, 100),
      ),
    ])
      .then(([paginaMunicipios, paginaPrefeituras]) => {
        if (!ativo) return;
        setMunicipios(paginaMunicipios.itens);
        setPrefeituras(
          paginaPrefeituras.itens.filter(
            (vinculo) => vinculo.prefeitura.status === 'ATIVA',
          ),
        );
        const cidadeUsuario = session.account.city?.trim();
        const municipioUsuario = cidadeUsuario
          ? paginaMunicipios.itens.find(
              (item) => `${item.nome}, ${item.uf}` === cidadeUsuario,
            )
          : undefined;
        if (municipioUsuario) {
          setMunicipioId((atual) => atual || municipioUsuario.id);
        }
      })
      .catch(() => {
        if (ativo)
          setErro(
            'Não foi possível carregar Municípios e contextos institucionais.',
          );
      })
      .finally(() => {
        if (ativo) setCarregandoContextos(false);
      });

    return () => {
      ativo = false;
    };
  }, [executarAutenticado, municipiosApi, prefeiturasApi, session]);

  const prefeituraSelecionada = prefeituras.find(
    (vinculo) => vinculo.prefeitura.id === contexto,
  );

  return (
    <>
      <CabecalhoPagina
        title="Novo Campeonato"
        subtitle="Crie a competição com os dados essenciais e continue a configuração no workspace."
      />

      {erro && !municipios.length ? (
        <EstadoRecurso
          kind="error"
          title="Contextos indisponíveis"
          description={erro}
        />
      ) : null}

      <form
        noValidate
        className="mt-6 max-w-2xl space-y-5 border-t border-border pt-6"
        onSubmit={async (event) => {
          event.preventDefault();
          if (enviando) return;
          const dados = new FormData(event.currentTarget);
          const nome = String(dados.get('nome') ?? '').trim();
          const inicioPrevistoEm = String(
            dados.get('inicioPrevistoEm') ?? '',
          ).trim();

          let invalido = false;
          if (!nome) {
            setErroNome('Informe o nome do campeonato.');
            invalido = true;
          } else {
            setErroNome(null);
          }
          if (!municipioId) {
            setErroMunicipio('Selecione um município.');
            invalido = true;
          } else {
            setErroMunicipio(null);
          }
          if (!inicioPrevistoEm) {
            setErroDataInicio('Informe a data prevista de início.');
            invalido = true;
          } else if (inicioPrevistoEm < dataHojeIso()) {
            setErroDataInicio(
              'A data prevista de início não pode estar no passado.',
            );
            invalido = true;
          } else {
            setErroDataInicio(null);
          }

          if (invalido) return;

          setErro(null);
          setEnviando(true);
          try {
            const resultado = await executarAutenticado((accessToken) =>
              campeonatosApi.criarCampeonato(
                accessToken,
                {
                  nome,
                  municipioId,
                  contexto: prefeituraSelecionada ? 'PREFEITURA' : 'PESSOAL',
                  prefeituraId: prefeituraSelecionada?.prefeitura.id ?? null,
                  formato,
                  inicioPrevistoEm,
                },
                chaveTentativa.current,
              ),
            );
            chaveTentativa.current = novaChaveIdempotencia();
            router.push(`/organizador/campeonato/${resultado.id}`);
          } catch (erroCapturado: unknown) {
            if (
              erroCapturado instanceof ErroApi &&
              erroCapturado.problem.detail
            ) {
              setErro(erroCapturado.problem.detail);
            } else {
              setErro(
                'Não foi possível criar o campeonato. Revise os dados e tente novamente.',
              );
            }
          } finally {
            setEnviando(false);
          }
        }}
      >
        <CampoFormulario label="Nome do campeonato" htmlFor="nome-campeonato">
          <Input
            id="nome-campeonato"
            name="nome"
            required
            minLength={1}
            aria-invalid={erroNome ? 'true' : undefined}
            className={
              erroNome
                ? 'border-destructive focus-visible:ring-destructive'
                : undefined
            }
            onChange={() => setErroNome(null)}
          />
          {erroNome ? (
            <p
              role="alert"
              className="mt-1 text-xs font-medium text-destructive"
            >
              {erroNome}
            </p>
          ) : null}
        </CampoFormulario>

        <CampoFormulario
          label="Contexto responsável"
          htmlFor="contexto-responsavel"
        >
          <select
            id="contexto-responsavel"
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={contexto}
            onChange={(event) => {
              const valor = event.target.value;
              setContexto(valor);
              const prefeitura = prefeituras.find(
                (item) => item.prefeitura.id === valor,
              );
              if (prefeitura) {
                setMunicipioId(prefeitura.prefeitura.municipio.id);
                setErroMunicipio(null);
              }
            }}
            disabled={carregandoContextos}
          >
            <option value="PESSOAL">
              Pessoal — {session?.account.name ?? 'Conta pessoal'}
            </option>
            {prefeituras.map((vinculo) => (
              <option key={vinculo.membroId} value={vinculo.prefeitura.id}>
                {vinculo.prefeitura.nomeOficial}
              </option>
            ))}
          </select>
        </CampoFormulario>

        <CampoFormulario label="Município" htmlFor="municipio-campeonato">
          <select
            id="municipio-campeonato"
            aria-invalid={erroMunicipio ? 'true' : undefined}
            className={`h-10 w-full rounded-md border bg-background px-3 text-sm ${
              erroMunicipio ? 'border-destructive' : 'border-input'
            }`}
            value={municipioId}
            onChange={(event) => {
              setMunicipioId(event.target.value);
              setErroMunicipio(null);
            }}
            disabled={carregandoContextos || Boolean(prefeituraSelecionada)}
            required
          >
            <option value="">Selecione um município</option>
            {municipios.map((municipio) => (
              <option key={municipio.id} value={municipio.id}>
                {municipio.nome} — {municipio.uf}
              </option>
            ))}
          </select>
          {erroMunicipio ? (
            <p
              role="alert"
              className="mt-1 text-xs font-medium text-destructive"
            >
              {erroMunicipio}
            </p>
          ) : null}
        </CampoFormulario>

        <CampoFormulario
          label="Formato pretendido"
          htmlFor="formato-campeonato"
        >
          <select
            id="formato-campeonato"
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={formato}
            onChange={(event) =>
              setFormato(event.target.value as FormatoCampeonato)
            }
          >
            <option value="PONTOS_CORRIDOS">Pontos corridos</option>
            <option value="MATA_MATA">Mata-mata</option>
            <option value="GRUPOS_E_MATA_MATA">Grupos e mata-mata</option>
          </select>
        </CampoFormulario>

        <CampoFormulario
          label="Data prevista de início"
          htmlFor="inicio-previsto"
        >
          <Input
            id="inicio-previsto"
            name="inicioPrevistoEm"
            type="date"
            min={hojeIso}
            required
            aria-invalid={erroDataInicio ? 'true' : undefined}
            className={
              erroDataInicio
                ? 'border-destructive focus-visible:ring-destructive'
                : undefined
            }
            onChange={() => setErroDataInicio(null)}
          />
          {erroDataInicio ? (
            <p
              role="alert"
              className="mt-1 text-xs font-medium text-destructive"
            >
              {erroDataInicio}
            </p>
          ) : null}
        </CampoFormulario>

        {erro ? (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {erro}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="campo"
          disabled={carregandoContextos || enviando}
        >
          {enviando ? 'Criando campeonato...' : 'Criar campeonato'}
        </Button>
      </form>
    </>
  );
}
