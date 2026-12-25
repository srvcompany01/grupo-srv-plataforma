'use client'

import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { useState, useTransition } from 'react'
import { apagarComentarioAcao, editarComentarioAcao } from '@/app/(app)/tarefas/acoes'
import { Avatar } from '@/componentes/Avatar'
import { Etiqueta } from '@/componentes/ui/blocos'
import { formatarDataAtividade } from '@/dominio/formatar'
import { mencoesDaEdicao, mencoesParaEdicao, segmentarTexto } from '@/dominio/mencoes'
import type { Comentario } from '@/servicos/comentarios'
import { avisar } from '../avisar'
import { ListaAnexos } from './ListaAnexos'

export function ItemComentario({ c, meu }: { c: Comentario; meu: boolean }) {
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(() => mencoesParaEdicao(c.texto))
  const [pendente, iniciar] = useTransition()
  const confirmar = useConfirmar()
  return (
    <div className="flex gap-2">
      <Avatar nome={c.autorNome || '?'} tamanho="h-6 w-6 text-legenda" />
      <div className="min-w-0 flex-1">
        <div className={`rounded-lg bg-subtle px-2.5 py-1.5 ${editando ? '' : 'w-fit max-w-full'}`}>
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-faint">
            <strong className="text-ink">{c.autorNome}</strong> {formatarDataAtividade(new Date(c.criadoEm))}{c.editadoEm && ' (editado)'}
            {!c.interno && <Etiqueta tom="info">Visível ao cliente</Etiqueta>}
          </p>
          {editando ? (
            <div className="mt-1 flex flex-col gap-1.5">
              <textarea aria-label="Editar comentário" value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} className="w-full" />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="botao botao-primario botao-mini"
                  disabled={pendente}
                  onClick={() =>
                    iniciar(async () => {
                      const mencoes = segmentarTexto(c.texto).flatMap((x) => (x.tipo === 'mencao' ? [{ id: x.id, nome: x.nome }] : []))
                      if (avisar(await editarComentarioAcao(c.id, mencoesDaEdicao(texto, mencoes)))) setEditando(false)
                    })
                  }
                >
                  Salvar
                </button>
                <button type="button" className="botao botao-mini" onClick={() => { setTexto(mencoesParaEdicao(c.texto)); setEditando(false) }}>Cancelar</button>
              </div>
            </div>
          ) : (
            c.texto && (
              <p className="whitespace-pre-wrap wrap-anywhere">
                {segmentarTexto(c.texto).map((s, i) => (s.tipo === 'mencao' ? <span key={i} className="font-semibold text-link">@{s.nome}</span> : <span key={i}>{s.valor}</span>))}
              </p>
            )
          )}
          <ListaAnexos anexos={c.anexos} />
        </div>
        {meu && !editando && (
          <div className="flex gap-3 px-2.5 pt-0.5 text-xs text-muted">
            <button type="button" className="hover:text-ink hover:underline" onClick={() => setEditando(true)}>Editar</button>
            <button
              type="button"
              className="hover:text-bad hover:underline"
              disabled={pendente}
              onClick={async () => (await confirmar({ titulo: 'Apagar este comentário?', confirmar: 'Apagar', perigo: true })) && iniciar(async () => void avisar(await apagarComentarioAcao(c.id)))}
            >
              Apagar
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
