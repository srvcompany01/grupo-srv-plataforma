'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/field'
import { avisar } from '@/componentes/tarefas/avisar'
import { salvarResultadoMesAcao } from '@/acoes/performance'

const moeda = (n: number | null) => (n === null ? '' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))

/** Faturamento, número de vendas e observação do mês (só a equipe lança). */
export function LancarMes({ clienteId, mes, faturamento, vendas, notas }: { clienteId: string; mes: string; faturamento: number | null; vendas: number | null; notas: string }) {
  const [v, setV] = useState({ faturamento: moeda(faturamento), vendas: vendas === null ? '' : String(vendas), notas })
  const [pendente, iniciar] = useTransition()
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); iniciar(async () => { avisar(await salvarResultadoMesAcao(clienteId, mes, v), true) }) }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Faturamento do mês (R$) · obrigatório">{(p) => <Input {...p} inputMode="decimal" required placeholder="25.000,00" value={v.faturamento} onChange={(e) => setV({ ...v, faturamento: e.target.value })} />}</Field>
        <Field label="Número de vendas (opcional)">{(p) => <Input {...p} inputMode="numeric" placeholder="12" value={v.vendas} onChange={(e) => setV({ ...v, vendas: e.target.value })} />}</Field>
      </div>
      <Field label="Observação (opcional)">{(p) => <Textarea {...p} rows={2} maxLength={500} placeholder="Ex.: promoção de aniversário, feriado, estoque baixo…" value={v.notas} onChange={(e) => setV({ ...v, notas: e.target.value })} />}</Field>
      <Button type="submit" variant="primary" disabled={pendente} className="self-start">Salvar o mês</Button>
    </form>
  )
}
