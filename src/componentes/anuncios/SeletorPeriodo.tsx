'use client'

import { CalendarRange, RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Popover, PopoverAnchor, PopoverContent } from '@/componentes/ui/popover'
import { atalhoPeriodo, consultaPeriodo, rotuloPeriodo, type AtalhoPeriodo, type PeriodoAnuncios } from '@/dominio/periodo-anuncios'
import { botaoPrimario, campo, rotulo } from '@/lib/ui'

const ATALHOS: [AtalhoPeriodo, string][] = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['semana', 'Esta semana'], [7, 'Últimos 7 dias'], [30, 'Últimos 30 dias']]

/** Período dos resultados: hoje, ontem, esta semana, 7 e 30 dias ou datas escolhidas. */
export function SeletorPeriodo({ base, periodo, hoje }: { base: string; periodo: PeriodoAnuncios; hoje: string }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [de, setDe] = useState(periodo.de)
  const [ate, setAte] = useState(periodo.ate)
  // `base` pode já ter outros filtros (ex.: ?cliente=…): o período entra junto.
  const ir = (p: PeriodoAnuncios) => router.push(consultaPeriodo(p) ? `${base}${base.includes('?') ? '&' : '?'}${consultaPeriodo(p)}` : base, { scroll: false })
  const abrirDatas = () => { setDe(periodo.de); setAte(periodo.ate); setAberto(true) }
  const escolher = (v: string) => {
    const atalho = ATALHOS.find(([a]) => String(a) === v)?.[0]
    if (atalho) ir(atalhoPeriodo(atalho, hoje))
    else abrirDatas()
  }
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverAnchor asChild>
        <div className="flex min-w-0 items-center gap-2 max-sm:w-full">
          <select aria-label="Período dos resultados" className={`${campo} sm:w-44`} value={periodo.atalho ? String(periodo.atalho) : 'datas'} onChange={(e) => escolher(e.target.value)}>
            {ATALHOS.map(([a, nome]) => <option key={a} value={a}>{nome}</option>)}
            {periodo.atalho ? <option value="escolher">Personalizado…</option> : <option value="datas">{rotuloPeriodo(periodo)}</option>}
          </select>
          {!periodo.atalho && <button type="button" className="botao botao-icone" aria-label="Mudar as datas" title="Mudar as datas" onClick={abrirDatas}><CalendarRange /></button>}
          {periodo.atalho === 'hoje' && <button type="button" className="botao botao-icone" aria-label="Atualizar os dados de hoje" title="Atualizar os dados de hoje" onClick={() => router.refresh()}><RefreshCw /></button>}
        </div>
      </PopoverAnchor>
      <PopoverContent align="end" aria-label="Escolher período" className="flex w-60 flex-col gap-2.5 p-3">
        <label className="flex flex-col gap-1"><span className={rotulo}>De</span><input type="date" className={campo} value={de} max={ate || hoje} onChange={(e) => setDe(e.target.value)} /></label>
        <label className="flex flex-col gap-1"><span className={rotulo}>Até</span><input type="date" className={campo} value={ate} min={de} max={hoje} onChange={(e) => setAte(e.target.value)} /></label>
        <button type="button" className={botaoPrimario} disabled={!de || !ate || de > ate} onClick={() => { setAberto(false); ir({ de, ate, atalho: null }) }}>Aplicar</button>
      </PopoverContent>
    </Popover>
  )
}
