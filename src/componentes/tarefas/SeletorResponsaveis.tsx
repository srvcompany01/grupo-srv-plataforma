'use client'

import { Check, UserPlus } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Avatar } from '@/componentes/Avatar'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/componentes/ui/command'
import { TituloMenu } from '@/componentes/ui/opcao-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import { opcoesResponsaveis } from '@/dominio/convite'
import type { Pessoa } from '@/dominio/tarefas'
import { definirResponsaveisAcao } from '@/app/(app)/tarefas/acoes'
import { avisar } from './avisar'
import { Pessoas } from './Pessoas'

/** Escolhe responsáveis; salva ao fechar. O banco recusa ficar sem nenhum. */
export function SeletorResponsaveis({ tarefaId, atuais, equipe, emCampo }: { tarefaId: string; atuais: Pessoa[]; equipe: Pessoa[]; /** Caixa com a cara dos outros campos (tela da tarefa). */ emCampo?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const [marcados, setMarcados] = useState(() => new Set(atuais.map((p) => p.id)))
  const [pendente, iniciar] = useTransition()

  function alternar(id: string) {
    const novo = new Set(marcados)
    if (novo.has(id)) novo.delete(id)
    else novo.add(id)
    setMarcados(novo)
  }

  function mudarAberto(v: boolean) {
    setAberto(v)
    if (v) return setMarcados(new Set(atuais.map((p) => p.id)))
    const ids = [...marcados]
    const iguais = ids.length === atuais.length && atuais.every((p) => marcados.has(p.id))
    if (!iguais) iniciar(async () => void avisar(await definirResponsaveisAcao(tarefaId, ids)))
  }

  return (
    <Popover open={aberto} onOpenChange={mudarAberto}>
      <PopoverTrigger disabled={pendente} aria-label="Responsáveis" className={emCampo ? 'campo flex items-center gap-1 px-2 text-left' : 'rounded-lg px-1 py-0.5 hover:bg-hover'}>
        {emCampo ? <>{atuais.slice(0, 5).map((p) => <Avatar key={p.id} nome={p.nome || '?'} tamanho="h-5 w-5 text-legenda" />)}<span className="min-w-0 truncate">{atuais.length === 1 ? atuais[0].nome : atuais.length ? `${atuais.length} pessoas` : 'Sem responsável'}</span></> : atuais.length ? <Pessoas pessoas={atuais} /> : <UserPlus size={16} aria-hidden="true" className="text-faint" />}
      </PopoverTrigger>
      <PopoverContent className="w-64 gap-0 p-0 pt-1" align="start">
        <TituloMenu>Responsáveis</TituloMenu>
        <Command>
          <CommandInput placeholder="Buscar pessoa…" />
          <CommandList>
            <CommandEmpty>Ninguém encontrado.</CommandEmpty>
            {opcoesResponsaveis(equipe, atuais).map((p) => (
              <CommandItem key={p.id} value={p.nome} onSelect={() => alternar(p.id)}>
                <Avatar nome={p.nome || '?'} tamanho="h-5 w-5 text-legenda" />
                <span className="flex-1">
                  {p.nome}
                  {p.inativo && <span className="ml-1 text-legenda text-texto-3">(inativo)</span>}
                </span>
                {marcados.has(p.id) && <Check className="h-4 w-4 text-marca" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
