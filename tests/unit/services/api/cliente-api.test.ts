import { afterEach, describe, expect, it, vi } from 'vitest';

import { ClienteApi } from '@/services/api/cliente-api';

describe('ClienteApi', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('envia JSON, Bearer e cookies quando solicitado', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new ClienteApi('https://api.campolivre.test/api/v1');
    await client.request('/minha-conta', {
      method: 'POST',
      body: { value: 1 },
      accessToken: 'access-em-memoria',
      credentials: 'include',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.campolivre.test/api/v1/minha-conta',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ value: 1 }),
        headers: expect.objectContaining({
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: 'Bearer access-em-memoria',
        }),
      }),
    );
  });

  it('aceita resposta 204 sem tentar interpretar JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    );
    const client = new ClienteApi('https://api.campolivre.test/api/v1');

    await expect(
      client.request('/logout', { method: 'POST' }),
    ).resolves.toBeUndefined();
  });

  it('envia FormData sem serializar nem definir Content-Type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const body = new FormData();
    body.set(
      'arquivo',
      new Blob(['escudo'], { type: 'image/png' }),
      'time.png',
    );

    const client = new ClienteApi('https://api.campolivre.test/api/v1');
    await client.request('/times/time-1/escudo', {
      method: 'PUT',
      body,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.campolivre.test/api/v1/times/time-1/escudo',
      expect.objectContaining({ body }),
    );
    const options = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(options.headers).not.toHaveProperty('Content-Type');
  });

  it('converte erro HTTP em ErroApi sanitizado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            title: 'Credenciais inválidas',
            status: 401,
            codigo: 'CREDENCIAIS_INVALIDAS',
            segredo: 'não deve vazar',
          }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        ),
      ),
    );
    const client = new ClienteApi('https://api.campolivre.test/api/v1');

    await expect(
      client.request('/login', { method: 'POST' }),
    ).rejects.toMatchObject({
      name: 'ErroApi',
      problem: {
        type: 'about:blank',
        title: 'Credenciais inválidas',
        status: 401,
        codigo: 'CREDENCIAIS_INVALIDAS',
      },
    });
  });

  it('baixa binário autenticado via requestBlob extraindo filename do Content-Disposition', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46]), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'attachment; filename="sumula-partida-1.pdf"',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new ClienteApi('https://api.campolivre.test/api/v1');
    const resultado = await client.requestBlob(
      '/partidas/partida-1/sumula/pdf/conteudo',
      { accessToken: 'token-pdf' },
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.campolivre.test/api/v1/partidas/partida-1/sumula/pdf/conteudo',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Accept: 'application/pdf',
          Authorization: 'Bearer token-pdf',
        }),
      }),
    );
    expect(resultado.filename).toBe('sumula-partida-1.pdf');
    expect(resultado.blob.size).toBe(4);
    expect(resultado.blob.type).toBe('application/pdf');
  });

  it('converte erro HTTP de requestBlob em ErroApi com Problem Details', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            title: 'PDF ainda não gerado',
            status: 409,
            codigo: 'PDF_AINDA_NAO_GERADO',
            detail: 'Aguarde o processamento da súmula.',
          }),
          {
            status: 409,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        ),
      ),
    );
    const client = new ClienteApi('https://api.campolivre.test/api/v1');

    await expect(
      client.requestBlob('/partidas/partida-1/sumula/pdf/conteudo', {
        accessToken: 'token-pdf',
      }),
    ).rejects.toMatchObject({
      name: 'ErroApi',
      problem: {
        status: 409,
        codigo: 'PDF_AINDA_NAO_GERADO',
      },
    });
  });
});
