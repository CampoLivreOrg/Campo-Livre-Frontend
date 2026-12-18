'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type EstadoNavegacao = {
  origem: string;
  largura: number;
};

const TEMPO_LIMITE_MS = 5000;
const TEMPO_SAIDA_MS = 240;

export function BarraProgressoNavegacao() {
  const pathname = usePathname();
  const [navegacao, setNavegacao] = useState<EstadoNavegacao | null>(null);
  const timersRef = useRef<number[]>([]);

  function limparTimers() {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }

  useEffect(() => {
    function aoClicar(evento: MouseEvent) {
      if (
        evento.defaultPrevented ||
        evento.button !== 0 ||
        evento.metaKey ||
        evento.ctrlKey ||
        evento.shiftKey ||
        evento.altKey
      ) {
        return;
      }

      const alvo = evento.target;
      if (!(alvo instanceof Element)) return;

      const link = alvo.closest('a[href]');
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== '_self') return;
      if (link.hasAttribute('download')) return;

      const href = link.getAttribute('href');
      if (!href || !href.startsWith('/') || href.startsWith('//')) return;

      let destino: URL;
      try {
        destino = new URL(link.href, window.location.origin);
      } catch {
        return;
      }

      if (destino.origin !== window.location.origin) return;
      if (destino.pathname === pathname) return;

      limparTimers();
      setNavegacao({ origem: pathname, largura: 28 });

      timersRef.current.push(
        window.setTimeout(
          () =>
            setNavegacao((atual) => (atual ? { ...atual, largura: 68 } : null)),
          120,
        ),
        window.setTimeout(
          () =>
            setNavegacao((atual) => (atual ? { ...atual, largura: 86 } : null)),
          550,
        ),
        window.setTimeout(() => setNavegacao(null), TEMPO_LIMITE_MS),
      );
    }

    document.addEventListener('click', aoClicar, true);
    return () => {
      document.removeEventListener('click', aoClicar, true);
      limparTimers();
    };
  }, [pathname]);

  const concluindo = navegacao !== null && navegacao.origem !== pathname;

  useEffect(() => {
    if (!concluindo) return;

    limparTimers();
    const id = window.setTimeout(() => setNavegacao(null), TEMPO_SAIDA_MS);
    timersRef.current.push(id);

    return () => {
      window.clearTimeout(id);
    };
  }, [concluindo]);

  if (!navegacao) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] overflow-hidden"
    >
      <div
        className="cl-barra-navegacao h-full"
        style={{
          width: `${concluindo ? 100 : navegacao.largura}%`,
          opacity: concluindo ? 0 : 1,
        }}
      />
    </div>
  );
}
