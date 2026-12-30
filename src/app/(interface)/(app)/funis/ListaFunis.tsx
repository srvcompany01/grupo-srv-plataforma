'use client'

import { Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { criarTelaAcao, excluirTelaAcao } from '@/acoes/telas'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Table, Toolbar } from '@/components/blocks'
import { Button, IconButton } from '@/components/ui/button'
import type { ResumoTela } from '@/servicos/telas'

const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Belem' })

export function ListaFunis({ telas, euId }: { telas: ResumoTela[]; euId: string }) {
  const router = useRouter()
  const confirmar = useConfirmar()
  const [pendente, iniciar] = useTransition()
  const criar = (modelo: boolean) => iniciar(async () => { const r = await criarTelaAcao('funil', 'Funil sem título', modelo); avisar(r); if (r?.id) router.push(`/funis/${r.id}`) })
  const excluir = async (t: ResumoTela) => {
    if (!(await confirmar({ titulo: `Excluir "${t.titulo}"?`, descricao: 'Tudo o que está nele será apagado e não dá para recuperar.', confirmar: 'Excluir', perigo: true }))) return
    iniciar(async () => { if (avisar(await excluirTelaAcao('funil', t.id), true)) router.refresh() })
  }
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><Button className="ml-auto" disabled={pendente} onClick={() => criar(true)}>Começar de um modelo</Button><Button variant="primary" icon={Plus} disabled={pendente} onClick={() => criar(false)}>Novo funil</Button></Toolbar>
      <Table label="Funis" rows={telas} onOpen={(t) => router.push(`/funis/${t.id}`)} empty="Nenhum funil ainda. Comece de um modelo pronto ou em branco."
        columns={[{ id: 'n', name: 'Funil', render: (t) => t.titulo, sort: (t) => t.titulo }, { id: 'd', name: 'Dono', render: (t) => t.donoNome ?? '—', sort: (t) => t.donoNome ?? '' }, { id: 'u', name: 'Atualizado', render: (t) => dia.format(new Date(t.atualizadoEm)), sort: (t) => t.atualizadoEm },
          { id: 'x', name: 'Ações', align: 'right', render: (t) => (t.donoId === euId ? <IconButton icon={Trash2} label={`Excluir ${t.titulo}`} disabled={pendente} onClick={() => excluir(t)} /> : null) }]} />
    </div>
  )
}
