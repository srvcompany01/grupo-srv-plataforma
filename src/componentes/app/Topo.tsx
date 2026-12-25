'use client'

import { Building2, CalendarPlus, CheckSquare, FileText, ImagePlus, LayoutGrid, Menu, PencilRuler, Plus, Search, Sparkles, Video } from 'lucide-react'
import Link from 'next/link'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut, DropdownMenuTrigger } from '@/componentes/ui/dropdown-menu'
import type { ModoTema } from '@/dominio/tema-lateral'
import type { Aviso } from '@/servicos/avisos'
import type { CronometroAtivo } from '@/servicos/tempo'
import { CronometroTopo } from './CronometroTopo'
import { MenuPerfil } from './MenuPerfil'
import { BotaoIcone } from './pecas'
import { SeletorClienteTopo, type ClienteTopo } from './SeletorClienteTopo'
import { SinoAvisos } from './SinoAvisos'

const CRIAR = [
  { href: '/documentos', rotulo: 'Documento', Icone: FileText },
  { href: '/quadros', rotulo: 'Quadro branco', Icone: PencilRuler },
  { href: '/agenda', rotulo: 'Evento', Icone: CalendarPlus },
  { href: '/clientes', rotulo: 'Cliente', Icone: Building2 },
  { href: '/agendamentos', rotulo: 'Post', Icone: ImagePlus },
  { href: '/reunioes', rotulo: 'Reunião', Icone: Video },
]

export type PropsTopo = {
  clientes: ClienteTopo[]
  avisos: Aviso[]
  naoLidos: number
  euId: string
  nome: string
  papel: string
  tema: ModoTema
  cronometro: CronometroAtivo | null
}

/** Barra do topo, igual em todas as telas: busca, cliente, criar, avisos, cronômetro, Emma e perfil. */
export function Topo({ clientes, avisos, naoLidos, euId, nome, papel, tema, cronometro, emma, aoAbrirMenu, aoBuscar, aoCriarTarefa, aoAbrirAjuda }: PropsTopo & { emma: { aberta: boolean; alternar: () => void } | null; aoAbrirMenu: () => void; aoBuscar: () => void; aoCriarTarefa: () => void; aoAbrirAjuda: () => void }) {
  return (
    <header className="no-print shrink-0 border-b border-line bg-surface">
      <div className="flex h-12 items-center gap-1 px-2 md:gap-1.5 md:px-3">
        <BotaoIcone rotulo="Abrir menu" icone={Menu} onClick={aoAbrirMenu} className="md:hidden" />
        <button type="button" onClick={aoBuscar} className="flex h-8 min-w-0 max-w-md flex-1 items-center gap-2 rounded-lg border border-line bg-subtle px-2.5 text-left text-muted hover:border-line-strong max-md:hidden">
          <Search size={14} aria-hidden="true" className="shrink-0" /><span className="min-w-0 flex-1 truncate">Buscar</span><span className="text-xs text-faint">Ctrl K</span>
        </button>
        <div className="w-52 shrink-0 max-lg:w-44 max-md:hidden"><SeletorClienteTopo clientes={clientes} /></div>
        <div className="ml-auto flex items-center gap-0.5 md:gap-1">
          <BotaoIcone rotulo="Buscar" icone={Search} onClick={aoBuscar} className="md:hidden" />
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Criar" className="botao botao-primario max-md:w-10 max-md:px-0"><Plus aria-hidden="true" /><span className="max-md:hidden">Criar</span></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onSelect={aoCriarTarefa}><CheckSquare aria-hidden="true" /> Tarefa <DropdownMenuShortcut>C</DropdownMenuShortcut></DropdownMenuItem>
              {CRIAR.map(({ href, rotulo, Icone }) => <DropdownMenuItem key={href} asChild><Link href={href}><Icone aria-hidden="true" /> {rotulo}</Link></DropdownMenuItem>)}
              {papel === 'admin' && <DropdownMenuItem asChild><Link href="/config/espacos"><LayoutGrid aria-hidden="true" /> Espaço, pasta ou lista</Link></DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
          <SinoAvisos avisos={avisos} naoLidos={naoLidos} euId={euId} />
          <CronometroTopo cronometro={cronometro} />
          {emma && <BotaoIcone rotulo="Emma (E)" icone={Sparkles} ativo={emma.aberta} aria-pressed={emma.aberta} onClick={emma.alternar} />}
          <MenuPerfil nome={nome} papel={papel} tema={tema} aoAbrirAjuda={aoAbrirAjuda} />
        </div>
      </div>
      <div className="px-2 pb-2 md:hidden"><SeletorClienteTopo clientes={clientes} /></div>
    </header>
  )
}
