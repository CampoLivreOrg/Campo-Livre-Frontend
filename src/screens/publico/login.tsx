'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { CampoFormulario } from '@/components/layout/campo-formulario';
import { LinkReativarConta } from '@/components/autenticacao/link-reativar-conta';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSessao } from '@/hooks/use-sessao';
import { LayoutAutenticacao } from '@/layouts/autenticacao';
import { ErroApi, mapearErrosDeCampo } from '@/services/api/problem-details';
import { obterDestinoPosLogin } from '@/services/autenticacao/navegacao-sessao';

function resolverReturnToSeguro(): string | null {
  if (typeof window === 'undefined') return null;
  const candidato = new URLSearchParams(window.location.search)
    .get('returnTo')
    ?.trim();
  if (
    !candidato ||
    !candidato.startsWith('/') ||
    candidato.startsWith('//') ||
    candidato.includes('\\')
  ) {
    return null;
  }
  if (
    candidato === '/login' ||
    candidato.startsWith('/login?') ||
    candidato === '/cadastro' ||
    candidato.startsWith('/conta-desativada')
  ) {
    return null;
  }
  return candidato;
}

function mensagemLogin(error: unknown): string {
  if (error instanceof ErroApi) {
    if (error.problem.codigo === 'CREDENCIAIS_INVALIDAS') {
      return 'E-mail ou senha inválidos.';
    }
    if (error.problem.codigo === 'EMAIL_NAO_CONFIRMADO') {
      return 'Confirme seu e-mail antes de entrar.';
    }
    if (error.problem.codigo === 'CONTA_INAPTA') {
      return 'Esta conta está desativada ou indisponível para acesso.';
    }
    if (error.problem.status === 429) {
      return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    }
  }
  return 'Não foi possível entrar agora. Verifique sua conexão e tente novamente.';
}

export function TelaLogin() {
  const router = useRouter();
  const { hydrated, status, signIn, erroSessao } = useSessao();
  const [erro, setErro] = useState<string | null>(null);
  const [errosCampos, setErrosCampos] = useState<
    Partial<Record<'email' | 'senha', string>>
  >({});
  const submitting = status === 'autenticando';

  return (
    <LayoutAutenticacao>
      <div className="flex h-full flex-col justify-center py-2">
        <div className="mb-7">
          <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-green-dark uppercase">
            Bem-vindo de volta
          </p>

          <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">
            Entre no CampoLivre
          </h1>

          <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
            Acesse sua conta para realizar ações que dependem da sua identidade.
          </p>
        </div>

        {erroSessao ? (
          <p
            role="status"
            className="mb-4 border-l-2 border-warning bg-warning/10 px-3 py-2 text-sm text-foreground"
          >
            {erroSessao}
          </p>
        ) : null}

        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (submitting) return;
            setErro(null);
            setErrosCampos({});
            const formData = new FormData(event.currentTarget);
            const email = String(formData.get('email') ?? '');
            const senha = String(formData.get('senha') ?? '');

            try {
              const session = await signIn(email, senha);
              const destinoSeguro = resolverReturnToSeguro();
              router.push(destinoSeguro ?? obterDestinoPosLogin(null, session));
            } catch (error) {
              const errosMapeados =
                error instanceof ErroApi
                  ? mapearErrosDeCampo(error.problem, [
                      'email',
                      'senha',
                    ] as const)
                  : {};
              setErrosCampos(errosMapeados);
              setErro(
                Object.keys(errosMapeados).length > 0
                  ? null
                  : mensagemLogin(error),
              );
            }
          }}
        >
          <CampoFormulario label="E-mail" htmlFor="e-mail-field">
            <Input
              id="e-mail-field"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={Boolean(errosCampos.email)}
              aria-describedby={errosCampos.email ? 'erro-email' : undefined}
              placeholder="seu@email.com"
              className={errosCampos.email ? 'h-11 border-destructive' : 'h-11'}
            />
            {errosCampos.email ? (
              <p id="erro-email" className="text-sm text-destructive">
                {errosCampos.email}
              </p>
            ) : null}
          </CampoFormulario>

          <div>
            <CampoFormulario label="Senha" htmlFor="senha-field">
              <Input
                id="senha-field"
                name="senha"
                type="password"
                autoComplete="current-password"
                required
                aria-invalid={Boolean(errosCampos.senha)}
                aria-describedby={errosCampos.senha ? 'erro-senha' : undefined}
                placeholder="Digite sua senha"
                className={
                  errosCampos.senha ? 'h-11 border-destructive' : 'h-11'
                }
              />
              {errosCampos.senha ? (
                <p id="erro-senha" className="text-sm text-destructive">
                  {errosCampos.senha}
                </p>
              ) : null}
            </CampoFormulario>

            <div className="mt-1.5 text-right">
              <Link
                href="/recuperar-senha"
                className="text-xs font-medium text-green-dark underline-offset-4 hover:underline sm:text-sm"
              >
                Esqueci minha senha
              </Link>
            </div>
          </div>

          {erro ? (
            <p role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          ) : null}

          <Button
            variant="campo"
            type="submit"
            disabled={!hydrated || submitting}
            className="group mt-2 h-11 w-full"
          >
            <span>{submitting ? 'Entrando…' : 'Entrar'}</span>
            {!submitting ? (
              <ArrowRight
                className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            ) : null}
          </Button>
        </form>

        <div className="mt-7 border-t border-border pt-5">
          <p className="text-sm text-muted-foreground">
            Ainda não faz parte do CampoLivre?
          </p>

          <Link
            href="/cadastro"
            className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-green-dark underline-offset-4 hover:underline"
          >
            Criar minha conta
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <LinkReativarConta />
        </div>
      </div>
    </LayoutAutenticacao>
  );
}
