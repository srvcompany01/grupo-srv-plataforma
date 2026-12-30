import { exigirEquipe } from '@/infra/supabase/sessao'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { listarTelas } from '@/servicos/telas'
import { GradeQuadros } from './GradeQuadros'

export default async function PaginaQuadros() {
  const eu = await exigirEquipe()
  const sb = await criarClienteServidor()
  const telas = await listarTelas(sb, 'quadro')
  return (
    <div className="page-shell">
      <GradeQuadros telas={telas} euId={eu.id} />
    </div>
  )
}
