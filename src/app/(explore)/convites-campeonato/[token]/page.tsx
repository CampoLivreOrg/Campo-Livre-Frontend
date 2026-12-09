import { GuardaSessao } from '@/components/autenticacao/guarda-sessao';
import { TelaResponderConviteCampeonato } from '@/screens/atleta/responder-convite-campeonato';

export default function Page() {
  return (
    <GuardaSessao mensagem="Validando a conta capitã destinatária do convite...">
      <TelaResponderConviteCampeonato />
    </GuardaSessao>
  );
}
