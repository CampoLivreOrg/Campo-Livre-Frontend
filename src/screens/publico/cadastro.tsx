'use client';

import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { CampoFormulario } from '@/components/layout/campo-formulario';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  obterModoAplicacao,
  type ModoAplicacao,
} from '@/config/modo-aplicacao';
import { useAutenticacaoApi } from '@/contexts/autenticacao-api';
import { useMunicipiosApi } from '@/contexts/municipios-api';
import { LayoutAutenticacao } from '@/layouts/autenticacao';
import { ErroApi, mapearErrosDeCampo } from '@/services/api/problem-details';
import type { RespostaCadastro } from '@/types/api/autenticacao';
import type { Municipio } from '@/types/api/municipios';
import { cn } from '@/utils/classes';

const UFS_BRASIL = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

const CAMPOS_CADASTRO = [
  'nome',
  'nomeUsuario',
  'email',
  'telefone',
  'cpf',
  'rgNumero',
  'rgOrgaoExpedidor',
  'rgUf',
  'dataNascimento',
  'municipioId',
  'senha',
  'confirmarSenha',
  'termosAceitos',
] as const;

type CampoCadastro = (typeof CAMPOS_CADASTRO)[number];

function somenteDigitos(value: string): string {
  return value.replace(/\D/g, '');
}

function normalizarRg(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

function formatarCpf(value: string): string {
  const digitos = somenteDigitos(value).slice(0, 11);
  if (digitos.length <= 3) return digitos;
  if (digitos.length <= 6) return `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
  if (digitos.length <= 9) {
    return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
  }
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
}

function formatarTelefone(value: string): string {
  const digitos = somenteDigitos(value).slice(0, 11);
  if (digitos.length === 0) return '';
  if (digitos.length <= 2) return `(${digitos}`;
  if (digitos.length <= 6)
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

function senhaAtendePolitica(value: string): boolean {
  return (
    value.length >= 8 &&
    value.length <= 128 &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9]/.test(value)
  );
}

function mensagemCadastro(error: unknown): string {
  if (error instanceof ErroApi) {
    const mensagens: Record<string, string> = {
      DADOS_INVALIDOS:
        error.problem.erros?.[0]?.mensagem ??
        'Revise os dados informados e tente novamente.',
      EMAIL_INDISPONIVEL: 'Este e-mail não está disponível.',
      NOME_USUARIO_INDISPONIVEL: 'Este nome de usuário não está disponível.',
      CPF_INDISPONIVEL: 'Este CPF já está associado a uma conta.',
      RG_INDISPONIVEL: 'Este RG já está associado a uma conta.',
      MUNICIPIO_NAO_ENCONTRADO: 'O município informado não está disponível.',
      MUNICIPIO_INATIVO: 'O município informado não está disponível.',
      TERMOS_NAO_ACEITOS: 'É necessário aceitar os termos de uso.',
      LIMITE_EXCEDIDO:
        'Muitas tentativas foram realizadas. Aguarde antes de tentar novamente.',
    };
    const mensagem = mensagens[error.problem.codigo ?? ''];
    if (mensagem) return mensagem;
  }
  return 'Não foi possível iniciar o cadastro agora. Tente novamente.';
}

function mapearErroApiParaCampos(
  error: unknown,
): Partial<Record<CampoCadastro, string>> {
  if (!(error instanceof ErroApi)) return {};
  const mapeados = mapearErrosDeCampo(error.problem, CAMPOS_CADASTRO);
  const codigo = error.problem.codigo ?? '';
  if (codigo === 'EMAIL_INDISPONIVEL' && !mapeados.email) {
    mapeados.email = 'Este e-mail não está disponível.';
  } else if (codigo === 'NOME_USUARIO_INDISPONIVEL' && !mapeados.nomeUsuario) {
    mapeados.nomeUsuario = 'Este nome de usuário não está disponível.';
  } else if (codigo === 'CPF_INDISPONIVEL' && !mapeados.cpf) {
    mapeados.cpf = 'Este CPF já está associado a uma conta.';
  } else if (codigo === 'RG_INDISPONIVEL' && !mapeados.rgNumero) {
    mapeados.rgNumero = 'Este RG já está associado a uma conta.';
  } else if (
    (codigo === 'MUNICIPIO_NAO_ENCONTRADO' || codigo === 'MUNICIPIO_INATIVO') &&
    !mapeados.municipioId
  ) {
    mapeados.municipioId = 'O município informado não está disponível.';
  } else if (codigo === 'TERMOS_NAO_ACEITOS' && !mapeados.termosAceitos) {
    mapeados.termosAceitos = 'É necessário aceitar os termos de uso.';
  }
  return mapeados;
}

export function TelaCadastro({
  modo = obterModoAplicacao(),
}: {
  modo?: ModoAplicacao;
}) {
  const api = useAutenticacaoApi();
  const municipiosApi = useMunicipiosApi();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [errosCampos, setErrosCampos] = useState<
    Partial<Record<CampoCadastro, string>>
  >({});
  const [cadastro, setCadastro] = useState<RespostaCadastro | null>(null);
  const [emailCadastro, setEmailCadastro] = useState('');
  const [reenvio, setReenvio] = useState<string | null>(null);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [municipioId, setMunicipioId] = useState('');
  const [cpf, setCpf] = useState('');
  const [telefone, setTelefone] = useState('');
  const [rgUf, setRgUf] = useState('');
  const [carregandoMunicipios, setCarregandoMunicipios] = useState(true);
  const [erroMunicipios, setErroMunicipios] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    municipiosApi
      .listarMunicipios({ pagina: 1, tamanho: 100 })
      .then((pagina) => {
        if (!ativo) return;
        setMunicipios(pagina.itens);
      })
      .catch(() => {
        if (ativo) {
          setErroMunicipios(
            'Não foi possível carregar os municípios disponíveis.',
          );
        }
      })
      .finally(() => {
        if (ativo) setCarregandoMunicipios(false);
      });

    return () => {
      ativo = false;
    };
  }, [municipiosApi]);

  function limparErroCampo(campo: CampoCadastro) {
    setErrosCampos((atual) => {
      if (!atual[campo]) return atual;
      const proximo = { ...atual };
      delete proximo[campo];
      return proximo;
    });
  }

  if (cadastro) {
    return (
      <LayoutAutenticacao>
        <div aria-live="polite">
          <CheckCircle2 className="h-9 w-9 text-success" aria-hidden="true" />
          <p className="mt-6 mb-3 text-xs font-semibold tracking-[0.14em] text-green-dark uppercase">
            Cadastro iniciado
          </p>
          <h1 className="font-display text-3xl font-semibold text-foreground">
            Confirme seu e-mail
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Enviamos um link de confirmação para{' '}
            <strong className="text-foreground">{emailCadastro}</strong>. A
            conta ainda não está ativa — acesse o link enviado para concluir a
            confirmação.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-6"
            onClick={async () => {
              setReenvio(null);
              try {
                await api.reenviarConfirmacaoEmail(emailCadastro);
                setReenvio('Um novo envio foi solicitado.');
              } catch {
                setReenvio('Não foi possível solicitar um novo envio agora.');
              }
            }}
          >
            Reenviar confirmação
          </Button>
          {reenvio ? (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              {reenvio}
            </p>
          ) : null}
          {modo === 'prototipo' ? (
            <Link
              href={`/confirmar-email?token=${encodeURIComponent(`prototipo:${cadastro.cadastroId}`)}`}
              className="mt-6 block text-sm font-semibold text-green-dark underline-offset-4 hover:underline"
            >
              Abrir confirmação simulada
            </Link>
          ) : null}
        </div>
      </LayoutAutenticacao>
    );
  }

  return (
    <LayoutAutenticacao>
      <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-green-dark uppercase">
        Nova conta pessoal
      </p>
      <h1 className="font-display text-3xl font-semibold tracking-[-0.025em] text-foreground">
        Crie sua conta
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Preencha seus dados abaixo para participar de times, campeonatos e
        partidas no CampoLivre.
      </p>

      <form
        noValidate
        className="mt-8 space-y-5"
        onSubmit={async (event) => {
          event.preventDefault();
          if (enviando) return;
          const form = new FormData(event.currentTarget);
          const nome = String(form.get('nome') ?? '').trim();
          const nomeUsuario = String(form.get('nomeUsuario') ?? '').trim();
          const email = String(form.get('email') ?? '')
            .trim()
            .toLowerCase();
          const telefoneDigitos = somenteDigitos(telefone);
          const cpfDigitos = somenteDigitos(cpf);
          const rgNumero = normalizarRg(String(form.get('rgNumero') ?? ''));
          const rgOrgaoExpedidor = String(
            form.get('rgOrgaoExpedidor') ?? '',
          ).trim();
          const rgUfNormalizado = rgUf.trim().toUpperCase();
          const dataNascimento = String(form.get('dataNascimento') ?? '');
          const senha = String(form.get('senha') ?? '');
          const confirmacao = String(form.get('confirmarSenha') ?? '');
          const termosAceitos = form.get('termosAceitos') === 'on';

          const novosErros: Partial<Record<CampoCadastro, string>> = {};
          if (nome.length < 3) {
            novosErros.nome =
              'Informe seu nome completo (mínimo 3 caracteres).';
          }
          if (
            nomeUsuario.length < 3 ||
            nomeUsuario.length > 30 ||
            !/^[A-Za-z0-9._-]+$/.test(nomeUsuario)
          ) {
            novosErros.nomeUsuario =
              'Use de 3 a 30 caracteres (letras, números, ponto, hífen ou underline).';
          }
          if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            novosErros.email = 'Informe um endereço de e-mail válido.';
          }
          if (
            telefoneDigitos.length > 0 &&
            (telefoneDigitos.length < 10 || telefoneDigitos.length > 13)
          ) {
            novosErros.telefone =
              'Informe um telefone com DDD (10 ou 11 dígitos) ou deixe em branco.';
          }
          if (cpfDigitos.length !== 11) {
            novosErros.cpf = 'Informe um CPF com 11 dígitos.';
          }
          if (rgNumero.length < 4 || rgNumero.length > 20) {
            novosErros.rgNumero = 'Informe um número de RG válido.';
          }
          if (!rgOrgaoExpedidor) {
            novosErros.rgOrgaoExpedidor =
              'Informe o órgão expedidor (ex.: SSP).';
          }
          if (!/^[A-Z]{2}$/.test(rgUfNormalizado)) {
            novosErros.rgUf = 'Selecione a UF do RG.';
          }
          if (!dataNascimento) {
            novosErros.dataNascimento = 'Informe sua data de nascimento.';
          }
          if (!municipioId) {
            novosErros.municipioId = 'Selecione um município.';
          }
          if (!senhaAtendePolitica(senha)) {
            novosErros.senha =
              'A senha deve ter de 8 a 128 caracteres, com maiúscula, minúscula, número e símbolo.';
          }
          if (senha !== confirmacao) {
            novosErros.confirmarSenha = 'As senhas informadas não coincidem.';
          }
          if (!termosAceitos) {
            novosErros.termosAceitos = 'É necessário aceitar os termos de uso.';
          }

          if (Object.keys(novosErros).length > 0) {
            setErrosCampos(novosErros);
            setErro('Revise os campos destacados antes de continuar.');
            return;
          }

          setErro(null);
          setErrosCampos({});
          setEnviando(true);
          try {
            const response = await api.cadastrar({
              nome,
              nomeUsuario,
              email,
              telefone: telefoneDigitos || null,
              cpf: cpfDigitos,
              rgNumero,
              rgOrgaoExpedidor,
              rgUf: rgUfNormalizado,
              dataNascimento,
              municipioId,
              senha,
              termosAceitos: true,
            });
            setEmailCadastro(email);
            setCadastro(response);
          } catch (error) {
            const errosApi = mapearErroApiParaCampos(error);
            setErrosCampos(errosApi);
            setErro(mensagemCadastro(error));
          } finally {
            setEnviando(false);
          }
        }}
      >
        <CampoFormulario label="Nome completo" htmlFor="nome-completo-field">
          <Input
            id="nome-completo-field"
            name="nome"
            autoComplete="name"
            placeholder="Ex.: João Silva"
            maxLength={120}
            aria-invalid={Boolean(errosCampos.nome)}
            aria-describedby={errosCampos.nome ? 'erro-nome' : undefined}
            className={errosCampos.nome ? 'border-destructive' : undefined}
            onChange={() => limparErroCampo('nome')}
            required
          />
          {errosCampos.nome ? (
            <p
              id="erro-nome"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {errosCampos.nome}
            </p>
          ) : null}
        </CampoFormulario>

        <CampoFormulario label="Nome de usuário" htmlFor="nome-usuario-field">
          <Input
            id="nome-usuario-field"
            name="nomeUsuario"
            autoComplete="username"
            placeholder="Ex.: joao_silva"
            maxLength={30}
            aria-invalid={Boolean(errosCampos.nomeUsuario)}
            aria-describedby={
              errosCampos.nomeUsuario ? 'erro-nome-usuario' : undefined
            }
            className={
              errosCampos.nomeUsuario ? 'border-destructive' : undefined
            }
            onChange={() => limparErroCampo('nomeUsuario')}
            required
          />
          {errosCampos.nomeUsuario ? (
            <p
              id="erro-nome-usuario"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {errosCampos.nomeUsuario}
            </p>
          ) : null}
        </CampoFormulario>

        <CampoFormulario label="E-mail" htmlFor="e-mail-field">
          <Input
            id="e-mail-field"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="seu@email.com"
            maxLength={254}
            aria-invalid={Boolean(errosCampos.email)}
            aria-describedby={errosCampos.email ? 'erro-email' : undefined}
            className={errosCampos.email ? 'border-destructive' : undefined}
            onChange={() => limparErroCampo('email')}
            required
          />
          {errosCampos.email ? (
            <p
              id="erro-email"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {errosCampos.email}
            </p>
          ) : null}
        </CampoFormulario>

        <CampoFormulario label="Telefone (opcional)" htmlFor="telefone-field">
          <Input
            id="telefone-field"
            name="telefone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="(16) 99999-9999"
            maxLength={15}
            value={telefone}
            aria-invalid={Boolean(errosCampos.telefone)}
            aria-describedby={
              errosCampos.telefone ? 'erro-telefone' : undefined
            }
            className={errosCampos.telefone ? 'border-destructive' : undefined}
            onChange={(event) => {
              setTelefone(formatarTelefone(event.target.value));
              limparErroCampo('telefone');
            }}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Opcional. Informe DDD + número (somente dígitos são enviados).
          </p>
          {errosCampos.telefone ? (
            <p
              id="erro-telefone"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {errosCampos.telefone}
            </p>
          ) : null}
        </CampoFormulario>

        <div className="grid gap-5 sm:grid-cols-2">
          <CampoFormulario label="CPF" htmlFor="cpf-field">
            <Input
              id="cpf-field"
              name="cpf"
              inputMode="numeric"
              placeholder="000.000.000-00"
              maxLength={14}
              value={cpf}
              aria-invalid={Boolean(errosCampos.cpf)}
              aria-describedby={errosCampos.cpf ? 'erro-cpf' : undefined}
              className={errosCampos.cpf ? 'border-destructive' : undefined}
              onChange={(event) => {
                setCpf(formatarCpf(event.target.value));
                limparErroCampo('cpf');
              }}
              required
            />
            {errosCampos.cpf ? (
              <p
                id="erro-cpf"
                role="alert"
                className="mt-1 text-xs text-destructive"
              >
                {errosCampos.cpf}
              </p>
            ) : null}
          </CampoFormulario>

          <CampoFormulario label="Número do RG" htmlFor="rg-field">
            <Input
              id="rg-field"
              name="rgNumero"
              placeholder="Ex.: 12.345.678-9"
              maxLength={20}
              aria-invalid={Boolean(errosCampos.rgNumero)}
              aria-describedby={errosCampos.rgNumero ? 'erro-rg' : undefined}
              className={
                errosCampos.rgNumero ? 'border-destructive' : undefined
              }
              onChange={() => limparErroCampo('rgNumero')}
              required
            />
            {errosCampos.rgNumero ? (
              <p
                id="erro-rg"
                role="alert"
                className="mt-1 text-xs text-destructive"
              >
                {errosCampos.rgNumero}
              </p>
            ) : null}
          </CampoFormulario>
        </div>

        <div className="grid gap-5 sm:grid-cols-[1fr_6.5rem]">
          <CampoFormulario label="Órgão expedidor" htmlFor="rg-orgao-field">
            <Input
              id="rg-orgao-field"
              name="rgOrgaoExpedidor"
              placeholder="SSP"
              maxLength={20}
              aria-invalid={Boolean(errosCampos.rgOrgaoExpedidor)}
              aria-describedby={
                errosCampos.rgOrgaoExpedidor ? 'erro-rg-orgao' : undefined
              }
              className={
                errosCampos.rgOrgaoExpedidor ? 'border-destructive' : undefined
              }
              onChange={() => limparErroCampo('rgOrgaoExpedidor')}
              required
            />
            {errosCampos.rgOrgaoExpedidor ? (
              <p
                id="erro-rg-orgao"
                role="alert"
                className="mt-1 text-xs text-destructive"
              >
                {errosCampos.rgOrgaoExpedidor}
              </p>
            ) : null}
          </CampoFormulario>

          <CampoFormulario label="UF do RG" htmlFor="rg-uf-field">
            <select
              id="rg-uf-field"
              name="rgUf"
              value={rgUf}
              aria-invalid={Boolean(errosCampos.rgUf)}
              aria-describedby={errosCampos.rgUf ? 'erro-rg-uf' : undefined}
              className={cn(
                'flex h-10 w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm',
                errosCampos.rgUf && 'border-destructive',
              )}
              onChange={(event) => {
                setRgUf(event.target.value);
                limparErroCampo('rgUf');
              }}
              required
            >
              <option value="">UF</option>
              {UFS_BRASIL.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
            {errosCampos.rgUf ? (
              <p
                id="erro-rg-uf"
                role="alert"
                className="mt-1 text-xs text-destructive"
              >
                {errosCampos.rgUf}
              </p>
            ) : null}
          </CampoFormulario>
        </div>

        <CampoFormulario label="Data de nascimento" htmlFor="nascimento-field">
          <Input
            id="nascimento-field"
            name="dataNascimento"
            type="date"
            aria-invalid={Boolean(errosCampos.dataNascimento)}
            aria-describedby={
              errosCampos.dataNascimento ? 'erro-nascimento' : undefined
            }
            className={
              errosCampos.dataNascimento ? 'border-destructive' : undefined
            }
            onChange={() => limparErroCampo('dataNascimento')}
            required
          />
          {errosCampos.dataNascimento ? (
            <p
              id="erro-nascimento"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {errosCampos.dataNascimento}
            </p>
          ) : null}
        </CampoFormulario>

        <CampoFormulario label="Município" htmlFor="municipio-field">
          <select
            id="municipio-field"
            name="municipioId"
            className={cn(
              'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm',
              errosCampos.municipioId && 'border-destructive',
            )}
            value={municipioId}
            aria-invalid={Boolean(errosCampos.municipioId)}
            aria-describedby={
              errosCampos.municipioId ? 'erro-municipio' : undefined
            }
            onChange={(event) => {
              setMunicipioId(event.target.value);
              limparErroCampo('municipioId');
            }}
            disabled={carregandoMunicipios || Boolean(erroMunicipios)}
            required
          >
            <option value="">
              {carregandoMunicipios
                ? 'Carregando municípios...'
                : 'Selecione um município'}
            </option>
            {municipios.map((municipio) => (
              <option key={municipio.id} value={municipio.id}>
                {municipio.nome} — {municipio.uf}
              </option>
            ))}
          </select>
          {errosCampos.municipioId ? (
            <p
              id="erro-municipio"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {errosCampos.municipioId}
            </p>
          ) : null}
          {erroMunicipios ? (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {erroMunicipios}
            </p>
          ) : null}
        </CampoFormulario>

        <CampoFormulario label="Senha" htmlFor="senha-field">
          <Input
            id="senha-field"
            name="senha"
            type="password"
            autoComplete="new-password"
            placeholder="Crie uma senha forte"
            minLength={8}
            maxLength={128}
            aria-invalid={Boolean(errosCampos.senha)}
            aria-describedby={errosCampos.senha ? 'erro-senha' : 'regras-senha'}
            className={errosCampos.senha ? 'border-destructive' : undefined}
            onChange={() => limparErroCampo('senha')}
            required
          />
          <p id="regras-senha" className="mt-1 text-xs text-muted-foreground">
            De 8 a 128 caracteres, com letra maiúscula, minúscula, número e
            símbolo (ex.: !@#).
          </p>
          {errosCampos.senha ? (
            <p
              id="erro-senha"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {errosCampos.senha}
            </p>
          ) : null}
        </CampoFormulario>

        <CampoFormulario
          label="Confirmar senha"
          htmlFor="confirmar-senha-field"
        >
          <Input
            id="confirmar-senha-field"
            name="confirmarSenha"
            type="password"
            autoComplete="new-password"
            placeholder="Repita a senha"
            minLength={8}
            maxLength={128}
            aria-invalid={Boolean(errosCampos.confirmarSenha)}
            aria-describedby={
              errosCampos.confirmarSenha ? 'erro-confirmar-senha' : undefined
            }
            className={
              errosCampos.confirmarSenha ? 'border-destructive' : undefined
            }
            onChange={() => limparErroCampo('confirmarSenha')}
            required
          />
          {errosCampos.confirmarSenha ? (
            <p
              id="erro-confirmar-senha"
              role="alert"
              className="mt-1 text-xs text-destructive"
            >
              {errosCampos.confirmarSenha}
            </p>
          ) : null}
        </CampoFormulario>

        <div>
          <label className="flex items-start gap-3 text-sm text-muted-foreground">
            <input
              name="termosAceitos"
              type="checkbox"
              aria-invalid={Boolean(errosCampos.termosAceitos)}
              onChange={() => limparErroCampo('termosAceitos')}
              required
              className="mt-1"
            />
            <span>Aceito os termos de uso</span>
          </label>
          {errosCampos.termosAceitos ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errosCampos.termosAceitos}
            </p>
          ) : null}
        </div>

        {erro ? (
          <p role="alert" className="text-sm text-destructive">
            {erro}
          </p>
        ) : null}

        <Button
          variant="campo"
          type="submit"
          disabled={enviando || carregandoMunicipios || Boolean(erroMunicipios)}
          className="h-11 w-full"
        >
          {enviando ? 'Criando…' : 'Criar conta pessoal'}
        </Button>
      </form>

      <p className="mt-8 border-t border-border pt-6 text-sm text-muted-foreground">
        Já participa do CampoLivre?{' '}
        <Link
          href="/login"
          className="font-display font-semibold text-green-mid"
        >
          Acessar minha conta
        </Link>
      </p>
    </LayoutAutenticacao>
  );
}
