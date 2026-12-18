import { EsqueletoPagina } from '@/components/ui/animacoes-futebol';

export default function AccountLoading() {
  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-8 sm:px-6 lg:px-8">
      <EsqueletoPagina titulo="Carregando sua área..." colunas={2} />
    </div>
  );
}
