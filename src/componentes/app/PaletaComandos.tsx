'use client'

import { Keyboard, Layers, List, Moon, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from '@/componentes/ui/command'
import type { Navegacao } from '@/dominio/arvore-espacos'
import type { Modulo } from '@/dominio/modulos'
import { itensDaNavegacao } from '@/dominio/paleta'
import { ICONE_TELA } from './icones-modulos'
import { PontoCliente, Tecla } from './pecas'
import type { ClienteTopo } from './SeletorClienteTopo'
import { alternarTemaGlobal } from './tema-cliente'

/** Busca rápida (Ctrl/⌘ K): telas, clientes, espaços e listas; com texto digitado, também procura tarefas (busca do Painel de Gestão). */
export function PaletaComandos({ aberta, aoMudar, modulos, navegacao, clientes, aoAbrirAjuda }: { aberta: boolean; aoMudar: (aberta: boolean) => void; modulos: Modulo[]; navegacao: Navegacao; clientes: ClienteTopo[]; aoAbrirAjuda: () => void }) {
  const router = useRouter()
  const [texto, setTexto] = useState('')
  const destinos = useMemo(() => itensDaNavegacao(navegacao), [navegacao])
  const mudar = (valor: boolean) => {
    if (!valor) setTexto('')
    aoMudar(valor)
  }
  const ir = (href: string) => { mudar(false); router.push(href) }
  return (
    <CommandDialog open={aberta} onOpenChange={mudar} title="Busca rápida" description="Abra uma tela, cliente, espaço ou lista, ou procure tarefas." className="paleta">
      <Command>
        <CommandInput value={texto} onValueChange={setTexto} placeholder="Buscar telas, tarefas e clientes" />
        <CommandList>
          <CommandEmpty>Nada encontrado. Pressione Enter para procurar nas tarefas.</CommandEmpty>
          {texto.trim() && (
            <CommandGroup heading="Tarefas" forceMount>
              <CommandItem forceMount value={`procurar tarefas ${texto}`} onSelect={() => ir(`/painel-de-gestao?busca=${encodeURIComponent(texto.trim())}`)}><Search /> Procurar tarefas com “{texto.trim()}”</CommandItem>
            </CommandGroup>
          )}
          <CommandGroup heading="Telas">
            {modulos.flatMap((m) => m.telas.map((t) => {
              const Icone = ICONE_TELA[t.id]
              return <CommandItem key={t.id} value={`${t.rotulo} ${m.nome}`} onSelect={() => ir(t.href)}><Icone /> <span className="min-w-0 flex-1 truncate">{t.rotulo}</span><span className="truncate text-xs text-faint">{m.nome}</span></CommandItem>
            }))}
          </CommandGroup>
          {clientes.length > 0 && (
            <CommandGroup heading="Clientes">
              {clientes.map((c) => <CommandItem key={c.id} value={`${c.nome} cliente ${c.id}`} onSelect={() => ir(`/clientes/${c.id}`)}><PontoCliente cor={c.cor} /> <span className="truncate">{c.nome}</span></CommandItem>)}
            </CommandGroup>
          )}
          {destinos.length > 0 && (
            <CommandGroup heading="Espaços e listas">
              {destinos.map((d) => (
                <CommandItem key={`${d.tipo}:${d.id}`} value={`${d.rotulo} ${d.contexto} ${d.id}`} onSelect={() => ir(d.href)}>
                  {d.tipo === 'espaco' ? <Layers /> : <List />}
                  <span className="min-w-0 flex-1 truncate">{d.rotulo}</span>
                  {d.contexto && <span className="truncate text-xs text-faint">{d.contexto}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading="Ações">
            <CommandItem value="alternar tema claro escuro noturno" onSelect={() => { alternarTemaGlobal(); mudar(false) }}><Moon /> Alternar tema claro e escuro</CommandItem>
            <CommandItem value="atalhos de teclado ajuda" onSelect={() => { mudar(false); aoAbrirAjuda() }}><Keyboard /> Atalhos de teclado <CommandShortcut>?</CommandShortcut></CommandItem>
          </CommandGroup>
        </CommandList>
        <div className="flex gap-3 border-t border-line px-4 py-2 text-xs text-faint max-md:hidden">
          <span className="flex items-center gap-1"><Tecla>↑</Tecla><Tecla>↓</Tecla> navegar</span>
          <span className="flex items-center gap-1"><Tecla>Enter</Tecla> abrir</span>
          <span className="flex items-center gap-1"><Tecla>Esc</Tecla> fechar</span>
        </div>
      </Command>
    </CommandDialog>
  )
}
