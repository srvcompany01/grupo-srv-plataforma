'use client'

import { History, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BotaoIcone } from '@/componentes/app/pecas'
import { Abas } from '@/componentes/ui/abas'
import { Vazio } from '@/componentes/ui/blocos'
import { descreverAtividade, type NomesAtividade } from '@/dominio/atividade'
import { formatarDataAtividade } from '@/dominio/formatar'
import { filtrarLinhaDoTempo, montarLinhaDoTempo, recortarLinhaDoTempo, type FiltroLinha } from '@/dominio/linha-do-tempo'
import { segmentarTexto } from '@/dominio/mencoes'
import type { Comentario } from '@/servicos/comentarios'
import type { ItemAtividade } from '@/servicos/tarefas'
import { ItemComentario } from './ItemComentario'

/** Texto puro de um comentário (menções viram "@Nome") para a busca. */
function textoComentario(c: Comentario): string {
  const corpo = segmentarTexto(c.texto)
    .map((s) => (s.tipo === 'mencao' ? `@${s.nome}` : s.valor))
    .join('')
  return `${c.autorNome} ${corpo} ${c.anexos.map((a) => a.nome).join(' ')}`
}

export function PainelAtividade({
  atividade,
  comentarios,
  nomes,
  euId,
  rodape,
}: {
  atividade: ItemAtividade[]
  comentarios: Comentario[]
  nomes: NomesAtividade
  euId: string
  /** Caixa de comentário, embaixo da conversa. */
  rodape: React.ReactNode
}) {
  const [filtro, setFiltro] = useState<FiltroLinha>('comentarios')
  const [busca, setBusca] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [expandido, setExpandido] = useState(false)

  const itens = useMemo(() => {
    const todos = montarLinhaDoTempo(atividade, comentarios)
    return filtrarLinhaDoTempo(todos, filtro, busca, (i) => (i.tipo === 'comentario' ? textoComentario(i.item) : descreverAtividade(i.item, nomes)))
  }, [atividade, comentarios, filtro, busca, nomes])
  // O histórico vem do mais novo para o mais antigo; a conversa segue a ordem em que foi escrita.
  const ordenados = filtro === 'historico' ? [...itens].reverse() : itens
  const { visiveis, ocultos } = recortarLinhaDoTempo(ordenados, expandido)

  return (
    <div className="flex min-w-0 flex-col">
      <div className="relative">
        <Abas
          rotulo="Comentários e histórico"
          valor={filtro}
          aoMudar={(v) => { setFiltro(v as FiltroLinha); setExpandido(false) }}
          itens={[{ id: 'comentarios', nome: 'Comentários', contagem: comentarios.length }, { id: 'historico', nome: 'Histórico' }, { id: 'tudo', nome: 'Tudo' }]}
        />
        <BotaoIcone
          rotulo={buscando ? 'Fechar busca' : 'Buscar em comentários e histórico'}
          icone={buscando ? X : Search}
          tamanho={15}
          aria-expanded={buscando}
          className="!absolute right-0 top-0.5"
          onClick={() => {
            if (buscando) setBusca('')
            setBuscando(!buscando)
          }}
        />
      </div>
      {buscando && <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar…" aria-label="Buscar em comentários e histórico" className="mt-2 w-full" />}

      <div className="flex flex-col gap-2 pt-2">
        {itens.length === 0 && (busca ? <Vazio icone={Search} titulo="Nada encontrado" texto="Tente outra palavra." />
          : filtro === 'historico' ? <Vazio icone={History} titulo="Sem histórico" texto="As mudanças da tarefa aparecem aqui." />
          : <Vazio titulo="Sem comentários" texto="Escreva o primeiro. Use @ para mencionar alguém." />)}
        <ol className={`flex flex-col gap-2 empty:hidden ${filtro === 'historico' ? 'ml-px border-l border-line pl-3 pt-1' : ''}`}>
          {visiveis.map((i, n) => (
            <li key={i.chave}>
              {ocultos > 0 && n === 1 && <button type="button" className="botao botao-mini mb-2" onClick={() => setExpandido(true)}>Mostrar mais ({ocultos})</button>}
              {i.tipo === 'comentario' ? (
                <ItemComentario c={i.item} meu={i.item.autorId === euId} />
              ) : (
                <>
                  <p className="wrap-anywhere">{descreverAtividade(i.item, nomes)}</p>
                  <p className="text-xs text-faint">{formatarDataAtividade(new Date(i.em))}</p>
                </>
              )}
            </li>
          ))}
        </ol>
        {filtro !== 'historico' && rodape}
      </div>
    </div>
  )
}
