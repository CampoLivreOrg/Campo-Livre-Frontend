import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ErroApi } from '@/services/api/problem-details';
import { TelaVisaoGeralCampeonato } from '@/screens/organizador/visao-geral-campeonato';

const api = vi.hoisted(() => ({
  consultarAdministracao: vi.fn().mockResolvedValue({
    campeonatoId: '1',
    nome: 'Copa Recuperável',
    descricao: null,
    status: 'EM_INSCRICOES',
    formato: 'PONTOS_CORRIDOS',
    contexto: 'PESSOAL',
    prefeituraId: null,
    municipioId: 'municipio-1',
    inicioPrevistoEm: '2026-09-01',
    fimPrevistoEm: null,
    situacaoComercial: 'AUTORIZADO',
    configuracao: {
      limiteTimes: 16,
      limiteAtletasPorTime: 20,
      quantidadeTurnos: 1,
      versao: 3,
      valida: false,
      pendencias: ['REGULAMENTO_NAO_PUBLICADO'],
    },
    autoridade: {
      funcao: 'RESPONSAVEL',
      permissoes: ['EDITAR_DADOS', 'GERENCIAR_EQUIPE', 'CONFIGURAR_ESTRUTURA'],
    },
    operacoesPermitidas: ['ATUALIZAR', 'VALIDAR_CONFIGURACAO', 'CANCELAR'],
  }),
  consultarFases: vi.fn().mockResolvedValue({
    campeonatoId: '1',
    versaoConfiguracao: 3,
    fases: [
      {
        faseId: 'fase-1',
        nome: 'Fase única',
        ordem: 1,
        tipo: 'PONTOS_CORRIDOS',
        quantidadeTurnos: 1,
        classificadosPorGrupo: null,
        grupos: [],
        statusMaterializacao: 'NAO_GERADA',
      },
    ],
  }),
  configurarRegulamento: vi.fn().mockResolvedValue({
    campeonatoId: '1',
    versaoConfiguracao: 4,
    atualizadoEm: '2026-09-01T12:00:00.000Z',
  }),
  configurarCriteriosDesempate: vi.fn().mockResolvedValue({
    faseId: 'fase-1',
    criterios: ['PONTOS', 'VITORIAS', 'ORDEM_INSCRICAO'],
  }),
  encerrarCampeonato: vi.fn().mockResolvedValue({
    id: '1',
    status: 'ENCERRADO',
    encerradoEm: '2026-10-01T12:00:00.000Z',
  }),
  listarOrganizadores: vi.fn().mockResolvedValue({
    itens: [],
    pagina: 1,
    tamanho: 100,
    totalItens: 0,
    totalPaginas: 0,
  }),
  buscarOrganizadorElegivel: vi.fn().mockResolvedValue({
    itens: [
      {
        usuarioId: 'usuario-2',
        nome: 'Nova Pessoa',
        nomeUsuario: 'nova',
        elegivel: true,
      },
    ],
    pagina: 1,
    tamanho: 1,
    totalItens: 1,
    totalPaginas: 1,
  }),
  adicionarOrganizador: vi.fn().mockResolvedValue({
    organizadorId: 'organizador-2',
    usuarioId: 'usuario-2',
    funcao: 'ORGANIZADOR',
    status: 'ATIVO',
  }),
  atualizarCampeonato: vi.fn().mockResolvedValue({}),
  validarConfiguracao: vi
    .fn()
    .mockResolvedValue({ valido: true, erros: [], versaoConfiguracao: 3 }),
  cancelarCampeonato: vi.fn().mockResolvedValue({ status: 'CANCELADO' }),
  finalizarInscricoes: vi
    .fn()
    .mockResolvedValue({ status: 'AGUARDANDO_SORTEIO' }),
  removerOrganizador: vi.fn().mockResolvedValue({ status: 'ENCERRADO' }),
}));

const municipiosApi = vi.hoisted(() => ({
  listarMunicipios: vi.fn().mockResolvedValue({
    itens: [
      {
        id: 'municipio-1',
        nome: 'Franca',
        uf: 'SP',
        codigoIbge: '3516200',
      },
    ],
    pagina: 1,
    tamanho: 100,
    totalItens: 1,
    totalPaginas: 1,
  }),
}));

vi.mock('@/contexts/campeonatos-api', () => ({ useCampeonatosApi: () => api }));
vi.mock('@/contexts/municipios-api', () => ({
  useMunicipiosApi: () => municipiosApi,
}));
vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    hydrated: true,
    executarAutenticado: <T,>(request: (token: string) => Promise<T>) =>
      request('token'),
  }),
}));
vi.mock('@/screens/organizador/gerenciar-times', () => ({
  TelaGerenciarTimes: ({ incorporada }: { incorporada?: boolean }) => (
    <h2>
      {incorporada ? 'Participantes incorporados' : 'Participantes isolados'}
    </h2>
  ),
}));
vi.mock('@/screens/organizador/chaveamento', () => ({
  TelaChaveamento: ({ incorporada }: { incorporada?: boolean }) => (
    <h2>{incorporada ? 'Estrutura incorporada' : 'Estrutura isolada'}</h2>
  ),
}));
vi.mock('@/screens/organizador/gerenciar-partidas', () => ({
  TelaGerenciarPartidas: ({ incorporada }: { incorporada?: boolean }) => (
    <h2>{incorporada ? 'Partidas incorporadas' : 'Partidas isoladas'}</h2>
  ),
}));

describe('workspace administrativo recuperável', () => {
  beforeEach(() => vi.clearAllMocks());

  it('carrega detalhe, autoridade e as seis áreas pela projeção administrativa', async () => {
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="equipe" />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando');
    expect(
      await screen.findByRole('heading', { name: 'Equipe organizadora' }),
    ).toBeVisible();
    expect(screen.getAllByRole('tab')).toHaveLength(6);
    expect(screen.getByText('Você é o responsável')).toBeVisible();
    expect(api.consultarAdministracao).toHaveBeenCalledWith('1', 'token');
    expect(api.listarOrganizadores).toHaveBeenCalledWith(
      '1',
      'token',
      1,
      100,
      'ATIVO',
    );
  });

  it.each([
    ['participantes', 'Participantes incorporados'],
    ['estrutura', 'Estrutura incorporada'],
    ['partidas', 'Partidas incorporadas'],
  ] as const)('incorpora %s no workspace', async (secao, titulo) => {
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva={secao} />);
    expect(await screen.findByRole('heading', { name: titulo })).toBeVisible();
  });

  it('busca por e-mail e adiciona o organizador elegível', async () => {
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="equipe" />);
    fireEvent.change(await screen.findByLabelText('E-mail do organizador'), {
      target: { value: 'nova@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar organizador' }));
    expect(await screen.findByText('Nova Pessoa')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar organizador' }),
    );
    await waitFor(() =>
      expect(api.adicionarOrganizador).toHaveBeenCalledWith(
        '1',
        'usuario-2',
        'token',
      ),
    );
  });

  it('permite configurar o Regulamento e critérios de desempate no modo integrado', async () => {
    render(
      <TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="regulamento" />,
    );
    expect(
      await screen.findByRole('heading', { name: 'Regulamento' }),
    ).toBeVisible();
    expect(
      screen.queryByText(/substitui integralmente o regulamento/i),
    ).toBeNull();

    fireEvent.change(screen.getByLabelText('Texto do regulamento'), {
      target: { value: 'Regulamento oficial atualizado da copa.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar regulamento' }));
    await waitFor(() =>
      expect(api.configurarRegulamento).toHaveBeenCalledWith('1', 'token', {
        regulamentoTexto: 'Regulamento oficial atualizado da copa.',
        limiteAtletasPorTime: 20,
        permiteWo: true,
        placarWoMandante: 3,
        placarWoVisitante: 0,
        criterioBye: 'ORDEM_INSCRICAO',
      }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Critérios de desempate' }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Salvar critérios de desempate' }),
    );
    await waitFor(() =>
      expect(api.configurarCriteriosDesempate).toHaveBeenCalledWith(
        '1',
        'fase-1',
        'token',
        [
          'PONTOS',
          'VITORIAS',
          'SALDO_GOLS',
          'GOLS_PRO',
          'CONFRONTO_DIRETO',
          'ORDEM_INSCRICAO',
        ],
      ),
    );
  });

  it('pré-preenche regulamento, parâmetros de WO/bye e critérios de desempate salvos', async () => {
    api.consultarAdministracao.mockResolvedValueOnce({
      ...(await api.consultarAdministracao()),
      configuracao: {
        limiteTimes: 16,
        limiteAtletasPorTime: 22,
        quantidadeTurnos: 2,
        versao: 4,
        valida: true,
        pendencias: [],
        regulamentoTexto: 'Regulamento persistido pela API.',
        permiteWo: true,
        criterioBye: 'SORTEIO',
        placarWoMandante: 2,
        placarWoVisitante: 0,
      },
    });
    api.consultarFases.mockResolvedValueOnce({
      campeonatoId: '1',
      versaoConfiguracao: 4,
      fases: [
        {
          faseId: 'fase-1',
          nome: 'Fase única',
          ordem: 1,
          tipo: 'PONTOS_CORRIDOS',
          quantidadeTurnos: 2,
          turnos: 'TURNO_E_RETORNO',
          pontosVitoria: 3,
          pontosEmpate: 1,
          pontosDerrota: 0,
          quantidadeGrupos: null,
          classificadosPorGrupo: null,
          numeroPartidasConfronto: null,
          permiteProrrogacao: false,
          permitePenaltis: false,
          golDeOuro: false,
          criteriosDesempate: [
            'PONTOS',
            'SALDO_GOLS',
            'VITORIAS',
            'ORDEM_INSCRICAO',
          ],
          grupos: [],
          statusMaterializacao: 'NAO_GERADA',
        },
      ],
    });

    render(
      <TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="regulamento" />,
    );

    expect(await screen.findByLabelText('Texto do regulamento')).toHaveValue(
      'Regulamento persistido pela API.',
    );
    expect(screen.getByLabelText('Limite de atletas por time')).toHaveValue(22);
    expect(
      screen.getByLabelText('Critério de bye (chave incompleta)'),
    ).toHaveValue('SORTEIO');
    expect(screen.getByLabelText('Placar WO (mandante vencedor)')).toHaveValue(
      2,
    );
    expect(screen.getByLabelText('Placar WO (visitante perdedor)')).toHaveValue(
      0,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Salvar critérios de desempate' }),
    );
    await waitFor(() =>
      expect(api.configurarCriteriosDesempate).toHaveBeenCalledWith(
        '1',
        'fase-1',
        'token',
        ['PONTOS', 'SALDO_GOLS', 'VITORIAS', 'ORDEM_INSCRICAO'],
      ),
    );
  });

  it('expõe encerramento com confirmação quando responsável e campeonato em andamento', async () => {
    api.consultarAdministracao.mockResolvedValueOnce({
      ...(await api.consultarAdministracao()),
      status: 'EM_ANDAMENTO',
      operacoesPermitidas: ['ATUALIZAR'],
    });
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);

    const botao = await screen.findByRole('button', {
      name: 'Encerrar campeonato',
    });
    expect(botao).toBeDisabled();
    fireEvent.click(
      screen.getByLabelText(/confirmo o encerramento definitivo/i),
    );
    expect(botao).not.toBeDisabled();
    fireEvent.click(botao);

    await waitFor(() =>
      expect(api.encerrarCampeonato).toHaveBeenCalledWith('1', 'token'),
    );
  });

  it('mostra o nome do município em vez do identificador técnico', async () => {
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);
    expect(await screen.findByDisplayValue('Franca/SP')).toBeVisible();
    expect(screen.queryByDisplayValue('municipio-1')).toBeNull();
  });

  it('persiste dados gerais, valida e cancela pelas operações administrativas', async () => {
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);
    fireEvent.change(await screen.findByLabelText('Nome do campeonato'), {
      target: { value: 'Copa Atualizada' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await waitFor(() =>
      expect(api.atualizarCampeonato).toHaveBeenCalledWith(
        '1',
        'token',
        expect.objectContaining({ nome: 'Copa Atualizada' }),
      ),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Validar configuração' }),
    );
    await waitFor(() =>
      expect(api.validarConfiguracao).toHaveBeenCalledWith('1', 'token'),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Cancelar campeonato' }),
    );
    fireEvent.change(screen.getByLabelText('Motivo do cancelamento'), {
      target: { value: 'Impossibilidade de continuidade' },
    });
    fireEvent.click(
      screen.getByLabelText(/confirmo o cancelamento definitivo/i),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar cancelamento' }),
    );
    await waitFor(() =>
      expect(api.cancelarCampeonato).toHaveBeenCalledWith(
        '1',
        'token',
        'Impossibilidade de continuidade',
      ),
    );
  });

  it('traduz pendências técnicas, desabilita edição para colaborador e mostra badge de Prefeitura', async () => {
    api.consultarAdministracao.mockResolvedValueOnce({
      ...(await api.consultarAdministracao()),
      contexto: 'PREFEITURA',
      configuracao: {
        limiteTimes: 16,
        limiteAtletasPorTime: 20,
        quantidadeTurnos: 1,
        versao: 3,
        valida: false,
        pendencias: ['CONFIGURACAO_NAO_VALIDADA'],
      },
      autoridade: {
        funcao: 'ORGANIZADOR',
        permissoes: ['GERENCIAR_CONVITES'],
      },
      operacoesPermitidas: ['CONVIDAR_TIME'],
    });
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);

    expect(
      await screen.findByText('Autorizado · Isento (Prefeitura)'),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Somente o organizador responsável pode editar os dados gerais.',
      ),
    ).toBeVisible();
    expect(screen.getByLabelText('Nome do campeonato')).toBeDisabled();
    expect(screen.getByLabelText('Início previsto')).toBeDisabled();
    expect(screen.queryByText('CONFIGURACAO_NAO_VALIDADA')).toBeNull();
    expect(screen.getByText(/Configuração ainda não validada/i)).toBeVisible();
  });

  it('mostra causa clara ao falhar encerramento por partidas pendentes', async () => {
    api.consultarAdministracao.mockResolvedValueOnce({
      ...(await api.consultarAdministracao()),
      status: 'EM_ANDAMENTO',
      operacoesPermitidas: ['ATUALIZAR'],
    });
    api.encerrarCampeonato.mockRejectedValueOnce(
      new ErroApi({
        type: 'about:blank',
        title: 'ESTADO_INCOMPATIVEL',
        status: 409,
        codigo: 'ESTADO_INCOMPATIVEL',
      }),
    );
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);

    fireEvent.click(
      await screen.findByLabelText(/confirmo o encerramento definitivo/i),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Encerrar campeonato' }),
    );
    expect(
      await screen.findByText(/partidas ou confrontos pendentes/i),
    ).toBeVisible();
  });

  it('oculta ações ausentes das operações e permissões publicadas', async () => {
    api.consultarAdministracao.mockResolvedValueOnce({
      campeonatoId: '1',
      nome: 'Copa Restrita',
      descricao: null,
      status: 'EM_INSCRICOES',
      formato: 'PONTOS_CORRIDOS',
      contexto: 'PESSOAL',
      prefeituraId: null,
      municipioId: 'municipio-1',
      inicioPrevistoEm: '2026-09-01',
      fimPrevistoEm: null,
      situacaoComercial: 'AUTORIZADO',
      configuracao: { versao: 3, valida: false, pendencias: [] },
      autoridade: { funcao: 'RESPONSAVEL', permissoes: [] },
      operacoesPermitidas: [],
    });
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);

    await screen.findByLabelText('Nome do campeonato');
    expect(
      screen.queryByRole('button', { name: 'Salvar alterações' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Validar configuração' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Cancelar campeonato' }),
    ).toBeNull();
  });

  it('exige simultaneamente a operação e a permissão correspondente nas ações gerais', async () => {
    api.consultarAdministracao.mockResolvedValueOnce({
      ...(await api.consultarAdministracao()),
      autoridade: { funcao: 'RESPONSAVEL', permissoes: [] },
      operacoesPermitidas: [
        'ATUALIZAR',
        'VALIDAR_CONFIGURACAO',
        'FINALIZAR_INSCRICOES',
        'CANCELAR',
      ],
    });
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);

    await screen.findByLabelText('Nome do campeonato');
    expect(
      screen.queryByRole('button', { name: 'Salvar alterações' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Validar configuração' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Finalizar inscrições' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Cancelar campeonato' }),
    ).toBeNull();
  });

  it('exibe feedback quando validarConfiguracao falha', async () => {
    api.consultarAdministracao.mockResolvedValueOnce({
      ...(await api.consultarAdministracao()),
      autoridade: {
        funcao: 'RESPONSAVEL',
        permissoes: ['EDITAR_DADOS'],
      },
      operacoesPermitidas: ['VALIDAR_CONFIGURACAO', 'FINALIZAR_INSCRICOES'],
    });
    api.validarConfiguracao.mockRejectedValueOnce(new Error('indisponível'));
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Validar configuração' }),
    );
    expect(
      await screen.findByText('Não foi possível validar a configuração.'),
    ).toBeVisible();
  });

  it('exige confirmação antes de finalizar inscrições e exibe feedback em falha', async () => {
    api.consultarAdministracao.mockResolvedValueOnce({
      ...(await api.consultarAdministracao()),
      autoridade: {
        funcao: 'RESPONSAVEL',
        permissoes: ['EDITAR_DADOS'],
      },
      operacoesPermitidas: ['FINALIZAR_INSCRICOES'],
    });
    api.finalizarInscricoes.mockRejectedValueOnce(new Error('indisponível'));
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Finalizar inscrições' }),
    );
    expect(api.finalizarInscricoes).not.toHaveBeenCalled();
    expect(
      screen.getByRole('alertdialog', {
        name: 'Confirmar finalização de inscrições',
      }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar finalização' }),
    );
    expect(
      await screen.findByText('Não foi possível finalizar as inscrições.'),
    ).toBeVisible();
  });

  it('exibe feedback quando o cancelamento do Campeonato falha', async () => {
    api.cancelarCampeonato.mockRejectedValueOnce(new Error('indisponível'));
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="geral" />);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Cancelar campeonato' }),
    );
    fireEvent.change(screen.getByLabelText('Motivo do cancelamento'), {
      target: { value: 'Motivo válido' },
    });
    fireEvent.click(
      screen.getByLabelText(/confirmo o cancelamento definitivo/i),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar cancelamento' }),
    );

    expect(
      await screen.findByText('Não foi possível cancelar o Campeonato.'),
    ).toBeVisible();
  });

  it('exibe feedback quando a busca ou adição de organizador falha', async () => {
    api.buscarOrganizadorElegivel.mockRejectedValueOnce(
      new Error('indisponível'),
    );
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="equipe" />);

    fireEvent.change(await screen.findByLabelText('E-mail do organizador'), {
      target: { value: 'nova@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar organizador' }));
    expect(
      await screen.findByText('Não foi possível buscar o organizador.'),
    ).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Buscar organizador' }));
    expect(await screen.findByText('Nova Pessoa')).toBeVisible();
    api.adicionarOrganizador.mockRejectedValueOnce(new Error('indisponível'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar organizador' }),
    );
    expect(
      await screen.findByText('Não foi possível adicionar o organizador.'),
    ).toBeVisible();
  });

  it('mantém a equipe e exibe feedback quando a remoção falha', async () => {
    api.listarOrganizadores.mockResolvedValueOnce({
      itens: [
        {
          organizadorId: 'org-removivel',
          usuario: {
            id: 'u-2',
            nome: 'Pessoa Removível',
            nomeUsuario: 'removivel',
          },
          funcao: 'ORGANIZADOR',
          status: 'ATIVO',
          adicionadoEm: '2026-08-01',
          encerradoEm: null,
          podeSerRemovido: true,
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    api.removerOrganizador.mockRejectedValueOnce(new Error('indisponível'));
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="equipe" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Remover' }));
    fireEvent.change(screen.getByLabelText('Motivo da remoção'), {
      target: { value: 'Troca de função na comissão' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }));

    expect(
      await screen.findByText('Não foi possível remover o organizador.'),
    ).toBeVisible();
    expect(screen.getByText('Pessoa Removível')).toBeVisible();
  });

  it('carrega todas as páginas da equipe organizadora', async () => {
    api.listarOrganizadores
      .mockResolvedValueOnce({
        itens: [],
        pagina: 1,
        tamanho: 100,
        totalItens: 1,
        totalPaginas: 2,
      })
      .mockResolvedValueOnce({
        itens: [
          {
            organizadorId: 'org-2',
            usuario: {
              id: 'u-2',
              nome: 'Organizadora da Segunda Página',
              nomeUsuario: 'org2',
            },
            funcao: 'ORGANIZADOR',
            status: 'ATIVO',
            adicionadoEm: '2026-08-01',
            encerradoEm: null,
            podeSerRemovido: false,
          },
        ],
        pagina: 2,
        tamanho: 100,
        totalItens: 1,
        totalPaginas: 2,
      });
    render(<TelaVisaoGeralCampeonato campeonatoId="1" secaoAtiva="equipe" />);

    expect(
      await screen.findByText('Organizadora da Segunda Página'),
    ).toBeVisible();
    expect(api.listarOrganizadores).toHaveBeenNthCalledWith(
      2,
      '1',
      'token',
      2,
      100,
      'ATIVO',
    );
  });
});
