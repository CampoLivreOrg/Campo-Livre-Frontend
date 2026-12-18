import { EsqueletoPagina } from '@/components/ui/animacoes-futebol';

export default function ExploreLoading() {
  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-8 sm:px-6 lg:px-8">
      <EsqueletoPagina titulo="Carregando conteúdo público..." colunas={3} />
    </div>
  );
}
