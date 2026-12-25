'use client'

import { useState } from 'react'
import { comentarAcao, prepararEnvioAnexoAcao } from '@/app/(app)/tarefas/acoes'
import { CaixaMensagem } from '@/componentes/mensagens/CaixaMensagem'
import { Segmentado } from '@/componentes/ui/abas'
import { avisar } from '../avisar'
import type { PessoaMencao } from './SeletorMencao'

/** Comentário da tarefa: a caixa de mensagem com a escolha "interno / visível ao cliente". */
export function CaixaComentario({ tarefaId, pessoas }: { tarefaId: string; pessoas: PessoaMencao[] }) {
  const [interno, setInterno] = useState(true)
  return (
    <CaixaMensagem
      pessoas={pessoas}
      preparar={(a) => prepararEnvioAnexoAcao(tarefaId, a)}
      aoEnviar={async (texto, mencoes, anexos) => avisar(await comentarAcao(tarefaId, texto, interno, mencoes, anexos))}
      placeholder="Comentar… use @ para mencionar"
      rotulo="Novo comentário"
      rotuloEnviar="Comentar"
      extras={
        <Segmentado rotulo="Quem vê o comentário" valor={interno ? 'interno' : 'cliente'} aoMudar={(v) => setInterno(v === 'interno')} itens={[{ id: 'interno', nome: 'Interno' }, { id: 'cliente', nome: 'Visível ao cliente' }]} />
      }
    />
  )
}
