import { GuardaSessao } from '@/components/autenticacao/guarda-sessao';
import { TelaConvitesPrefeitura } from '@/screens/conta/convites-prefeitura';

export default function ConvitesPrefeituraPage() {
  return (
    <GuardaSessao mensagem="Carregando seus convites de Prefeitura...">
      <TelaConvitesPrefeitura />
    </GuardaSessao>
  );
}
