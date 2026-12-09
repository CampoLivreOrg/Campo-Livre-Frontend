import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  ProvedoresAplicacao,
  criarApisAplicacao,
  useMonetizacaoApi,
  usePerfisLeaderboardsApi,
} from '@/layouts/provedores-aplicacao';
import { MonetizacaoHttp } from '@/services/monetizacao/monetizacao-http';
import { MonetizacaoPrototipo } from '@/services/monetizacao/monetizacao-prototipo';
import { PerfisLeaderboardsHttp } from '@/services/perfis-leaderboards/perfis-leaderboards-http';
import { PerfisLeaderboardsPrototipo } from '@/services/perfis-leaderboards/perfis-leaderboards-prototipo';

vi.mock('@/stores/sessao', () => ({
  ProvedorSessao: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

function LeitorContextos() {
  const perfisApi = usePerfisLeaderboardsApi();
  const monetizacaoApi = useMonetizacaoApi();

  return (
    <div>
      <span data-testid="perfis">
        {perfisApi instanceof PerfisLeaderboardsHttp ? 'HTTP' : 'PROTOTIPO'}
      </span>
      <span data-testid="monetizacao">
        {monetizacaoApi instanceof MonetizacaoHttp ? 'HTTP' : 'PROTOTIPO'}
      </span>
    </div>
  );
}

describe('ProvedoresAplicacao — perfisLeaderboards e monetizacao', () => {
  it('registra PerfisLeaderboardsHttp e MonetizacaoHttp no modo integrado', () => {
    const apis = criarApisAplicacao('integrado');

    expect(apis.perfisLeaderboards).toBeInstanceOf(PerfisLeaderboardsHttp);
    expect(apis.monetizacao).toBeInstanceOf(MonetizacaoHttp);

    render(
      <ProvedoresAplicacao modo="integrado">
        <LeitorContextos />
      </ProvedoresAplicacao>,
    );

    expect(screen.getByTestId('perfis')).toHaveTextContent('HTTP');
    expect(screen.getByTestId('monetizacao')).toHaveTextContent('HTTP');
  });

  it('registra PerfisLeaderboardsPrototipo e MonetizacaoPrototipo fora do modo integrado', () => {
    const apisPrototipo = criarApisAplicacao('prototipo');
    const apisHibrido = criarApisAplicacao('hibrido');

    expect(apisPrototipo.perfisLeaderboards).toBeInstanceOf(
      PerfisLeaderboardsPrototipo,
    );
    expect(apisPrototipo.monetizacao).toBeInstanceOf(MonetizacaoPrototipo);
    expect(apisHibrido.perfisLeaderboards).toBeInstanceOf(
      PerfisLeaderboardsPrototipo,
    );
    expect(apisHibrido.monetizacao).toBeInstanceOf(MonetizacaoPrototipo);

    render(
      <ProvedoresAplicacao modo="prototipo">
        <LeitorContextos />
      </ProvedoresAplicacao>,
    );

    expect(screen.getByTestId('perfis')).toHaveTextContent('PROTOTIPO');
    expect(screen.getByTestId('monetizacao')).toHaveTextContent('PROTOTIPO');
  });
});
