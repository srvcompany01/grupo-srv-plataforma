import { CabecalhoPagina } from '@/componentes/CabecalhoPagina'
import { PenTool } from 'lucide-react'
import { ListaTelas } from '@/componentes/telas/ListaTelas'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarTelas } from '@/servicos/telas'

export default async function PaginaQuadros() {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const telas = await listarTelas(sb, 'quadro')
  return (
    <div className="page-shell">
      <CabecalhoPagina assunto="Estratégia" titulo="Quadros" />
      <main className="space-y-4">
        <ListaTelas tipo="quadro" telas={telas} euId={eu.id} />
      </main>
    </div>
  )
}
