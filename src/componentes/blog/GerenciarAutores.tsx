'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { salvarAutorAcao } from '@/acoes/editor-blog'
import { avisar } from '@/componentes/tarefas/avisar'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/field'
import type { Autor } from '@/servicos/blog'

/** Editar autores (nome, cargo, bio) e cadastrar novos. */
export function GerenciarAutores({ autores }: { autores: Autor[] }) {
  const router = useRouter()
  const [editando, setEditando] = useState<string | 'novo' | null>(null)
  const [form, setForm] = useState({ nome: '', cargo: '', bio: '', links: '' })
  const [pendente, iniciar] = useTransition()
  const abrir = (a: Autor | null) => {
    setEditando(a?.id ?? 'novo')
    setForm({ nome: a?.nome ?? '', cargo: a?.cargo ?? '', bio: a?.bio ?? '', links: (a?.links ?? []).join('\n') })
  }
  const salvar = () => iniciar(async () => { if (avisar(await salvarAutorAcao(editando === 'novo' ? null : editando, { ...form, links: form.links.split(/\s+/).filter(Boolean) }), true)) { setEditando(null); router.refresh() } })
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-line">
        {autores.map((a) => (
          <li key={a.id} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-medium text-texto">{a.nome} {a.cargo && <span className="text-legenda font-normal text-texto-3">· {a.cargo}</span>}</p>
              <p className="line-clamp-2 text-legenda text-texto-3">{a.bio || 'Sem bio'}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => abrir(a)} >Editar</Button>
          </li>
        ))}
      </ul>
      {editando ? (
        <div className="space-y-2 rounded-lg border border-line p-3">
          <Input placeholder="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} maxLength={80} />
          <Input placeholder="Cargo (ex.: Gestor de tráfego, 8 anos de experiência)" value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} maxLength={80} />
          <Textarea rows={3} placeholder="Bio curta: experiência, resultados, especialidades" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} maxLength={800} />
          <Textarea rows={2} placeholder="Perfis oficiais (LinkedIn, Instagram, site), um link https:// por linha" value={form.links} onChange={(e) => setForm({ ...form, links: e.target.value })} />
          <div className="flex gap-2">
            <Button variant="primary" onClick={salvar} disabled={pendente || !form.nome.trim()}>Salvar</Button>
            <Button onClick={() => setEditando(null)}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <Button onClick={() => abrir(null)}>Novo autor</Button>
      )}
    </div>
  )
}
