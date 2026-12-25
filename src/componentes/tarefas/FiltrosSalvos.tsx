'use client'

import { ChevronDown, Save, Trash2 } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { removerFiltroSalvoAcao, salvarFiltroAcao } from '@/app/(app)/listas/acoes-visao'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/componentes/ui/dropdown-menu'
import { aplicarFiltroSalvo, filtrosEmTexto, type Filtros } from '@/dominio/filtros'
import { enderecoDaVisao } from '@/dominio/visao-salva'
import type { FiltroSalvo } from '@/servicos/visoes'
import { avisar } from './avisar'

/** Filtros salvos da pessoa nesta lista, como os filtros se combinam (E / OU) e o botão que guarda o filtro atual. */
export function FiltrosSalvos({ listaId, filtros, salvos }: { listaId: string; filtros: Filtros; salvos: FiltroSalvo[] }) {
  const router = useRouter()
  const caminho = usePathname()
  const [pendente, iniciar] = useTransition()
  const ir = (f: Filtros) => router.replace(enderecoDaVisao(caminho, f), { scroll: false })
  const textoAtual = filtrosEmTexto(filtros)
  const igual = salvos.find((f) => f.params === textoAtual)
  const rotulo = igual?.nome ?? (textoAtual ? 'Filtro sem salvar' : 'Tudo')

  const salvar = () => {
    const nome = window.prompt('Nome do filtro')
    if (!nome?.trim()) return
    iniciar(async () => {
      if (avisar(await salvarFiltroAcao(listaId, nome, textoAtual), true)) router.refresh()
    })
  }
  const remover = (id: string) =>
    iniciar(async () => {
      if (avisar(await removerFiltroSalvoAcao(id), true)) router.refresh()
    })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={`Filtros salvos: ${rotulo}`} className="campo flex w-48 items-center justify-between gap-2 px-2.5 max-md:text-[16px]! max-sm:grow max-sm:basis-1/2">
          <span className="truncate">{rotulo}</span><ChevronDown size={14} aria-hidden="true" className="text-faint" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuItem onSelect={() => ir(aplicarFiltroSalvo(filtros, ''))}>Tudo</DropdownMenuItem>
          {salvos.map((f) => (
            <DropdownMenuItem key={f.id} onSelect={() => ir(aplicarFiltroSalvo(filtros, f.params))} className="justify-between">
              <span className="truncate">{f.nome}</span>
              <button type="button" aria-label={`Remover ${f.nome}`} disabled={pendente} onClick={(e) => { e.stopPropagation(); remover(f.id) }} className="botao botao-fantasma botao-icone botao-mini">
                <Trash2 aria-hidden="true" />
              </button>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Combinar filtros</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={filtros.logica} onValueChange={(v) => ir({ ...filtros, logica: v as Filtros['logica'] })}>
            <DropdownMenuRadioItem value="e">E: todos precisam bater</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="ou">OU: basta um bater</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <button type="button" className="botao" disabled={!textoAtual || !!igual || pendente} onClick={salvar}><Save aria-hidden="true" />Salvar filtro</button>
    </>
  )
}
