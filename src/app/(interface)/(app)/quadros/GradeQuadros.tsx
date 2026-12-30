'use client'

import { Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { criarTelaAcao, excluirTelaAcao } from '@/acoes/telas'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Grid, Toolbar } from '@/components/blocks'
import { Button, IconButton } from '@/components/ui/button'
import { Card, EmptyState } from '@/components/ui/states'
import type { ResumoTela } from '@/servicos/telas'

const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Belem' })

export function GradeQuadros({ telas, euId }: { telas: ResumoTela[]; euId: string }) {
  const router = useRouter()
  const confirmar = useConfirmar()
  const [pendente, iniciar] = useTransition()
  const criar = () => iniciar(async () => { const r = await criarTelaAcao('quadro', 'Quadro sem título', false); avisar(r); if (r?.id) router.push(`/quadros/${r.id}`) })
  const excluir = async (t: ResumoTela) => {
    if (!(await confirmar({ titulo: `Excluir "${t.titulo}"?`, descricao: 'Tudo o que está nele será apagado e não dá para recuperar.', confirmar: 'Excluir', perigo: true }))) return
    iniciar(async () => { if (avisar(await excluirTelaAcao('quadro', t.id), true)) router.refresh() })
  }
  return (
    <div className="flex flex-col gap-3">
      <Toolbar><Button variant="primary" icon={Plus} className="ml-auto" disabled={pendente} onClick={criar}>Novo quadro</Button></Toolbar>
      {!telas.length ? <Card><EmptyState title="Sem quadros" text="Crie o primeiro para brainstorms, mapas e ideias soltas." /></Card> : null}
      <Grid min="15rem">{telas.map((t) => (
        <div key={t.id} className="overflow-hidden rounded-xl border border-line bg-surface hover:border-line-strong">
          <Link href={`/quadros/${t.id}`} className="block">
            <span aria-hidden className="block h-28 w-full bg-subtle [background-image:radial-gradient(var(--line-strong)_1px,transparent_1px)] [background-size:14px_14px]" />
            <span className="block px-3 pt-3"><span className="block truncate font-semibold">{t.titulo}</span><span className="block truncate text-xs text-muted">{t.donoNome ?? '—'}, {dia.format(new Date(t.atualizadoEm))}</span></span>
          </Link>
          <div className="flex min-h-9 items-center px-1 pb-1">{t.donoId === euId ? <IconButton icon={Trash2} label={`Excluir ${t.titulo}`} disabled={pendente} onClick={() => excluir(t)} /> : null}</div>
        </div>
      ))}</Grid>
    </div>
  )
}
