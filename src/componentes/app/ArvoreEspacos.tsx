'use client'

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { ChevronRight, Folder, List, Plus } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useMemo, useState, useTransition, type CSSProperties, type ReactNode } from 'react'
import { moverItemNavegacao } from '@/app/(app)/acoes-navegacao'
import { IconeVisual } from '@/componentes/IconeVisual'
import { avisar } from '@/componentes/tarefas/avisar'
import type { ItemLista, Navegacao, NoEspaco, NoPasta } from '@/dominio/arvore-espacos'
import { rotuloMes } from '@/dominio/formatar'
import { COOKIE_NAV_FECHADOS, escreverFechados } from '@/dominio/tema-lateral'
import { CriarEspacoDialog, CriarEstruturaDialog } from './CriadoresNavegacao'
import { DestinosMover, LinhaNavegacao, type DestinoMover, type TipoArrastavel } from './LinhaNavegacao'
import { gravarPreferencia } from './pecas'

type Opcao = { id: string; nome: string }
/** Quais espaços e pastas estão recolhidos. A escolha fica gravada no navegador e vale na próxima visita. */
const Recolhidos = createContext<{ fechado: (id: string) => boolean; alternar: (id: string) => void; admin: boolean }>({ fechado: () => false, alternar: () => {}, admin: false })

function idArrastavel(tipo: TipoArrastavel, id: string) {
  return `${tipo}:${id}`
}

function ZonaRaiz({ visivel }: { visivel: boolean }) {
  const { isOver, setNodeRef } = useDroppable({ id: 'root', data: { tipo: 'root' } })
  if (!visivel) return null
  return <div ref={setNodeRef} className="mt-1 rounded-lg border border-dashed border-line-strong px-2 py-2 text-xs text-faint">Solte aqui para deixar sem espaço</div>
}

function idsDaNavegacao(navegacao: Navegacao): string[] {
  const ids: string[] = []
  const adicionarEspaco = (espaco: NoEspaco) => {
    ids.push(idArrastavel('space', espaco.id))
    espaco.filhos.forEach(adicionarEspaco)
    for (const pasta of espaco.pastas) {
      ids.push(idArrastavel('folder', pasta.id))
      pasta.listas.forEach((lista) => ids.push(idArrastavel('list', lista.id)))
    }
    espaco.listas.forEach((lista) => ids.push(idArrastavel('list', lista.id)))
  }
  navegacao.espacos.forEach(adicionarEspaco)
  for (const pasta of navegacao.pastasRaiz) {
    ids.push(idArrastavel('folder', pasta.id))
    pasta.listas.forEach((lista) => ids.push(idArrastavel('list', lista.id)))
  }
  navegacao.listasRaiz.forEach((lista) => ids.push(idArrastavel('list', lista.id)))
  return ids
}

/** Ícone que a pessoa escolheu para o item ou, sem escolha, o ícone padrão. A cor é a do item. */
const Marca = ({ item, padrao: Padrao }: { item: { cor: string; icone: string; emoji: string | null }; padrao: typeof List }) => (
  <span aria-hidden="true" className="cs-marca" style={{ '--marca': item.cor } as CSSProperties}>{item.emoji || item.icone ? <IconeVisual icone={item.icone} emoji={item.emoji} /> : <Padrao />}</span>
)

const Seta = ({ aberta, nome, aoClicar }: { aberta: boolean; nome: string; aoClicar: () => void }) => (
  <button type="button" aria-expanded={aberta} aria-label={`${aberta ? 'Recolher' : 'Expandir'} ${nome}`} onClick={aoClicar}><ChevronRight aria-hidden="true" className={aberta ? 'rotate-90' : undefined} /></button>
)

function LinkLista({ lista, podeGerir, podeArrastar }: { lista: ItemLista; podeGerir: boolean; podeArrastar: boolean }) {
  const caminho = usePathname()
  const { admin } = useContext(Recolhidos)
  const href = `/listas/${lista.id}`
  const detalhe = lista.mes ? rotuloMes(lista.mes) : ''
  return (
    <LinhaNavegacao
      tipo="list"
      id={lista.id}
      nome={lista.nome}
      habilitado={podeArrastar}
      podeEditar={podeGerir}
      visual={{ cor: lista.cor, icone: lista.icone, emoji: lista.emoji }}
      podeExcluir={podeGerir && (!lista.slug || admin)}
      fixa={!!lista.slug}
    >
      <Link href={href} draggable={false} title={[lista.nome, detalhe].filter(Boolean).join(' · ')} aria-current={caminho === href ? 'page' : undefined}>
        <Marca item={lista} padrao={List} />
        <span>{lista.nome}</span>
        {detalhe && <small>{detalhe}</small>}
      </Link>
    </LinhaNavegacao>
  )
}

function Pasta({ pasta, contexto, pastas, podeGerir, podeArrastar }: { pasta: NoPasta; contexto: Opcao | null; pastas: NoPasta[]; podeGerir: boolean; podeArrastar: boolean }) {
  const { fechado, alternar } = useContext(Recolhidos)
  const aberta = !fechado(pasta.id)
  return (
    <div>
      <LinhaNavegacao tipo="folder" id={pasta.id} nome={pasta.nome} visual={{ cor: pasta.cor, icone: pasta.icone, emoji: pasta.emoji }} habilitado={podeArrastar} podeEditar={podeGerir} podeExcluir={podeGerir}>
        <button type="button" aria-expanded={aberta} title={aberta ? 'Recolher pasta' : 'Expandir pasta'} onClick={() => alternar(pasta.id)}>
          <Marca item={pasta} padrao={Folder} />
          <span>{pasta.nome}</span>
          {!aberta && pasta.listas.length > 0 && <small>{pasta.listas.length}</small>}
        </button>
        {podeGerir && <CriarEstruturaDialog espaco={contexto} pastas={pastas} pastaInicial={pasta.id} modoInicial="lista" />}
      </LinhaNavegacao>
      {aberta && pasta.listas.length > 0 && <div className="ml-4">{pasta.listas.map((lista) => <LinkLista key={lista.id} lista={lista} podeGerir={podeGerir} podeArrastar={podeArrastar} />)}</div>}
    </div>
  )
}

function Espaco({ espaco, podeGerir, podeEditarEspaco, podeArrastar }: { espaco: NoEspaco; podeGerir: boolean; podeEditarEspaco: boolean; podeArrastar: boolean }) {
  const caminho = usePathname()
  const { fechado, alternar } = useContext(Recolhidos)
  const href = `/espacos/${espaco.id}`
  const aberto = !fechado(espaco.id)
  return (
    <div>
      <LinhaNavegacao
        tipo="space"
        id={espaco.id}
        nome={espaco.nome}
        habilitado={podeArrastar}
        podeEditar={podeEditarEspaco}
        visual={{ cor: espaco.cor, icone: espaco.icone, emoji: espaco.emoji }}
        podeExcluir={podeEditarEspaco}
        fixa={!!espaco.slug}
      >
        <Seta aberta={aberto} nome={espaco.nome} aoClicar={() => alternar(espaco.id)} />
        <Link href={href} draggable={false} aria-current={caminho === href ? 'page' : undefined}>
          {(espaco.emoji || (espaco.icone && espaco.icone !== 'layers-3')) && <span aria-hidden="true" className="cs-marca" style={{ '--marca': espaco.cor } as CSSProperties}><IconeVisual icone={espaco.icone} emoji={espaco.emoji} /></span>}
          <span>{espaco.nome}</span>
        </Link>
        {podeGerir && <CriarEstruturaDialog espaco={{ id: espaco.id, nome: espaco.nome }} pastas={espaco.pastas} />}
      </LinhaNavegacao>
      {aberto && (espaco.listas.length > 0 || espaco.pastas.length > 0 || espaco.filhos.length > 0) && (
        <div className="ml-3.5 border-l border-line pl-2">
          {espaco.listas.map((lista) => <LinkLista key={lista.id} lista={lista} podeGerir={podeGerir} podeArrastar={podeArrastar} />)}
          {espaco.pastas.map((pasta) => <Pasta key={pasta.id} pasta={pasta} contexto={{ id: espaco.id, nome: espaco.nome }} pastas={espaco.pastas} podeGerir={podeGerir} podeArrastar={podeArrastar} />)}
          {espaco.filhos.map((filho) => <Espaco key={filho.id} espaco={filho} podeGerir={podeGerir} podeEditarEspaco={podeEditarEspaco} podeArrastar={podeArrastar} />)}
        </div>
      )}
    </div>
  )
}

/** Espaços, pastas e listas do painel: abrir e recolher, arrastar para mover (admin) e criar, renomear, personalizar e excluir pelo menu da linha. */
export function ArvoreEspacos({ navegacao, papel, fechados: fechadosIniciais, acaoBusca }: { navegacao: Navegacao; papel: string; fechados: string[]; acaoBusca?: ReactNode }) {
  const [fechados, setFechados] = useState(() => new Set(fechadosIniciais))
  const recolhimento = useMemo(
    () => ({
      admin: papel === 'admin',
      fechado: (id: string) => fechados.has(id),
      alternar: (id: string) =>
        setFechados((atual) => {
          const proximo = new Set(atual)
          if (!proximo.delete(id)) proximo.add(id)
          gravarPreferencia(COOKIE_NAV_FECHADOS, escreverFechados(proximo))
          return proximo
        }),
    }),
    [fechados, papel],
  )
  const router = useRouter()
  const [arrastando, setArrastando] = useState(false)
  const [movendo, iniciarMovimento] = useTransition()
  const podeArrastar = papel === 'admin'
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const arvore = navegacao.espacos
  const destinos = useMemo(() => {
    const lista: DestinoMover[] = []
    const visitar = (e: Navegacao['espacos'][number]) => {
      lista.push({ id: e.id, nome: e.nome, tipo: 'space' })
      for (const pa of e.pastas) lista.push({ id: pa.id, nome: `${e.nome} › ${pa.nome}`, tipo: 'folder' })
      e.filhos.forEach(visitar)
    }
    navegacao.espacos.forEach(visitar)
    return lista
  }, [navegacao])
  const itensOrdenaveis = useMemo(() => idsDaNavegacao(navegacao), [navegacao])

  const concluirMovimento = (evento: DragEndEvent) => {
    setArrastando(false)
    if (!evento.over) return
    const origem = evento.active.data.current as { tipo?: TipoArrastavel; id?: string } | undefined
    const destino = evento.over.data.current as { tipo?: TipoArrastavel | 'root'; id?: string } | undefined
    if (!origem?.tipo || !origem.id || !destino?.tipo) return
    if (destino.tipo !== 'root' && !destino.id) return
    const tipoOrigem = origem.tipo
    const idOrigem = origem.id
    const tipoDestino = destino.tipo
    const idDestino = destino.id
    iniciarMovimento(async () => {
      const alvo = tipoDestino === 'root' ? { tipo: 'root' as const } : { tipo: tipoDestino, id: idDestino as string }
      if (!avisar(await moverItemNavegacao({ tipo: tipoOrigem, id: idOrigem, alvo }), true)) return
      router.refresh()
    })
  }

  const admin = papel === 'admin'
  const podeGerir = admin || papel === 'gestor'

  return (
    <Recolhidos.Provider value={recolhimento}>
      <DestinosMover.Provider value={destinos}>
        <DndContext id="navegacao-lateral" sensors={sensores} collisionDetection={closestCenter} onDragStart={() => setArrastando(true)} onDragCancel={() => setArrastando(false)} onDragEnd={concluirMovimento}>
          <SortableContext items={itensOrdenaveis} strategy={verticalListSortingStrategy}>
            <section className="mt-3" aria-busy={movendo}>
              <div className="group flex items-center">
                <h3 className="min-w-0 flex-1 px-2 pb-1 text-xs font-medium text-faint">Espaços</h3>
                {acaoBusca}
                {admin && <CriarEspacoDialog pais={arvore.map((e) => ({ id: e.id, nome: e.nome }))} trigger={<button type="button" aria-label="Novo espaço" title="Novo espaço" className="flex size-7 shrink-0 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink max-md:size-10"><Plus size={13} aria-hidden="true" /></button>} />}
              </div>
              {arvore.length === 0 && <p className="px-2 py-1 text-xs text-faint">Nenhum espaço disponível.</p>}
              {arvore.map((espaco) => <Espaco key={espaco.id} espaco={espaco} podeGerir={podeGerir} podeEditarEspaco={admin} podeArrastar={podeArrastar} />)}
              {navegacao.pastasRaiz.map((pasta) => <Pasta key={pasta.id} pasta={pasta} contexto={null} pastas={navegacao.pastasRaiz} podeGerir={admin} podeArrastar={podeArrastar} />)}
              {navegacao.listasRaiz.map((lista) => <LinkLista key={lista.id} lista={lista} podeGerir={admin} podeArrastar={podeArrastar} />)}
              <ZonaRaiz visivel={arrastando} />
            </section>
          </SortableContext>
        </DndContext>
      </DestinosMover.Provider>
    </Recolhidos.Provider>
  )
}
