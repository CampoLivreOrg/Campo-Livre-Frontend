import { afterEach, describe, expect, it } from 'vitest';

import { normalizarUrlMidia } from '@/utils/url-midia';

const apiUrlOriginal = process.env['NEXT_PUBLIC_API_URL'];

afterEach(() => {
  if (apiUrlOriginal === undefined) {
    delete process.env['NEXT_PUBLIC_API_URL'];
  } else {
    process.env['NEXT_PUBLIC_API_URL'] = apiUrlOriginal;
  }
});

describe('normalizarUrlMidia', () => {
  it('retorna null para valores vazios ou nulos', () => {
    expect(normalizarUrlMidia(null)).toBeNull();
    expect(normalizarUrlMidia(undefined)).toBeNull();
    expect(normalizarUrlMidia('')).toBeNull();
    expect(normalizarUrlMidia('   ')).toBeNull();
  });

  it('preserva URLs absolutas e assets estáticos do aplicativo', () => {
    process.env['NEXT_PUBLIC_API_URL'] = 'http://localhost:3000/api/v1';

    expect(normalizarUrlMidia('https://cdn.campolivre.test/a.webp')).toBe(
      'https://cdn.campolivre.test/a.webp',
    );
    expect(normalizarUrlMidia('http://localhost:3000/media/team/1.webp')).toBe(
      'http://localhost:3000/media/team/1.webp',
    );
    expect(normalizarUrlMidia('data:image/png;base64,abc')).toBe(
      'data:image/png;base64,abc',
    );
    expect(normalizarUrlMidia('blob:http://localhost:3002/123')).toBe(
      'blob:http://localhost:3002/123',
    );
    expect(normalizarUrlMidia('/images/logo.png')).toBe('/images/logo.png');
    expect(normalizarUrlMidia('/assets/escudo.svg')).toBe('/assets/escudo.svg');
    expect(normalizarUrlMidia('/icons/bola.svg')).toBe('/icons/bola.svg');
  });

  it('resolve chaves profile/, team/ e caminhos /media/ contra a origem da API', () => {
    process.env['NEXT_PUBLIC_API_URL'] = 'http://localhost:3000/api/v1';

    expect(normalizarUrlMidia('profile/avatar-1.webp')).toBe(
      'http://localhost:3000/media/profile/avatar-1.webp',
    );
    expect(normalizarUrlMidia('team/escudo-1.webp')).toBe(
      'http://localhost:3000/media/team/escudo-1.webp',
    );
    expect(normalizarUrlMidia('/media/profile/avatar-1.webp')).toBe(
      'http://localhost:3000/media/profile/avatar-1.webp',
    );
    expect(normalizarUrlMidia('/media/team/escudo-1.webp')).toBe(
      'http://localhost:3000/media/team/escudo-1.webp',
    );
    expect(normalizarUrlMidia('media/team/escudo-1.webp')).toBe(
      'http://localhost:3000/media/team/escudo-1.webp',
    );
  });

  it('remove sufixo /api/v1/ com barra final e faz fallback relativo quando origem não está definida', () => {
    expect(
      normalizarUrlMidia(
        'profile/foto.webp',
        'https://api.campolivre.org/api/v1/',
      ),
    ).toBe('https://api.campolivre.org/media/profile/foto.webp');

    delete process.env['NEXT_PUBLIC_API_URL'];
    expect(normalizarUrlMidia('profile/foto.webp')).toBe(
      '/media/profile/foto.webp',
    );
    expect(normalizarUrlMidia('/media/team/escudo.webp')).toBe(
      '/media/team/escudo.webp',
    );

    process.env['NEXT_PUBLIC_API_URL'] = '/api/v1';
    expect(normalizarUrlMidia('team/escudo.webp')).toBe(
      '/media/team/escudo.webp',
    );
  });
});
