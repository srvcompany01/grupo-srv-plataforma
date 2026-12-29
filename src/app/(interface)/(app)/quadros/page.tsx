import { ListaTelas } from '@/componentes/telas/ListaTelas'
import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarTelas } from '@/servicos/telas'
import './quadros.css'

export default async function PaginaQuadros() {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const telas = await listarTelas(sb, 'quadro')
  return (
    <div className="qd page-shell">
      <main className="space-y-3">
        <ListaTelas tipo="quadro" telas={telas} euId={eu.id} />
      </main>
    </div>
  )
}
