import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CabecalhoPagina } from '@/components/layout/cabecalho-pagina';
import { EstadoRecurso } from '@/components/layout/estado-recurso';
import { IndicadorSituacao } from '@/components/layout/indicador-situacao';
import {
  BannerCelebracaoCampo,
  CarregandoCampo,
  IndicadorEtapasCampeonato,
  LinhaCampoDecorativa,
  PlacarAnimado,
} from '@/components/ui/animacoes-futebol';

describe('animacoes-futebol', () => {
  it('renderiza CarregandoCampo com role status e mensagem acessível', () => {
    render(
      <CarregandoCampo
        mensagem="Carregando rodada oficial..."
        descricao="Buscando partidas agendadas."
        compacto
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Carregando rodada oficial...');
    expect(status).toHaveTextContent('Buscando partidas agendadas.');
    expect(status.querySelector('svg')).toBeInTheDocument();
  });

  it('integra CarregandoCampo no EstadoRecurso quando kind é carregando ou loading', () => {
    const { rerender } = render(
      <EstadoRecurso
        kind="carregando"
        title="Carregando súmula..."
        description="Aguarde a resposta do servidor."
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando súmula...',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Aguarde a resposta do servidor.',
    );

    rerender(<EstadoRecurso kind="loading" />);
    expect(screen.getByRole('status')).toHaveTextContent('Carregando...');
  });

  it('renderiza PlacarAnimado com dígitos tabulares e atualiza quando o placar muda', () => {
    const { rerender } = render(
      <PlacarAnimado
        golsMandante={2}
        golsVisitante={1}
        rotuloMandante="Leões"
        rotuloVisitante="Tigres"
        destaque
      />,
    );

    expect(
      screen.getByLabelText('Placar: Leões 2 a 1 Tigres'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('placar-mandante')).toHaveTextContent('2');
    expect(screen.getByTestId('placar-visitante')).toHaveTextContent('1');

    rerender(
      <PlacarAnimado
        golsMandante={3}
        golsVisitante={1}
        rotuloMandante="Leões"
        rotuloVisitante="Tigres"
        destaque
      />,
    );

    expect(screen.getByTestId('placar-mandante')).toHaveTextContent('3');
  });

  it('exibe traço em PlacarAnimado quando gols ainda não foram registrados', () => {
    render(<PlacarAnimado golsMandante={null} golsVisitante={null} />);

    expect(screen.getByLabelText('Placar: – a –')).toBeInTheDocument();
    expect(screen.getByTestId('placar-mandante')).toHaveTextContent('–');
    expect(screen.getByTestId('placar-visitante')).toHaveTextContent('–');
  });

  it('renderiza BannerCelebracaoCampo para contextos de futebol', () => {
    render(
      <BannerCelebracaoCampo
        tipo="sumula"
        titulo="Súmula publicada com sucesso"
        descricao="A classificação foi atualizada."
      />,
    );

    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent('Súmula registrada');
    expect(banner).toHaveTextContent('Súmula publicada com sucesso');
    expect(banner).toHaveTextContent('A classificação foi atualizada.');
  });

  it('marca etapa ativa em IndicadorEtapasCampeonato com aria-current="step"', () => {
    const { rerender } = render(
      <IndicadorEtapasCampeonato etapaAtual="EM_ANDAMENTO" />,
    );

    const etapaAtiva = screen
      .getByRole('navigation', { name: 'Etapas do campeonato' })
      .querySelector('[aria-current="step"]');
    expect(etapaAtiva).toHaveTextContent('Em andamento');

    rerender(<IndicadorEtapasCampeonato etapaAtual="ENCERRADO" />);
    const etapaFinal = screen
      .getByRole('navigation', { name: 'Etapas do campeonato' })
      .querySelector('[aria-current="step"]');
    expect(etapaFinal).toHaveTextContent('Encerrado');
  });

  it('renderiza LinhaCampoDecorativa como elemento decorativo oculto para leitores de tela', () => {
    const { container } = render(<LinhaCampoDecorativa tom="noite" />);
    const linha = container.firstElementChild;

    expect(linha).toHaveAttribute('aria-hidden', 'true');
    expect(linha?.querySelector('.cl-anim-linha-giz')).toBeInTheDocument();
  });

  it('exibe ponto pulsante em IndicadorSituacao apenas para estados ativos', () => {
    const { container, rerender } = render(
      <IndicadorSituacao status="EM_ANDAMENTO" />,
    );
    expect(screen.getByText('Em andamento')).toBeInTheDocument();
    expect(container.querySelector('.cl-ponto-ativo')).toBeInTheDocument();

    rerender(<IndicadorSituacao status="AO_VIVO" />);
    expect(screen.getByText('Ao vivo')).toBeInTheDocument();
    expect(container.querySelector('.cl-ponto-ativo')).toBeInTheDocument();

    rerender(<IndicadorSituacao status="ENCERRADO" />);
    expect(screen.getByText('Encerrado')).toBeInTheDocument();
    expect(container.querySelector('.cl-ponto-ativo')).not.toBeInTheDocument();
  });

  it('aplica linha de giz animada no CabecalhoPagina', () => {
    const { container } = render(
      <CabecalhoPagina title="Campeonatos" subtitle="Lista oficial" />,
    );

    expect(
      screen.getByRole('heading', { name: 'Campeonatos' }),
    ).toBeInTheDocument();
    expect(container.querySelector('.cl-anim-linha-giz')).toBeInTheDocument();
  });
});
