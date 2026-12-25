'use client'

import { Save, Undo2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { restaurarVisaoAcao, salvarParamsDaVisaoAcao, salvarVisaoAcao } from '@/app/(app)/listas/acoes-visao'
import { avisar } from './avisar'

/**
 * Aparece quando a pessoa mexe na visualização (tipo, agrupamento ou filtros). "Salvar" faz a lista abrir assim sempre;
 * sem salvar, a próxima vez volta como estava (a salva, ou o original).
 */
export function SalvarVisao({ listaId, caminho, params, alterada, temSalva, vistaId }: { listaId: string; caminho: string; params: string; alterada: boolean; temSalva: boolean; /** Com abas: grava na própria aba em vez da visualização única da lista. */ vistaId?: string }) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()

  const salvar = () =>
    iniciar(async () => {
      if (avisar(await (vistaId ? salvarParamsDaVisaoAcao(vistaId, params) : salvarVisaoAcao(listaId, params)), true)) router.refresh()
    })
  const restaurar = () =>
    iniciar(async () => {
      if (!avisar(await (vistaId ? salvarParamsDaVisaoAcao(vistaId, '') : restaurarVisaoAcao(listaId)), true)) return
      router.replace(caminho, { scroll: false })
      router.refresh()
    })

  if (alterada) {
    return (
      <div className="flex items-center gap-1.5" role="group" aria-label="Visualização alterada">
        <button type="button" onClick={salvar} disabled={pendente} className="botao botao-primario" title="Salvar visualização">
          <Save aria-hidden="true" /> Salvar visualização
        </button>
        {/* URL limpa: volta para a salva (ou o original). */}
        <button type="button" onClick={() => router.replace(caminho, { scroll: false })} disabled={pendente} className="botao botao-fantasma" title="Descartar as mudanças desta tela">
          <Undo2 aria-hidden="true" /> Descartar
        </button>
      </div>
    )
  }
  if (temSalva) {
    return (
      <button type="button" onClick={restaurar} disabled={pendente} className="botao botao-fantasma botao-icone" aria-label="Voltar ao original" title="Esta visualização está salva do seu jeito. Clique para apagar a salva e voltar ao original.">
        <Undo2 aria-hidden="true" />
      </button>
    )
  }
  return null
}
