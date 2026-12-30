'use client'

import { useState, useTransition } from 'react'
import { salvarContextoAcao } from '@/acoes/editor-blog'
import { avisar } from '@/componentes/tarefas/avisar'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/field'

/** Contexto da marca (uma vez para todos os artigos): nome, oferta, promessa, tom, o que nunca prometer, contatos. */
export function ContextoMarca({ inicial, campos }: { inicial: Record<string, string | boolean>; campos: { chave: string; rotulo: string; longo?: boolean }[] }) {
  const [v, setV] = useState(inicial)
  const [pendente, iniciar] = useTransition()
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        {campos.map((c) => (
          <label key={c.chave} className={`block space-y-1 ${c.longo ? 'md:col-span-2' : ''}`}>
            <span className="text-xs font-medium text-muted">{c.rotulo}</span>
            {c.longo ? (
              <Textarea rows={2} value={String(v[c.chave] ?? '')} onChange={(e) => setV({ ...v, [c.chave]: e.target.value })} maxLength={1500} />
            ) : (
              <Input value={String(v[c.chave] ?? '')} onChange={(e) => setV({ ...v, [c.chave]: e.target.value })} maxLength={300} />
            )}
          </label>
        ))}
      </div>
      <label className="flex items-start gap-2 text-rotulo">
        <input type="checkbox" className="mt-0.5" checked={v.allow_ai_training === true} onChange={(e) => setV({ ...v, allow_ai_training: e.target.checked })} />
        <span>Permitir que robôs que <strong>só treinam IA</strong> (GPTBot, Google-Extended, CCBot…) leiam o blog. Os robôs de <strong>busca</strong> por IA (ChatGPT Search, Perplexity) já estão liberados, porque trazem visitas.</span>
      </label>
      <Button variant="primary" disabled={pendente} onClick={() => iniciar(async () => { avisar(await salvarContextoAcao(v), true) })}>Salvar contexto</Button>
    </div>
  )
}
