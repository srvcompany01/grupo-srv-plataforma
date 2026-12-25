'use client'

import { ChevronDown, Columns3, ListFilter, ListTree, Search, X } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/componentes/ui/dropdown-menu'
import { AGRUPAMENTOS_BASICOS, ROTULO_AGRUPAMENTO } from '@/dominio/agrupamento'
import { EVENTO_ABRIR_COLUNAS } from '@/dominio/eventos-lista'
import { type FiltroPrazo, type Filtros } from '@/dominio/filtros'
import { PRIORIDADES, ROTULO_PRIORIDADE } from '@/dominio/tarefas'
import { enderecoDaVisao } from '@/dominio/visao-salva'

type Opcao = { id: string; nome: string }

const ROTULO_PRAZO: Record<FiltroPrazo, string> = {
  atrasadas: 'Atrasadas',
  hoje: 'Hoje',
  semana: 'Próximos 7 dias',
  'sem-prazo': 'Sem vencimento',
}

type ChaveMulti = 'responsaveis' | 'status' | 'tags' | 'clientes' | 'prioridades'

/** Mesma cara da caixa de seleção; por dentro é um menu, porque aqui dá para marcar mais de uma opção. */
const CAIXA = 'campo flex items-center justify-between gap-2 px-2.5 text-left'
const LARGURA = 'w-40 max-sm:w-full'

function Multi({ rotulo, vazio, chave, opcoes, filtros, aplicar, euId, className = LARGURA }: {
  rotulo: string
  /** Texto quando nada está marcado ("Todos os status"). */
  vazio: string
  chave: ChaveMulti
  opcoes: Opcao[]
  filtros: Filtros
  aplicar: (m: Partial<Filtros>) => void
  euId?: string
  className?: string
}) {
  const marcados = filtros[chave] as string[]
  if (!opcoes.length) return null
  const soEu = !!euId && marcados.length === 1 && marcados[0] === euId
  const texto = marcados.length === 0 ? vazio : marcados.length === 1 ? (opcoes.find((o) => o.id === marcados[0])?.nome ?? `${rotulo}: 1`) : `${rotulo}: ${marcados.length}`
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${rotulo}: ${texto}`} className={`${CAIXA} ${className}`}>
        <span className="truncate">{texto}</span><ChevronDown size={14} aria-hidden="true" className="text-faint" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
        <DropdownMenuItem disabled={!marcados.length} onSelect={() => aplicar({ [chave]: [] } as Partial<Filtros>)}>{vazio}</DropdownMenuItem>
        {euId && <DropdownMenuCheckboxItem checked={soEu} onCheckedChange={(v) => aplicar({ [chave]: v ? [euId] : [] } as Partial<Filtros>)}>Modo eu (só as minhas)</DropdownMenuCheckboxItem>}
        <DropdownMenuSeparator />
        {opcoes.map((o) => (
          <DropdownMenuCheckboxItem
            key={o.id}
            checked={marcados.includes(o.id)}
            onSelect={(e) => e.preventDefault()}
            onCheckedChange={(v) => aplicar({ [chave]: v ? [...marcados, o.id] : marcados.filter((x) => x !== o.id) } as Partial<Filtros>)}
          >
            {o.nome}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function BarraFiltros({
  filtros,
  equipe,
  status,
  tags = [],
  clientes,
  comMes = false,
  comAgrupamento = false,
  comColunas = comAgrupamento,
  camposAgrupaveis = [],
  euId,
}: {
  filtros: Filtros
  equipe: Opcao[]
  status: Opcao[]
  tags?: Opcao[]
  clientes?: Opcao[]
  comMes?: boolean
  comAgrupamento?: boolean
  comColunas?: boolean
  /** Campos personalizados da lista que podem virar grupo (id do campo + nome). */
  camposAgrupaveis?: Opcao[]
  /** Com o id da pessoa, a caixa da equipe ganha o atalho "Modo eu". */
  euId?: string
}) {
  const router = useRouter()
  const caminho = usePathname()
  const aplicar = (mudanca: Partial<Filtros>) => {
    router.replace(enderecoDaVisao(caminho, { ...filtros, ...mudanca }), { scroll: false })
  }

  const rotuloAgrupamento = filtros.agrupamento.startsWith('campo:')
    ? (camposAgrupaveis.find((campo) => `campo:${campo.id}` === filtros.agrupamento)?.nome ?? ROTULO_AGRUPAMENTO.status)
    : ROTULO_AGRUPAMENTO[filtros.agrupamento as keyof typeof ROTULO_AGRUPAMENTO]

  const nMais = filtros.tags.length + filtros.clientes.length + (filtros.prazo ? 1 : 0) + (filtros.mes ? 1 : 0)
  const algum = nMais + filtros.responsaveis.length + filtros.status.length + filtros.prioridades.length > 0 || !!filtros.busca

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          aplicar({ busca: String(new FormData(e.currentTarget).get('busca') ?? '').trim() })
        }}
        className="relative min-w-0 max-w-52 flex-[1_1_10rem] max-sm:max-w-none max-sm:basis-full"
      >
        <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
        <input key={filtros.busca} name="busca" defaultValue={filtros.busca} aria-label="Buscar tarefa" placeholder="Buscar tarefa" autoComplete="off" className="campo w-full pl-8 pr-8" />
        {filtros.busca && <button type="button" aria-label="Limpar busca" onClick={() => aplicar({ busca: '' })} className="botao botao-fantasma botao-icone botao-mini absolute right-0.5 top-0.5"><X aria-hidden="true" /></button>}
      </form>
      <Multi filtros={filtros} aplicar={aplicar} rotulo="Status" vazio="Todos os status" chave="status" opcoes={status} />
      <Multi filtros={filtros} aplicar={aplicar} rotulo="Prioridade" vazio="Toda prioridade" chave="prioridades" opcoes={PRIORIDADES.map((p) => ({ id: p, nome: ROTULO_PRIORIDADE[p] }))} />
      <Multi filtros={filtros} aplicar={aplicar} rotulo="Responsável" vazio="Toda a equipe" chave="responsaveis" opcoes={equipe} euId={euId} />
      {comAgrupamento && (
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={`Agrupar por: ${rotuloAgrupamento}`} className={`${CAIXA} ${LARGURA}`}>
            <span className="truncate">{filtros.agrupamento === 'nenhum' ? 'Sem agrupamento' : `Agrupar: ${rotuloAgrupamento.toLocaleLowerCase('pt-BR')}`}</span><ChevronDown size={14} aria-hidden="true" className="text-faint" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
            <DropdownMenuRadioGroup value={filtros.agrupamento} onValueChange={(v) => aplicar({ agrupamento: v })}>
              {AGRUPAMENTOS_BASICOS.map((grupo) => (
                <DropdownMenuRadioItem key={grupo} value={grupo}>{grupo === 'nenhum' ? 'Sem agrupamento' : ROTULO_AGRUPAMENTO[grupo]}</DropdownMenuRadioItem>
              ))}
              {camposAgrupaveis.length > 0 && <DropdownMenuSeparator />}
              {camposAgrupaveis.length > 0 && <DropdownMenuLabel>Campos personalizados</DropdownMenuLabel>}
              {camposAgrupaveis.map((campo) => (
                <DropdownMenuRadioItem key={campo.id} value={`campo:${campo.id}`}>{campo.nome}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {comColunas && <button type="button" onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_COLUNAS))} className="botao"><Columns3 aria-hidden="true" />Colunas</button>}
      <Popover>
        <PopoverTrigger title="Mais filtros" aria-label={nMais ? `Mais filtros: ${nMais} em uso` : 'Mais filtros'} className={`botao ${nMais ? 'ativo' : 'botao-icone'}`}>
          <ListFilter aria-hidden="true" />{nMais > 0 && nMais}
        </PopoverTrigger>
        <PopoverContent align="end" className="flex w-72 flex-col gap-2.5 p-3">
          {tags.length > 0 && <div className="flex flex-col gap-1"><span className="rotulo">Etiqueta</span><Multi filtros={filtros} aplicar={aplicar} rotulo="Etiqueta" vazio="Todas" chave="tags" opcoes={tags} className="w-full" /></div>}
          {clientes && <div className="flex flex-col gap-1"><span className="rotulo">Cliente</span><Multi filtros={filtros} aplicar={aplicar} rotulo="Cliente" vazio="Todos" chave="clientes" opcoes={clientes} className="w-full" /></div>}
          <label className="flex flex-col gap-1">
            <span className="rotulo">Vencimento</span>
            <select value={filtros.prazo ?? ''} onChange={(e) => aplicar({ prazo: (e.target.value || null) as FiltroPrazo | null })} className="campo">
              <option value="">Qualquer</option>
              {(Object.keys(ROTULO_PRAZO) as FiltroPrazo[]).map((p) => <option key={p} value={p}>{ROTULO_PRAZO[p]}</option>)}
            </select>
          </label>
          {comMes && (
            <label className="flex flex-col gap-1">
              <span className="rotulo">Mês de referência</span>
              <input type="month" value={filtros.mes?.slice(0, 7) ?? ''} onChange={(e) => aplicar({ mes: e.target.value ? `${e.target.value}-01` : null })} className="campo" />
            </label>
          )}
        </PopoverContent>
      </Popover>
      {comAgrupamento && (
        <Popover>
          <PopoverTrigger title="Subtarefas" aria-label="Opções de subtarefas" className={`botao botao-icone ${filtros.subtarefas === 'planas' || filtros.expandidas ? 'ativo' : ''}`}><ListTree aria-hidden="true" /></PopoverTrigger>
          <PopoverContent align="end" className="w-80 gap-3 p-3">
            {([
              { chave: 'expandidas', titulo: 'Expandir subtarefas', texto: 'As tarefas já abrem mostrando as subtarefas.', ligado: filtros.expandidas, desabilitado: filtros.subtarefas === 'planas', mudar: () => aplicar({ expandidas: !filtros.expandidas }) },
              { chave: 'planas', titulo: 'Subtarefas como tarefas principais', texto: 'Mostra só as subtarefas, soltas, e esconde as tarefas-mãe. Assim os posts aparecem juntos e dá para agrupar por formato, mês e outros campos.', ligado: filtros.subtarefas === 'planas', desabilitado: false, mudar: () => aplicar({ subtarefas: filtros.subtarefas === 'planas' ? 'normal' : 'planas' }) },
            ] as const).map((o) => (
              <div key={o.chave} className={`flex items-start gap-3 ${o.desabilitado ? 'opacity-50' : ''}`}>
                <span className="min-w-0 flex-1"><span className="block font-medium">{o.titulo}</span><span className="block text-xs text-faint">{o.texto}</span></span>
                <button type="button" role="switch" aria-checked={o.ligado} aria-label={o.titulo} disabled={o.desabilitado} onClick={o.mudar} className="mt-0.5"><span /></button>
              </div>
            ))}
          </PopoverContent>
        </Popover>
      )}
      {algum && (
        <button type="button" onClick={() => aplicar({ responsaveis: [], status: [], prioridades: [], tags: [], clientes: [], prazo: null, mes: null, busca: '' })} className="botao botao-fantasma"><X aria-hidden="true" />Limpar</button>
      )}
    </>
  )
}
