'use client'

import { BellRing, Radar, Search, Star } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { buscarLugaresAcao, definirLugarAcao, monitorarAcao, rodarGeogridAcao } from '@/acoes/gmn'
import { avisar } from '@/componentes/tarefas/avisar'
import { GRADES } from '@/dominio/gmn'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/field'
import type { LugarResumo } from '@/servicos/places'

/** Procura o negócio do cliente no Google e liga o lugar certo ao cadastro. */
export function LigarLugar({ clienteId, sugestao }: { clienteId: string; sugestao: string }) {
  const [texto, setTexto] = useState(sugestao)
  const [lista, setLista] = useState<LugarResumo[] | null>(null)
  const [pendente, iniciar] = useTransition()
  const buscar = () => iniciar(async () => {
    const r = await buscarLugaresAcao(texto)
    if ('erro' in r) avisar(r)
    else setLista(r)
  })
  return (
    <div className="space-y-3">
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); buscar() }}>
        <Input className="!w-auto min-w-60 flex-1" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nome do negócio e cidade (ex.: Aurum Joalheria Belém)" aria-label="Buscar o negócio no Google" />
        <Button type="submit" variant="primary" icon={Search} disabled={pendente}>{pendente ? 'Buscando…' : 'Buscar no Google'}</Button>
      </form>
      {lista && (lista.length === 0 ? <p className="text-sm text-faint">Nada encontrado. Tente o nome como aparece no Maps e a cidade.</p> : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {lista.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{l.nome}</p>
                <p className="truncate text-xs text-faint">{l.endereco}{l.categoria ? ` · ${l.categoria}` : ''}</p>
              </div>
              {l.nota !== null && <span className="inline-flex items-center gap-1 tabular-nums text-muted"><Star className="h-3.5 w-3.5 fill-[#e08a00] text-[#e08a00]" />{l.nota.toLocaleString('pt-BR')} ({l.avaliacoes})</span>}
              <Button size="sm" disabled={pendente} onClick={() => iniciar(async () => { avisar(await definirLugarAcao(clienteId, l.id), true) })}>É este</Button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}

/** Palavra-chave, tamanho da grade e raio: roda o geogrid e abre o resultado. */
export function NovaVarredura({ clienteId, base, palavraInicial, gradeInicial = 5, raioInicial = 3 }: { clienteId: string; base: string; palavraInicial: string; gradeInicial?: number; raioInicial?: number }) {
  const router = useRouter()
  const [palavra, setPalavra] = useState(palavraInicial)
  const [grade, setGrade] = useState(gradeInicial)
  const [raio, setRaio] = useState(raioInicial)
  const [pendente, iniciar] = useTransition()
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        iniciar(async () => {
          const r = await rodarGeogridAcao(clienteId, palavra, grade, raio)
          if ('erro' in r) avisar(r)
          else router.push(`${base}&varredura=${r.id}`)
        })
      }}
    >
      <div className="min-w-56 flex-1">
        <Field label="Palavra-chave (como o cliente busca)">{(p) => <Input {...p} value={palavra} onChange={(e) => setPalavra(e.target.value)} placeholder="ex.: joalheria, dentista perto de mim" maxLength={80} />}</Field>
      </div>
      <Field label="Pontos da grade">{(p) => <Select {...p} className="!w-40" value={grade} onChange={(e) => setGrade(Number(e.target.value))}>
        {GRADES.map((g) => <option key={g} value={g}>{g}×{g} ({g * g} pontos)</option>)}
      </Select>}</Field>
      <Field label="Raio">{(p) => <Select {...p} className="!w-28" value={raio} onChange={(e) => setRaio(Number(e.target.value))}>
        {[...new Set([0.5, 1, 2, 3, 5, 8, 10, 15, 20, raioInicial])].sort((a, b) => a - b).map((r) => <option key={r} value={r}>{r.toLocaleString('pt-BR')} km</option>)}
      </Select>}</Field>
      <Button type="submit" variant="primary" icon={Radar} disabled={pendente}>{pendente ? `Varrendo ${grade * grade} pontos…` : 'Rodar geogrid'}</Button>
    </form>
  )
}

/** Liga ou desliga o geogrid automático (toda segunda) de uma palavra. */
export function BotaoMonitor({ clienteId, palavra, grade, raioKm, ligado }: { clienteId: string; palavra: string; grade: number; raioKm: number; ligado: boolean }) {
  const [pendente, iniciar] = useTransition()
  return (
    <Button size="sm" variant={ligado ? 'ghost' : 'secondary'} icon={BellRing} disabled={pendente} onClick={() => iniciar(async () => { avisar(await monitorarAcao(clienteId, palavra, grade, raioKm, !ligado), true) })}>
      {ligado ? 'Parar' : 'Acompanhar toda semana'}
    </Button>
  )
}
