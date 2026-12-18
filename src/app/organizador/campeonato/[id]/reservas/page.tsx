import dynamic from 'next/dynamic';

import { CarregandoCampo } from '@/components/ui/animacoes-futebol';

const TelaReservasCampeonato = dynamic(
  () =>
    import('@/screens/organizador/reservas').then(
      (m) => m.TelaReservasCampeonato,
    ),
  { loading: () => <CarregandoCampo mensagem="Carregando reservas..." /> },
);

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TelaReservasCampeonato campeonatoId={id} />;
}
