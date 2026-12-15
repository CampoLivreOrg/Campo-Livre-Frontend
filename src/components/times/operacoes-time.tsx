'use client';

import { useCallback, useEffect, useState } from 'react';

import { CampoFormulario } from '@/components/layout/campo-formulario';
import { CartaoFormulario } from '@/components/layout/cartao-formulario';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTimesApi } from '@/contexts/times-api';
import { useSessao } from '@/hooks/use-sessao';
import { ErroApi } from '@/services/api/problem-details';
import type { HistoricoMembroTime, MembroElenco } from '@/types/api/times';

const rotuloFuncao: Record<'CAPITAO' | 'ATLETA', string> = {
  CAPITAO: 'Capitão',
  ATLETA: 'Atleta',
};

const rotuloOrigem: Record<'FUNDADOR' | 'CONVITE', string> = {
  FUNDADOR: 'Fundador',
  CONVITE: 'Convite',
};

function formatarMotivoSaida(motivo: string | null): string {
  if (!motivo) return 'motivo não informado';
  const mapa: Record<string, string> = {
    SAIDA_VOLUNTARIA: 'Saída voluntária',
    REMOCAO_CAPITAO: 'Remoção pelo capitão',
    DESATIVACAO_CONTA: 'Desativação de conta',
  };
  return mapa[motivo] ?? motivo;
}

export function OperacoesTime({
  timeId,
  status,
  onStatusChange,
}: {
  timeId: string;
  status: 'ATIVO' | 'DESATIVADO';
  onStatusChange: (status: 'ATIVO' | 'DESATIVADO') => void;
}) {
  const api = useTimesApi();
  const { executarAutenticado } = useSessao();
  const [elenco, setElenco] = useState<MembroElenco[]>([]);
  const [historico, setHistorico] = useState<HistoricoMembroTime[]>([]);

  // Campos separados por ação (nunca compartilhar estado entre remover, transferir e desativar)
  const [motivoRemocao, setMotivoRemocao] = useState('');
  const [confirmarRemocao, setConfirmarRemocao] = useState(false);
  const [confirmarTransferencia, setConfirmarTransferencia] = useState(false);
  const [motivoDesativacao, setMotivoDesativacao] = useState('');
  const [confirmarCiclo, setConfirmarCiclo] = useState(false);

  const [ocupado, setOcupado] = useState(false);
  const [sucesso, setSucesso] = useState('');
  const [erro, setErro] = useState('');

  const recarregarElencoEHistorico = useCallback(async () => {
    const [resElenco, resHistorico] = await Promise.allSettled([
      api.listarElenco(timeId, 1, 100),
      executarAutenticado((accessToken) =>
        api.listarHistoricoElenco(timeId, accessToken, 1, 20),
      ),
    ]);
    if (resElenco.status === 'fulfilled') {
      setElenco(resElenco.value.itens);
    }
    if (resHistorico.status === 'fulfilled') {
      setHistorico(resHistorico.value.itens);
    }
  }, [api, executarAutenticado, timeId]);

  useEffect(() => {
    let ativo = true;
    void api.listarElenco(timeId, 1, 100).then((pagina) => {
      if (ativo) setElenco(pagina.itens);
    });
    void executarAutenticado((accessToken) =>
      api.listarHistoricoElenco(timeId, accessToken, 1, 20),
    ).then(
      (pagina) => {
        if (ativo) setHistorico(pagina.itens);
      },
      () => {
        // Histórico é privado; ausência de permissão não impede o elenco público.
      },
    );
    return () => {
      ativo = false;
    };
  }, [api, executarAutenticado, timeId]);

  async function executar(
    operacao: (accessToken: string) => Promise<unknown>,
    mensagemSucesso: string,
    mensagemErroPadrao = 'A operação não foi concluída. Verifique sua permissão e o estado atual do vínculo ou do time.',
  ): Promise<boolean> {
    setOcupado(true);
    setErro('');
    setSucesso('');
    try {
      await executarAutenticado(operacao);
      setSucesso(mensagemSucesso);
      return true;
    } catch (error) {
      if (
        error instanceof ErroApi &&
        error.problem.codigo === 'CAPITAO_NAO_PODE_SAIR'
      ) {
        setErro('Transfira a capitania antes de sair do time.');
      } else if (
        error instanceof ErroApi &&
        error.problem.detail &&
        !/^[A-Z0-9_]+$/.test(error.problem.detail.trim())
      ) {
        setErro(error.problem.detail);
      } else {
        setErro(mensagemErroPadrao);
      }
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function remover(membroId: string) {
    if (!confirmarRemocao || !motivoRemocao.trim()) return;
    const concluiu = await executar(
      (accessToken) =>
        api.removerAtleta(timeId, membroId, accessToken, motivoRemocao.trim()),
      'Atleta removido e participações contextuais encerradas.',
    );
    if (!concluiu) return;
    setElenco((atual) => atual.filter((item) => item.membroId !== membroId));
    setConfirmarRemocao(false);
    setMotivoRemocao('');
    void recarregarElencoEHistorico();
  }

  async function transferir(sucessorMembroId: string) {
    if (!confirmarTransferencia) return;
    const concluiu = await executar(
      (accessToken) =>
        api.transferirCapitania(timeId, sucessorMembroId, accessToken),
      'Capitania transferida. Suas capacidades foram atualizadas pelo servidor.',
    );
    if (!concluiu) return;
    setConfirmarTransferencia(false);
    void recarregarElencoEHistorico();
  }

  function tentarSairComoCapitao() {
    setSucesso('');
    setErro('Transfira a capitania antes de sair do time.');
  }

  async function alterarCiclo() {
    if (!confirmarCiclo) return;
    if (status === 'ATIVO' && !motivoDesativacao.trim()) return;
    if (status === 'ATIVO') {
      const concluiu = await executar(
        (accessToken) =>
          api.desativarTime(timeId, accessToken, motivoDesativacao.trim()),
        'Time desativado e convites pendentes tratados pelo servidor.',
      );
      if (!concluiu) return;
      onStatusChange('DESATIVADO');
    } else {
      const concluiu = await executar(
        (accessToken) => api.reativarTime(timeId, accessToken),
        'Time reativado sem restaurar convites anteriores.',
      );
      if (!concluiu) return;
      onStatusChange('ATIVO');
    }
    setConfirmarCiclo(false);
    setMotivoDesativacao('');
  }

  return (
    <section className="mt-6 space-y-6" aria-labelledby="operacoes-time-title">
      <CartaoFormulario>
        <div>
          <h2
            id="operacoes-time-title"
            className="font-display text-xl font-bold"
          >
            Elenco e vínculos
          </h2>
          <p className="text-sm text-muted-foreground">
            Remoções e saídas preservam o histórico e encerram participações
            contextuais ativas conforme a resposta do servidor.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3 rounded-md border border-border p-3">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Remoção de atleta
            </p>
            <CampoFormulario label="Motivo da remoção" htmlFor="motivo-remocao">
              <Input
                id="motivo-remocao"
                value={motivoRemocao}
                placeholder="Ex.: Solicitação do atleta ou saída da equipe"
                onChange={(event) => {
                  setMotivoRemocao(event.target.value);
                  setErro('');
                }}
              />
            </CampoFormulario>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={confirmarRemocao}
                onChange={(event) => setConfirmarRemocao(event.target.checked)}
              />
              Confirmo a remoção do atleta selecionado.
            </label>
          </div>

          <div className="space-y-3 rounded-md border border-border p-3">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Transferência de capitania
            </p>
            <p className="text-sm text-muted-foreground">
              Ao transferir a capitania, você passa a atuar como atleta comum e
              o sucessor assume a gestão do time.
            </p>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={confirmarTransferencia}
                onChange={(event) =>
                  setConfirmarTransferencia(event.target.checked)
                }
              />
              Confirmo a transferência da capitania.
            </label>
          </div>
        </div>

        <div className="divide-y divide-border border-y border-border">
          {elenco.map((membro) => (
            <div
              key={membro.membroId}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="font-semibold">{membro.nome}</p>
                <p className="text-sm text-muted-foreground">
                  {rotuloFuncao[membro.funcao]} · @{membro.nomeUsuario}
                </p>
              </div>
              {membro.funcao === 'ATLETA' ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="campoOutline"
                    disabled={ocupado || !confirmarTransferencia}
                    onClick={() => void transferir(membro.membroId)}
                  >
                    Transferir capitania
                  </Button>
                  <Button
                    type="button"
                    variant="campoOutline"
                    disabled={
                      ocupado || !confirmarRemocao || !motivoRemocao.trim()
                    }
                    onClick={() => void remover(membro.membroId)}
                  >
                    Remover atleta
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <div className="space-y-2 border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">
            Transfira a capitania antes de sair do time.
          </p>
          <Button
            type="button"
            variant="campoOutline"
            disabled={ocupado}
            onClick={tentarSairComoCapitao}
          >
            Sair do time
          </Button>
        </div>
      </CartaoFormulario>

      <CartaoFormulario>
        <h2 className="font-display text-xl font-bold">Histórico do elenco</h2>
        {historico.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Histórico indisponível ou sem registros para esta conta.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {historico.map((item) => (
              <div key={item.membroId} className="py-3 text-sm">
                <p className="font-semibold">{item.nome}</p>
                <p className="text-muted-foreground">
                  {rotuloOrigem[item.origem]} · {rotuloFuncao[item.funcaoAtual]}{' '}
                  · entrada{' '}
                  {new Date(item.entrouEm).toLocaleDateString('pt-BR')}
                </p>
                {item.saiuEm ? (
                  <p className="text-muted-foreground">
                    Saída em {new Date(item.saiuEm).toLocaleDateString('pt-BR')}{' '}
                    · {formatarMotivoSaida(item.motivoSaida)}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </CartaoFormulario>

      <CartaoFormulario>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Ciclo do time</h2>
          <span
            className={
              status === 'ATIVO'
                ? 'rounded-sm border border-green-mid/40 bg-green-pale px-2.5 py-0.5 text-xs font-semibold text-green-dark uppercase'
                : 'rounded-sm border border-danger/40 bg-danger/5 px-2.5 py-0.5 text-xs font-semibold text-danger uppercase'
            }
          >
            {status === 'ATIVO' ? 'Ativo' : 'Desativado'}
          </span>
        </div>

        {status === 'ATIVO' ? (
          <CampoFormulario
            label="Motivo da desativação"
            htmlFor="motivo-desativacao"
          >
            <Input
              id="motivo-desativacao"
              value={motivoDesativacao}
              placeholder="Ex.: Encerramento das atividades da equipe"
              onChange={(event) => {
                setMotivoDesativacao(event.target.value);
                setErro('');
              }}
            />
          </CampoFormulario>
        ) : (
          <p className="text-sm text-muted-foreground">
            A reativação preserva identidade e histórico, mas não restaura
            convites encerrados.
          </p>
        )}

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={confirmarCiclo}
            onChange={(event) => setConfirmarCiclo(event.target.checked)}
          />
          {status === 'ATIVO'
            ? 'Confirmo a desativação do time e o cancelamento dos convites pendentes.'
            : 'Confirmo a reativação do time.'}
        </label>

        <Button
          type="button"
          variant="campoOutline"
          disabled={
            ocupado ||
            !confirmarCiclo ||
            (status === 'ATIVO' && !motivoDesativacao.trim())
          }
          onClick={() => void alterarCiclo()}
        >
          {status === 'ATIVO' ? 'Desativar time' : 'Reativar time'}
        </Button>
      </CartaoFormulario>

      {sucesso ? (
        <p
          role="status"
          className="border-l-2 border-green-mid bg-green-pale px-4 py-3 text-sm font-medium text-green-dark"
        >
          {sucesso}
        </p>
      ) : null}

      {erro ? (
        <p
          role="alert"
          className="border-l-2 border-danger bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          {erro}
        </p>
      ) : null}
    </section>
  );
}
