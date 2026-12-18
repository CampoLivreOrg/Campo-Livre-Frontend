import dynamic from 'next/dynamic';

import { CarregandoCampo } from '@/components/ui/animacoes-futebol';

const TelaChaveamento = dynamic(
  () =>
    import('@/screens/organizador/chaveamento').then((m) => m.TelaChaveamento),
  { loading: () => <CarregandoCampo mensagem="Carregando chaveamento..." /> },
);

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TelaChaveamento campeonatoId={id} />;
}
