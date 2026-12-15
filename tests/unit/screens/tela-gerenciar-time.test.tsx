import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaGerenciarTime } from '@/screens/atleta/gerenciar-time';

const consultarTime = vi.fn();
const atualizarTime = vi.fn();
const listarElenco = vi.fn();
const listarHistoricoElenco = vi.fn();
const listarConvitesEnviados = vi.fn();
const listarMeusTimes = vi.fn();
const sairDoTime = vi.fn();
const enviarEscudo = vi.fn();
const removerEscudo = vi.fn();

const listarConvitesRecebidosTime = vi.fn();
const consultarCampeonato = vi.fn();
const consultarElencoContextual = vi.fn();
const comporElencoCampeonato = vi.fn();
const retirarTimeCampeonato = vi.fn();

const timesApi = {
  listarMeusTimes,
  consultarTime,
  atualizarTime,
  listarElenco,
  listarHistoricoElenco,
  listarConvitesEnviados,
  sairDoTime,
  enviarEscudo,
  removerEscudo,
};

const campeonatosApi = {
  listarConvitesRecebidosTime,
  consultarCampeonato,
  consultarElencoContextual,
  comporElencoCampeonato,
  retirarTimeCampeonato,
};

const executarAutenticado = vi.fn(
  <T,>(operacao: (accessToken: string) => Promise<T>) =>
    operacao('access-capitao'),
);

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '2' }),
}));
vi.mock('@/contexts/times-api', () => ({
  useTimesApi: () => timesApi,
}));
vi.mock('@/contexts/campeonatos-api', () => ({
  useCampeonatosApi: () => campeonatosApi,
}));
const sessaoCapitao = {
  sessionId: 'sessao-capitao',
  account: { id: 'conta-capitao' },
};

vi.mock('@/hooks/use-sessao', () => ({
  useSessao: () => ({
    hydrated: true,
    session: sessaoCapitao,
    executarAutenticado,
  }),
}));

describe('TelaGerenciarTime', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    consultarTime.mockResolvedValue({
      id: '2',
      nome: 'Leões FC',
      sigla: 'LEO',
      descricao: 'Time amador de Franca.',
      escudoUrl: null,
      municipio: { id: 'municipio-franca', nome: 'Franca', uf: 'SP' },
      status: 'ATIVO',
      capitao: { nome: 'Rafael Lima', nomeUsuario: 'rafaellima' },
      elencoResumo: [],
      historicoPartidas: [],
      estatisticasGerais: {
        partidas: 0,
        vitorias: 0,
        derrotas: 0,
        gols: 0,
        defesas: 0,
        penaltisDefendidos: 0,
        cartoesAmarelos: 0,
        cartoesVermelhos: 0,
      },
      estatisticasPorCampeonato: [],
      posicoesLeaderboards: [],
      titulosEColocacoes: [],
    });
    atualizarTime.mockResolvedValue({
      id: '2',
      nome: 'Leões do Norte',
      sigla: 'LDN',
      descricao: 'Nova descrição',
      atualizadoEm: '2030-01-01T12:00:00.000Z',
    });
    listarElenco.mockResolvedValue({
      itens: [
        {
          membroId: 'membro-capitao',
          nome: 'Rafael Lima',
          nomeUsuario: 'rafaellima',
          fotoUrl: null,
          funcao: 'CAPITAO',
          entrouEm: '2030-01-01T12:00:00.000Z',
          estatisticas: {
            partidas: 0,
            vitorias: 0,
            derrotas: 0,
            gols: 0,
            defesas: 0,
            penaltisDefendidos: 0,
            cartoesAmarelos: 0,
            cartoesVermelhos: 0,
          },
        },
        {
          membroId: 'membro-atleta-2',
          nome: 'Lucas Souza',
          nomeUsuario: 'lucassouza',
          fotoUrl: null,
          funcao: 'ATLETA',
          entrouEm: '2030-01-02T12:00:00.000Z',
          estatisticas: {
            partidas: 0,
            vitorias: 0,
            derrotas: 0,
            gols: 0,
            defesas: 0,
            penaltisDefendidos: 0,
            cartoesAmarelos: 0,
            cartoesVermelhos: 0,
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 2,
      totalPaginas: 1,
    });
    listarHistoricoElenco.mockResolvedValue({
      itens: [],
      pagina: 1,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 0,
    });
    listarConvitesEnviados.mockResolvedValue({
      itens: [],
      pagina: 1,
      tamanho: 20,
      totalItens: 0,
      totalPaginas: 0,
    });
    listarMeusTimes.mockResolvedValue({
      itens: [
        {
          membroId: 'membro-capitao',
          funcao: 'CAPITAO',
          entrouEm: '2030-01-01T12:00:00.000Z',
          time: {
            id: '2',
            nome: 'Leões FC',
            sigla: 'LEO',
            escudoUrl: null,
            status: 'ATIVO',
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    listarConvitesRecebidosTime.mockResolvedValue({
      itens: [],
      pagina: 1,
      tamanho: 100,
      totalItens: 0,
      totalPaginas: 0,
    });
    sairDoTime.mockResolvedValue({
      membroId: 'membro-atleta',
      status: 'ENCERRADO',
      saiuEm: '2030-01-05T12:00:00.000Z',
      participacoesCampeonatoInativadas: 0,
      motivo: 'SAIDA_VOLUNTARIA',
    });
  });

  it('atualiza somente os dados públicos usando a sessão do capitão', async () => {
    render(<TelaGerenciarTime />);

    fireEvent.change(await screen.findByLabelText('Nome do time'), {
      target: { value: 'Leões do Norte' },
    });
    fireEvent.change(screen.getByLabelText('Sigla'), {
      target: { value: 'LDN' },
    });
    fireEvent.change(screen.getByLabelText('Descrição pública'), {
      target: { value: 'Nova descrição' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(
      await screen.findByText('Dados públicos atualizados.'),
    ).toBeVisible();
    expect(atualizarTime).toHaveBeenCalledWith('2', 'access-capitao', {
      nome: 'Leões do Norte',
      sigla: 'LDN',
      descricao: 'Nova descrição',
    });
  });

  it('mostra visão de membro e permite sair do time quando o atleta não é capitão', async () => {
    listarMeusTimes.mockResolvedValueOnce({
      itens: [
        {
          membroId: 'membro-atleta',
          funcao: 'ATLETA',
          entrouEm: '2030-01-01T12:00:00.000Z',
          time: {
            id: '2',
            nome: 'Leões FC',
            sigla: 'LEO',
            escudoUrl: null,
            status: 'ATIVO',
          },
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });

    render(<TelaGerenciarTime />);

    expect(
      await screen.findByRole('heading', { name: 'Leões FC' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Salvar alterações' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sair do time' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Confirmar saída' }),
    );

    await waitFor(() =>
      expect(sairDoTime).toHaveBeenCalledWith('2', 'access-capitao'),
    );
    expect(await screen.findByText(/Você saiu de Leões FC/i)).toBeVisible();
  });

  it('bloqueia deep link quando a conta não possui vínculo com o time e oferece link público', async () => {
    listarMeusTimes.mockResolvedValueOnce({
      itens: [],
      pagina: 1,
      tamanho: 100,
      totalItens: 0,
      totalPaginas: 0,
    });

    render(<TelaGerenciarTime />);

    expect(await screen.findByText('Acesso restrito ao capitão')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Ver página pública' }),
    ).toHaveAttribute('href', '/times/2');
    expect(consultarTime).not.toHaveBeenCalled();
  });

  it('permite ao capitão compor elenco contextual e retirar o time de um campeonato em inscrições', async () => {
    listarConvitesRecebidosTime.mockResolvedValue({
      itens: [
        {
          conviteId: 'conv-1',
          campeonatoId: 'camp-1',
          campeonatoNome: 'Liga Municipal',
          status: 'ACEITO',
          expiraEm: '2030-05-01T00:00:00.000Z',
        },
      ],
      pagina: 1,
      tamanho: 100,
      totalItens: 1,
      totalPaginas: 1,
    });
    consultarCampeonato.mockResolvedValue({
      id: 'camp-1',
      nome: 'Liga Municipal',
      status: 'EM_INSCRICOES',
      formato: 'PONTOS_CORRIDOS',
      municipio: { id: 'mun-1', nome: 'Franca', uf: 'SP' },
    });
    consultarElencoContextual.mockResolvedValue({
      campeonatoId: 'camp-1',
      time: {
        id: '2',
        nome: 'Leões FC',
        sigla: 'LEO',
        statusParticipacao: 'ATIVO',
      },
      limiteAtletasPorTime: 18,
      minimoAtletas: 7,
      atletas: [],
      quantidadeAtivos: 0,
      pendencias: ['ELENCO_ABAIXO_DO_MINIMO'],
      atualizadoEm: '2030-01-01T00:00:00.000Z',
    });
    comporElencoCampeonato.mockResolvedValue({
      timeId: '2',
      atletasAtivos: 2,
      pendencias: [],
    });
    retirarTimeCampeonato.mockResolvedValue({
      campeonatoId: 'camp-1',
      timeId: '2',
      statusParticipacao: 'INATIVO',
      retiradoEm: '2030-01-02T00:00:00.000Z',
    });

    render(<TelaGerenciarTime />);

    expect(await screen.findByText('Liga Municipal')).toBeVisible();

    fireEvent.click(
      screen.getByRole('button', { name: 'Definir elenco do campeonato' }),
    );
    fireEvent.click(await screen.findByLabelText(/Rafael Lima/i));
    fireEvent.click(screen.getByLabelText(/Lucas Souza/i));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar elenco' }));

    await waitFor(() =>
      expect(comporElencoCampeonato).toHaveBeenCalledWith(
        'camp-1',
        '2',
        'access-capitao',
        ['membro-capitao', 'membro-atleta-2'],
      ),
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Retirar time do campeonato' }),
    );
    fireEvent.change(await screen.findByLabelText('Motivo da retirada'), {
      target: { value: 'Sem elenco disponível' },
    });
    fireEvent.click(
      screen.getByLabelText(/Confirmo que desejo retirar o time/i),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar retirada' }));

    await waitFor(() =>
      expect(retirarTimeCampeonato).toHaveBeenCalledWith(
        'camp-1',
        '2',
        'access-capitao',
      ),
    );
    expect(
      await screen.findByText('Time retirado de Liga Municipal.'),
    ).toBeVisible();
  });

  it('mostra prévia imediata do escudo selecionado antes do envio', async () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:escudo-previa');
    URL.revokeObjectURL = vi.fn();

    try {
      render(<TelaGerenciarTime />);
      const input = await screen.findByLabelText('Arquivo do escudo');
      const arquivo = new File(['png'], 'escudo.png', { type: 'image/png' });
      fireEvent.change(input, { target: { files: [arquivo] } });

      const previa = await screen.findByAltText(
        'Prévia do novo escudo de Leões FC',
      );
      expect(previa).toHaveAttribute('src', 'blob:escudo-previa');
      expect(enviarEscudo).not.toHaveBeenCalled();
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
});
