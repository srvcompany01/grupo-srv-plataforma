'use client'

import { Hash, Lock, Pin, PinOff, Plus, Search, Star } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { rotuloContagem } from '@/dominio/formatar'
import type { Navegacao } from '@/dominio/arvore-espacos'
import { linkComCliente, telaDoCaminho, type Modulo, type Tela } from '@/dominio/modulos'
import { REDES } from '@/dominio/redes-sociais'
import { COOKIE_ORDEM_MODULOS } from '@/dominio/tema-lateral'
import { ArvoreEspacos } from './ArvoreEspacos'
import { ICONE_TELA } from './icones-modulos'
import { ListaOrdenavel } from './ListaOrdenavel'
import { juntar } from './pecas'

export type CanalPainel = { id: string; nome: string; naoLidas: number; privado: boolean }
export type PropsPainel = {
  modulo: Modulo
  modulos: Modulo[]
  navegacao: Navegacao
  canais: CanalPainel[]
  /** Listas com a estrela da pessoa: aparecem em Fixados. */
  favoritas: { id: string; nome: string }[]
  papel: string
  /** Espaços e pastas recolhidos (vem do cookie, para não piscar). */
  fechados: string[]
  /** Ordem dos itens escolhida pela pessoa (vem do cookie). */
  ordem: string[]
  chatNaoLidas: number
  fixados: string[]
  aoFixar: (id: string) => void
  /** Cliente escolhido no topo: vai junto para as telas que filtram por ele. */
  cliente: string | null
}

const LINK = 'flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left focus-visible:-outline-offset-2 max-md:min-h-11'
const ACAO = 'flex size-7 shrink-0 items-center justify-center rounded-md text-faint opacity-0 hover:bg-hover hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 max-md:size-10 max-md:opacity-100'
const TITULO = 'px-2 pb-1 text-xs font-medium text-faint'
const LINHA = 'flex min-h-7 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover max-md:min-h-10'

const NaoLidas = ({ n }: { n: number }) => {
  const selo = rotuloContagem(n)
  return selo ? <span aria-label={`${n} não lidas`} className="ml-auto flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-action px-1 text-[10px] font-semibold text-white">{selo}</span> : null
}

function LinhaTela({ tela, ativa, fixada, aoFixar, cliente, naoLidas = 0 }: { tela: Tela; ativa: boolean; fixada: boolean; aoFixar: (id: string) => void; cliente: string | null; naoLidas?: number }) {
  const Icone = ICONE_TELA[tela.id]
  return (
    <div className="group flex items-center gap-0.5">
      <Link href={linkComCliente(tela.href, cliente)} draggable={false} aria-current={ativa ? 'page' : undefined} className={juntar(LINK, ativa ? 'bg-tint font-semibold text-tint-ink' : 'text-ink hover:bg-hover')}>
        <Icone size={15} aria-hidden="true" className={juntar('shrink-0', !ativa && 'text-muted')} />
        <span className="truncate" title={tela.rotulo}>{tela.rotulo}</span>
        <NaoLidas n={naoLidas} />
      </Link>
      <button type="button" aria-pressed={fixada} aria-label={`${fixada ? 'Desafixar' : 'Fixar'} ${tela.rotulo}`} title={fixada ? 'Desafixar' : 'Fixar'} onClick={() => aoFixar(tela.id)} className={ACAO}>
        {fixada ? <PinOff size={13} aria-hidden="true" /> : <Pin size={13} aria-hidden="true" />}
      </button>
    </div>
  )
}

const Secao = ({ titulo, acoes, children }: { titulo: string; acoes?: ReactNode; children: ReactNode }) => (
  <section className="mt-3">
    <div className="group flex items-center"><h3 className={juntar(TITULO, 'min-w-0 flex-1')}>{titulo}</h3>{acoes}</div>
    {children}
  </section>
)

/** Painel lateral do módulo aberto: fixados, telas do módulo e, conforme o módulo, espaços, canais e redes. */
export function PainelModulo({ modulo, modulos, navegacao, canais, favoritas, papel, fechados, ordem, chatNaoLidas, fixados, aoFixar, cliente, aoBuscar }: PropsPainel & { aoBuscar: () => void }) {
  const caminho = usePathname()
  const atual = telaDoCaminho(caminho)?.id
  const todas = modulos.flatMap((m) => m.telas)
  const telasFixadas = fixados.map((id) => todas.find((t) => t.id === id)).filter((t): t is Tela => !!t)
  const linha = (t: Tela) => <LinhaTela tela={t} ativa={t.id === atual} fixada={fixados.includes(t.id)} aoFixar={aoFixar} cliente={cliente} naoLidas={t.id === 'chat' ? chatNaoLidas : 0} />

  return (
    <div className="flex h-full flex-col overflow-y-auto p-2">
      {(telasFixadas.length > 0 || favoritas.length > 0) && (
        <div className="mb-2 border-b border-line pb-2">
          <h3 className={TITULO}>Fixados</h3>
          {telasFixadas.map((t) => <div key={t.id}>{linha(t)}</div>)}
          {favoritas.map((f) => {
            const ativa = caminho === `/listas/${f.id}`
            return (
              <Link key={f.id} href={`/listas/${f.id}`} aria-current={ativa ? 'page' : undefined} title={`${f.nome} (lista com estrela)`} className={juntar(LINK, ativa ? 'bg-tint font-semibold text-tint-ink' : 'text-ink hover:bg-hover')}>
                <Star size={15} aria-hidden="true" className={juntar('shrink-0', !ativa && 'text-muted')} /><span className="truncate">{f.nome}</span>
              </Link>
            )
          })}
        </div>
      )}
      <h2 className="px-2 py-1 text-base font-semibold">{modulo.nome}</h2>
      <ListaOrdenavel key={modulo.id} cookie={COOKIE_ORDEM_MODULOS} ordemInicial={ordem} itens={modulo.telas.map((t) => ({ id: t.id, no: linha(t) }))} />

      {modulo.id === 'dia' && (
        <>
          <ArvoreEspacos navegacao={navegacao} papel={papel} fechados={fechados} acaoBusca={<button type="button" aria-label="Buscar espaços" title="Buscar espaços e listas (Ctrl K)" onClick={aoBuscar} className={ACAO}><Search size={13} aria-hidden="true" /></button>} />
          <Secao titulo="Canais" acoes={<Link href="/chat" aria-label="Adicionar canal" title="Adicionar canal" className={ACAO}><Plus size={13} aria-hidden="true" /></Link>}>
            {canais.length === 0 && <p className="px-2 py-1 text-xs text-faint">Nenhum canal ainda.</p>}
            {canais.map((c) => {
              const ativo = caminho === `/chat/${c.nome}` || caminho === `/chat/${encodeURIComponent(c.nome)}`
              const Icone = c.privado ? Lock : Hash
              return (
                <Link key={c.id} href={`/chat/${c.nome}`} aria-current={ativo ? 'page' : undefined} className={juntar(LINHA, ativo && 'bg-tint font-semibold text-tint-ink')}>
                  <Icone size={13} aria-hidden="true" className="shrink-0 text-faint" /><span className="min-w-0 flex-1 truncate">{c.nome}</span><NaoLidas n={c.naoLidas} />
                </Link>
              )
            })}
          </Secao>
        </>
      )}

      {modulo.id === 'clientes' && (
        <Secao titulo="Redes">
          {REDES.map((r) => {
            const ativa = caminho === `/redes/${r.slug}`
            return (
              <Link key={r.slug} href={`/redes/${r.slug}`} aria-current={ativa ? 'page' : undefined} className={juntar(LINHA, ativa ? 'bg-tint font-semibold text-tint-ink' : !r.conectada && 'text-faint')}>
                <span className="min-w-0 flex-1 truncate">{r.nome}</span>
                {!r.conectada && <span className="inline-flex h-5 items-center whitespace-nowrap rounded-md bg-subtle px-1.5 text-xs font-medium text-muted">em breve</span>}
              </Link>
            )
          })}
        </Secao>
      )}
    </div>
  )
}

