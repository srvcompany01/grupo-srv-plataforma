import { CabecalhoPagina } from '@/componentes/CabecalhoPagina'
import { Filter } from 'lucide-react'
import { ListaTelas } from '@/componentes/telas/ListaTelas'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarTelas } from '@/servicos/telas'

import '../desenho-paginas.css'

export default async function PaginaFunis() {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const telas = await listarTelas(sb, 'funil')
  return (
    <div className="page-shell dsn">
      <CabecalhoPagina assunto="Estratégia" titulo="Funis" />
      <main className="dsn-funis space-y-3">
        <ListaTelas tipo="funil" telas={telas} euId={eu.id} />
      </main>
    </div>
  )
}
