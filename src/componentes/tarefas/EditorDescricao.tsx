'use client'

import { EditorContent, useEditor, useEditorState, type JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Italic, List, ListOrdered } from 'lucide-react'
import { useTransition } from 'react'
import { atualizarTarefaAcao } from '@/app/(app)/tarefas/acoes'
import { avisar } from './avisar'

/** Texto formatado salvo como JSON do Tiptap ao sair do campo. */
export function EditorDescricao({ tarefaId, inicial }: { tarefaId: string; inicial: unknown }) {
  const [, iniciar] = useTransition()
  const editor = useEditor({
    extensions: [StarterKit],
    content: (inicial as JSONContent) ?? '',
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'min-h-20 px-2.5 py-2 leading-normal outline-none [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5',
        'aria-label': 'Descrição',
      },
    },
    onBlur: ({ editor: e }) => {
      const json = e.isEmpty ? null : e.getJSON()
      if (JSON.stringify(json) === JSON.stringify(inicial ?? null)) return
      iniciar(async () => void avisar(await atualizarTarefaAcao(tarefaId, { descricao: json })))
    },
  })
  const vazio = useEditorState({ editor, selector: ({ editor: e }) => e?.isEmpty ?? false })
  const botao = (ativo: boolean) => `botao botao-fantasma botao-icone botao-mini ${ativo ? 'ativo' : ''}`
  return (
    <div className="ta-editor">
      {editor && (
        <div className="flex gap-0.5 border-b border-line p-1">
          <button type="button" aria-label="Negrito" onClick={() => editor.chain().focus().toggleBold().run()} className={botao(editor.isActive('bold'))}>
            <Bold size={14} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Itálico" onClick={() => editor.chain().focus().toggleItalic().run()} className={botao(editor.isActive('italic'))}>
            <Italic size={14} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Lista" onClick={() => editor.chain().focus().toggleBulletList().run()} className={botao(editor.isActive('bulletList'))}>
            <List size={14} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Lista numerada" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={botao(editor.isActive('orderedList'))}>
            <ListOrdered size={14} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="relative">
        {vazio && <span aria-hidden="true" className="pointer-events-none absolute left-2.5 top-2 text-faint">Adicione uma descrição…</span>}
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
