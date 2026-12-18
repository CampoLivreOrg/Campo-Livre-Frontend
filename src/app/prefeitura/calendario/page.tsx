import dynamic from 'next/dynamic';

import { CarregandoCampo } from '@/components/ui/animacoes-futebol';

const TelaCalendarioReservas = dynamic(
  () =>
    import('@/screens/prefeitura/calendario-reservas').then(
      (m) => m.TelaCalendarioReservas,
    ),
  {
    loading: () => (
      <CarregandoCampo mensagem="Carregando calendário de reservas..." />
    ),
  },
);

export default function Page() {
  return <TelaCalendarioReservas />;
}
