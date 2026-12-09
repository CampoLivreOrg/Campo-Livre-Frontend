function obterOrigemApi(apiUrl?: string): string {
  const bruto = (apiUrl ?? process.env['NEXT_PUBLIC_API_URL'] ?? '').trim();
  if (!bruto) return '';
  return bruto.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '');
}

export function normalizarUrlMidia(
  url?: string | null,
  apiUrl?: string,
): string | null {
  const valor = url?.trim();
  if (!valor) return null;

  if (
    /^(?:https?:\/\/|data:|blob:)/i.test(valor) ||
    /^\/(?:images|assets|icons)\//i.test(valor)
  ) {
    return valor;
  }

  if (/^\/?media\//i.test(valor)) {
    const caminho = valor.startsWith('/') ? valor : `/${valor}`;
    const origem = obterOrigemApi(apiUrl);
    return origem ? `${origem}${caminho}` : caminho;
  }

  if (/^\/?(?:profile|team)\//i.test(valor)) {
    const chave = valor.replace(/^\/+/, '');
    const origem = obterOrigemApi(apiUrl);
    return origem ? `${origem}/media/${chave}` : `/media/${chave}`;
  }

  return valor;
}
