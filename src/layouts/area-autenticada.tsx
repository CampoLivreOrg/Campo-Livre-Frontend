'use client';

import { Menu, X } from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { BotaoSair } from '@/components/autenticacao/botao-sair';
import { Iniciais } from '@/components/layout/iniciais';
import { TransicaoPagina } from '@/components/ui/transicao-pagina';
import { cn } from '@/utils/classes';

export type ItemNavegacao = { label: string; to: string; icon: LucideIcon };

type ShellTone = 'green' | 'navy';

const interactiveFocus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function isItemActive(pathname: string, to: string) {
  return pathname === to || (to !== '/' && pathname.startsWith(`${to}/`));
}

export function LayoutAreaAutenticada({
  publicItems = [],
  accountItem,
  items,
  tone,
  userName,
  userRole,
  onSignOut,
  children,
}: {
  publicItems?: ItemNavegacao[];
  accountItem?: ItemNavegacao;
  items: ItemNavegacao[];
  tone: ShellTone;
  userName: string;
  userRole: string;
  onSignOut?: () => void | Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const isNavy = tone === 'navy';
  const accentText = isNavy ? 'text-navy-dark' : 'text-green-dark';
  const activeDrawerText = isNavy ? 'text-navy-dark' : 'text-green-dark';
  const drawerBackground = isNavy ? 'bg-navy-dark' : 'bg-green-dark';
  const drawerRingOffset = isNavy
    ? 'focus-visible:ring-offset-navy-dark'
    : 'focus-visible:ring-offset-green-dark';
  const homeHref = publicItems[0]?.to ?? items[0]?.to ?? '/';

  function renderNavigation(navigationItems: ItemNavegacao[]) {
    return navigationItems.map((item) => {
      const active = isItemActive(pathname, item.to);

      return (
        <Link
          key={item.to}
          href={item.to}
          onClick={() => setMenuOpen(false)}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex min-h-12 items-center gap-3 rounded-md border border-transparent px-3.5 text-sm font-semibold transition-[background-color,color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
            active
              ? cn('border-accent bg-accent', activeDrawerText)
              : 'text-white/80 hover:border-white/15 hover:bg-white/8 hover:text-white',
          )}
        >
          <item.icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </Link>
      );
    });
  }

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  return (
    <div className="campo-canvas min-h-screen w-full bg-surface text-foreground">
      <a
        href="#conteudo-principal"
        className="sr-only z-[80] rounded-md bg-white px-4 py-2 font-semibold text-foreground shadow-lg focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Ir para o conteúdo principal
      </a>

      <header className="sticky top-0 z-40 border-b-2 border-green-dark bg-background">
        <div className="mx-auto flex min-h-16 w-full max-w-[1380px] items-center gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen(true)}
            className={cn(
              'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-green-dark bg-transparent px-3 text-sm font-semibold transition-colors duration-150 hover:bg-green-dark hover:text-white',
              accentText,
              interactiveFocus,
            )}
            aria-label="Abrir menu"
            aria-expanded={menuOpen}
            aria-controls="profile-sidebar"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          <Link
            href={homeHref}
            className={cn(
              'ml-1 min-h-11 rounded-sm px-2 py-2',
              interactiveFocus,
            )}
          >
            <p
              className={cn(
                'font-display text-2xl leading-none font-extrabold tracking-[0.015em] uppercase',
                accentText,
              )}
            >
              CampoLivre
            </p>
          </Link>

          <div className="ml-auto flex min-w-0 items-center gap-3">
            <div className="flex min-w-0 items-center gap-3 border-l-2 border-accent px-3 py-1">
              <Iniciais
                name={userName}
                tone={isNavy ? 'navy' : 'green'}
                className="h-8 w-8 text-[11px]"
              />
              <div className="hidden min-w-0 sm:block">
                <p className="max-w-44 truncate text-sm font-semibold text-foreground">
                  {userName}
                </p>
                <p className="max-w-44 truncate text-xs text-muted-foreground">
                  {userRole}
                </p>
              </div>
            </div>
            {onSignOut ? (
              <BotaoSair
                label="Sair"
                onConfirm={onSignOut}
                className={interactiveFocus}
              />
            ) : null}
          </div>
        </div>
      </header>

      <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="cl-backdrop-entrada fixed inset-0 z-[70] bg-black/45 backdrop-blur-[2px] motion-reduce:backdrop-blur-none" />
          <DialogPrimitive.Content
            id="profile-sidebar"
            className={cn(
              'cl-drawer-entrada campo-lines fixed inset-y-0 left-0 z-[71] flex h-full w-[min(88vw,360px)] flex-col overflow-hidden text-white shadow-2xl outline-none',
              drawerBackground,
            )}
            aria-label="Menu principal"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              menuButtonRef.current?.focus();
            }}
          >
            <DialogPrimitive.Title className="sr-only">
              Menu principal
            </DialogPrimitive.Title>
            <div className="menu-scroll relative z-10 flex h-full min-h-0 flex-col overflow-y-auto p-4 sm:p-5">
              <div className="mb-8 flex items-start justify-between gap-4 px-1 pt-1">
                <Link
                  href={homeHref}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-sm px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <p className="font-display text-2xl font-extrabold tracking-[0.02em] uppercase">
                    CampoLivre
                  </p>
                  <p className="mt-1 text-[0.65rem] font-semibold tracking-[0.18em] text-white/65 uppercase">
                    Futebol local, jogo aberto
                  </p>
                </Link>

                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    'flex min-h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/8 text-white transition-colors duration-150 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2',
                    drawerRingOffset,
                  )}
                  aria-label="Fechar menu lateral"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <nav className="space-y-5" aria-label="Navegação principal">
                {publicItems.length > 0 ? (
                  <section aria-labelledby="menu-publico-titulo">
                    <h2
                      id="menu-publico-titulo"
                      className="mb-2 px-3 text-[0.65rem] font-semibold tracking-[0.16em] text-white/55 uppercase"
                    >
                      Explorar
                    </h2>
                    <div className="space-y-1.5">
                      {renderNavigation(publicItems)}
                    </div>
                  </section>
                ) : null}
                <section aria-labelledby="menu-contexto-titulo">
                  <h2
                    id="menu-contexto-titulo"
                    className="mb-2 px-3 text-[0.65rem] font-semibold tracking-[0.16em] text-white/55 uppercase"
                  >
                    Minha área
                  </h2>
                  <div className="space-y-1.5">{renderNavigation(items)}</div>
                </section>
                {accountItem ? (
                  <section aria-labelledby="menu-conta-titulo">
                    <h2
                      id="menu-conta-titulo"
                      className="mb-2 px-3 text-[0.65rem] font-semibold tracking-[0.16em] text-white/55 uppercase"
                    >
                      Conta
                    </h2>
                    <div className="space-y-1.5">
                      {renderNavigation([accountItem])}
                    </div>
                  </section>
                ) : null}
              </nav>

              <div className="mt-auto border-t border-white/20 pt-4">
                <div className="flex items-center gap-3 px-2 py-2">
                  <Iniciais
                    name={userName}
                    tone={isNavy ? 'navy' : 'light'}
                    className="h-10 w-10 text-xs"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {userName}
                    </p>
                    <p className="truncate text-xs text-white/75">{userRole}</p>
                  </div>
                </div>
                {onSignOut ? (
                  <BotaoSair
                    label="Sair da conta"
                    onConfirm={async () => {
                      setMenuOpen(false);
                      await onSignOut();
                    }}
                    className="mt-2 w-full border-white/20 bg-transparent text-white hover:border-white hover:bg-white/10 hover:text-white focus-visible:ring-white"
                  />
                ) : null}
              </div>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <main id="conteudo-principal" tabIndex={-1} className="outline-none">
        <TransicaoPagina className="mx-auto w-full max-w-[1380px] space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
          {children}
        </TransicaoPagina>
      </main>
    </div>
  );
}

export function CabecalhoPerfil({
  name,
  subtitle,
  meta,
  tone = 'green',
}: {
  name: string;
  subtitle: string;
  meta: string;
  tone?: ShellTone;
}) {
  const isNavy = tone === 'navy';

  return (
    <header
      className={cn(
        'campo-lines mb-2 overflow-hidden border-y-2 text-white',
        isNavy ? 'bg-navy-dark' : 'bg-green-dark',
      )}
    >
      <div className="relative px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
        <div className="relative flex items-end justify-between gap-5">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-white/75 uppercase">
              Visão geral
            </p>
            <h1 className="text-balance font-display text-4xl leading-none font-bold tracking-[0.01em] uppercase sm:text-5xl">
              {name}
            </h1>
            <p className="mt-2 text-sm text-white/80 sm:text-base">
              {subtitle}
            </p>
            <p className="mt-2 text-xs text-white/70">{meta}</p>
          </div>
          <Iniciais
            name={name}
            tone={isNavy ? 'navy' : 'light'}
            className="hidden h-12 w-12 text-sm sm:flex"
          />
        </div>
      </div>
    </header>
  );
}
