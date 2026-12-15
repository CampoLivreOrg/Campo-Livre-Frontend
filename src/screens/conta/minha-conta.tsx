'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { AcoesSegurancaConta } from '@/components/autenticacao/acoes-seguranca-conta';
import { BotaoSair } from '@/components/autenticacao/botao-sair';
import { GuardaSessao } from '@/components/autenticacao/guarda-sessao';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useSessao } from '@/hooks/use-sessao';
import { normalizarUrlMidia } from '@/utils/url-midia';

const ROTULOS_STATUS_CONTA: Record<string, string> = {
  ATIVA: 'Ativa',
  BLOQUEADA: 'Bloqueada',
  DESATIVADA: 'Desativada',
  PENDENTE_CONFIRMACAO: 'Pendente de confirmação',
  AGUARDANDO_CONSENTIMENTO: 'Aguardando consentimento',
};

function formatarDataNascimento(valor: string | null): string {
  if (!valor) return 'Não informado';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor.trim());
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return valor;
  return data.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function mascararDocumento(value: string | null, visibleEnd = 2) {
  if (!value) return 'Não informado';
  const normalized = value.replace(/\s/g, '');
  if (normalized.length <= visibleEnd) return '•'.repeat(normalized.length);
  return `${'•'.repeat(normalized.length - visibleEnd)}${normalized.slice(-visibleEnd)}`;
}

function apresentarRg(rg: {
  numero: string | null;
  orgaoExpedidor: string | null;
  uf: string | null;
}) {
  const emissor = [rg.orgaoExpedidor, rg.uf].filter(Boolean).join('/');
  const partes = [
    rg.numero ? mascararDocumento(rg.numero) : null,
    emissor,
  ].filter(Boolean);
  return partes.length ? partes.join(' · ') : 'Não informado';
}

export function TelaMinhaConta() {
  const router = useRouter();
  const { session, signOut } = useSessao();
  const fotoUrl = normalizarUrlMidia(session?.minhaConta.fotoUrl);

  return (
    <GuardaSessao mensagem="Carregando os dados da sua conta...">
      {session ? (
        <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-green-dark uppercase">
                Área privada
              </p>
              <h1 className="mt-2 font-display text-4xl font-bold text-green-dark uppercase">
                Minha conta
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Estes dados civis são privados e não fazem parte do seu perfil
                público.
              </p>
            </div>
            <BotaoSair
              label="Sair"
              onConfirm={async () => {
                await signOut?.();
                router.replace('/login');
              }}
            />
          </div>

          <Card className="mt-7 rounded-md border-t-2 border-t-green-dark">
            <CardHeader>
              <div className="flex items-center gap-4">
                {fotoUrl ? (
                  <img
                    src={fotoUrl}
                    alt={`Foto de ${session.minhaConta.nome}`}
                    className="h-12 w-12 shrink-0 rounded-md border border-border object-cover"
                  />
                ) : null}
                <CardTitle className="font-display text-2xl text-green-dark">
                  {session.minhaConta.nome}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Nome de usuário
                  </dt>
                  <dd className="mt-1 text-sm">
                    @{session.minhaConta.nomeUsuario}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    E-mail
                  </dt>
                  <dd className="mt-1 text-sm">{session.minhaConta.email}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    CPF
                  </dt>
                  <dd className="mt-1 font-mono text-sm">
                    {mascararDocumento(session.minhaConta.cpf)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    RG
                  </dt>
                  <dd className="mt-1 font-mono text-sm">
                    {apresentarRg(session.minhaConta.rg)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Data de nascimento
                  </dt>
                  <dd className="mt-1 text-sm">
                    {formatarDataNascimento(session.minhaConta.dataNascimento)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Estado da conta
                  </dt>
                  <dd className="mt-1 text-sm">
                    {ROTULOS_STATUS_CONTA[session.minhaConta.status] ??
                      session.minhaConta.status}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <AcoesSegurancaConta />

          <section className="mt-7 border-t border-border pt-6">
            <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              Vínculos institucionais
            </p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Consulte, aceite ou recuse convites enviados por Prefeituras para
              sua conta.
            </p>
            <div className="mt-4">
              <Link
                href="/minha-conta/convites-prefeitura"
                className="inline-flex border border-border px-4 py-2 text-sm font-semibold text-navy-mid hover:border-navy-mid"
              >
                Convites de Prefeitura
              </Link>
            </div>
          </section>

          <Link
            href="/minha-area"
            className="mt-6 inline-flex text-sm font-semibold text-green-dark underline-offset-4 hover:underline"
          >
            Voltar para minha área
          </Link>
        </main>
      ) : null}
    </GuardaSessao>
  );
}
