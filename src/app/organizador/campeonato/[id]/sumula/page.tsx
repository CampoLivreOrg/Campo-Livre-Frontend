import dynamic from 'next/dynamic';

import { CarregandoCampo } from '@/components/ui/animacoes-futebol';
import { obterModoAplicacao } from '@/config/modo-aplicacao';
import { EntradaSumulaSemPartida } from '@/screens/organizador/entrada-sumula-sem-partida';

const TelaSumulaChaveamento = dynamic(
  () =>
    import('@/screens/organizador/sumula-chaveamento').then(
      (m) => m.TelaSumulaChaveamento,
    ),
  { loading: () => <CarregandoCampo mensagem="Carregando súmula..." /> },
);

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ partida?: string }>;
}) {
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  return busca.partida ? (
    <TelaSumulaChaveamento campeonatoId={id} partidaId={busca.partida} />
  ) : (
    <EntradaSumulaSemPartida modo={obterModoAplicacao()} campeonatoId={id} />
  );
}
