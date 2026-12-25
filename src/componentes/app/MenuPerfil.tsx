'use client'

import { Check, ChevronDown, Keyboard, LogOut, Monitor, Moon, Sun, UserCog } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { sair } from '@/app/(auth)/login/acoes'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '@/componentes/ui/dropdown-menu'
import type { ModoTema } from '@/dominio/tema-lateral'
import { iniciais } from './pecas'
import { definirTema, EVENTO_TEMA } from './tema-cliente'

const TEMAS = [{ modo: 'claro', rotulo: 'Claro', Icone: Sun }, { modo: 'escuro', rotulo: 'Escuro', Icone: Moon }, { modo: 'sistema', rotulo: 'Igual ao aparelho', Icone: Monitor }] as const
const CARGO: Record<string, string> = { admin: 'Administrador', gestor: 'Gestor', membro: 'Membro' }

/** Perfil de quem está logado: nome e cargo, tema (claro, escuro ou igual ao aparelho), atalhos e Sair. */
export function MenuPerfil({ nome, papel, tema, aoAbrirAjuda }: { nome: string; papel: string; tema: ModoTema; aoAbrirAjuda: () => void }) {
  const [modo, setModo] = useState(tema)
  useEffect(() => {
    const ouvir = (e: Event) => setModo((e as CustomEvent<ModoTema>).detail)
    window.addEventListener(EVENTO_TEMA, ouvir)
    return () => window.removeEventListener(EVENTO_TEMA, ouvir)
  }, [])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Conta de ${nome}`} className="flex h-8 shrink-0 items-center gap-1 rounded-lg px-1 hover:bg-hover max-md:h-10">
        <span aria-hidden="true" className="relative flex size-[26px] items-center justify-center rounded-full bg-tint text-[10px] font-semibold text-tint-ink">{iniciais(nome)}<span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-surface bg-ok" /></span>
        <ChevronDown size={13} aria-hidden="true" className="text-faint max-md:hidden" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <p className="truncate text-sm font-semibold text-ink">{nome}</p>
          <p className="truncate text-xs text-muted">{CARGO[papel] ?? papel}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Tema</DropdownMenuLabel>
        {TEMAS.map(({ modo: m, rotulo, Icone }) => (
          <DropdownMenuItem key={m} role="menuitemradio" aria-checked={modo === m} onSelect={() => definirTema(m)}><Icone aria-hidden="true" /> {rotulo}{modo === m && <Check aria-hidden="true" className="ml-auto" />}</DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {papel === 'admin' && <DropdownMenuItem asChild><Link href="/config/usuarios"><UserCog aria-hidden="true" /> Gerenciar membros</Link></DropdownMenuItem>}
        <DropdownMenuItem onSelect={aoAbrirAjuda}><Keyboard aria-hidden="true" /> Atalhos de teclado <DropdownMenuShortcut>?</DropdownMenuShortcut></DropdownMenuItem>
        <form action={sair}><button><LogOut aria-hidden="true" /> Sair</button></form>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
