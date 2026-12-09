import {
  ErroApi,
  normalizarProblemDetails,
} from '@/services/api/problem-details';

type RequestOptions = {
  method?: string;
  body?: unknown;
  accessToken?: string;
  credentials?: RequestCredentials;
  signal?: AbortSignal;
  headers?: Record<string, string>;
};

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('json')) return undefined;

  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export type ResultadoBlob = {
  blob: Blob;
  filename?: string;
};

function extrairNomeArquivo(header: string | null): string | undefined {
  if (!header) return undefined;

  const utf8Match = /filename\*\s*=\s*UTF-8''([^;\r\n]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      const decodificado = decodeURIComponent(utf8Match[1].trim());
      if (decodificado) return decodificado;
    } catch {
      // ignora codificação inválida e tenta o fallback padrão
    }
  }

  const quotedMatch = /filename\s*=\s*"([^"\r\n]+)"/i.exec(header);
  if (quotedMatch?.[1]?.trim()) return quotedMatch[1].trim();

  const plainMatch = /filename\s*=\s*([^;\r\n]+)/i.exec(header);
  const nome = plainMatch?.[1]?.trim();
  return nome || undefined;
}

export class ClienteApi {
  constructor(private readonly baseUrl: string) {}

  async request<T = unknown>(
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const hasBody = options.body !== undefined;
    const isFormData =
      typeof FormData !== 'undefined' && options.body instanceof FormData;
    const requestBody: BodyInit | undefined = hasBody
      ? isFormData
        ? (options.body as FormData)
        : JSON.stringify(options.body)
      : undefined;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(hasBody && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(options.accessToken
        ? { Authorization: `Bearer ${options.accessToken}` }
        : {}),
      ...options.headers,
    };

    const response = await fetch(joinUrl(this.baseUrl, path), {
      method: options.method ?? 'GET',
      headers,
      ...(requestBody !== undefined ? { body: requestBody } : {}),
      ...(options.credentials ? { credentials: options.credentials } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    });

    const body = await readBody(response);
    if (!response.ok) {
      throw new ErroApi(normalizarProblemDetails(body, response.status));
    }

    return body as T;
  }

  async requestBlob(
    path: string,
    options: Omit<RequestOptions, 'body'> = {},
  ): Promise<ResultadoBlob> {
    const headers: Record<string, string> = {
      Accept: 'application/pdf',
      ...(options.accessToken
        ? { Authorization: `Bearer ${options.accessToken}` }
        : {}),
      ...options.headers,
    };

    const response = await fetch(joinUrl(this.baseUrl, path), {
      method: options.method ?? 'GET',
      headers,
      ...(options.credentials ? { credentials: options.credentials } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    });

    if (!response.ok) {
      const body = await readBody(response);
      throw new ErroApi(normalizarProblemDetails(body, response.status));
    }

    const blob = await response.blob();
    const filename = extrairNomeArquivo(
      response.headers.get('content-disposition'),
    );
    return filename ? { blob, filename } : { blob };
  }
}

export function obterUrlApi(): string {
  return process.env['NEXT_PUBLIC_API_URL'] ?? '/api/v1';
}
