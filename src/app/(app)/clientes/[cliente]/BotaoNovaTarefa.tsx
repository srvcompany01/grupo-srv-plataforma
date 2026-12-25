'use client'

import { Plus } from 'lucide-react'
import { useCasca } from '@/componentes/app/contexto-casca'

/** Abre a mesma janela "Nova tarefa" do topo, já com este cliente escolhido. */
export function BotaoNovaTarefa() {
  const { criarTarefa } = useCasca()
  return <button type="button" onClick={criarTarefa} className="botao botao-primario"><Plus size={15} aria-hidden="true" /> Nova tarefa</button>
}
