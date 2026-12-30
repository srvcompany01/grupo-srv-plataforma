import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarTelas } from '@/servicos/telas'
import { ListaFunis } from './ListaFunis'

export default async function PaginaFunis() {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const telas = await listarTelas(sb, 'funil')
  return (
    <div className="page-shell">
      <ListaFunis telas={telas} euId={eu.id} />
    </div>
  )
}
