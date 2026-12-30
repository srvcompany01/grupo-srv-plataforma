'use client'

import { Button, IconButton } from '@/components/ui/button'
import { Input, Select, Textarea } from '@/components/ui/field'
import { Recolhivel, Rotulo } from './pecas'
import { Plus, Trash2 } from 'lucide-react'
import type { MidiaFormulario } from '@/dominio/formularios'

const NOVOS: Record<MidiaFormulario['tipo'], { nome: string; vazio: MidiaFormulario }> = {
  depoimento: { nome: 'Depoimento', vazio: { tipo: 'depoimento', posicao: 'abaixo', texto: '', autor: '', foto: '' } },
  imagem: { nome: 'Imagem', vazio: { tipo: 'imagem', posicao: 'abaixo', url: '', legenda: '' } },
  carrossel: { nome: 'Carrossel', vazio: { tipo: 'carrossel', posicao: 'abaixo', urls: [] } },
  video: { nome: 'Vídeo / VSL', vazio: { tipo: 'video', posicao: 'abaixo', url: '', legenda: '' } },
}

/** Blocos de mídia de uma pergunta: depoimento, imagem, carrossel e vídeo. */
export function EditorMidias({ midias = [], mudar }: { midias?: MidiaFormulario[]; mudar: (m: MidiaFormulario[]) => void }) {
  const trocar = (i: number, v: Partial<MidiaFormulario>) => mudar(midias.map((m, j) => j === i ? { ...m, ...v } as MidiaFormulario : m))
  return <Recolhivel titulo={`Mídias e depoimentos (${midias.length}/6)`} aberto={!!midias.length}>
    {midias.map((m, i) => <div key={i} className="flex flex-col gap-3 rounded-lg border border-line p-2">
      <div className="flex items-center justify-between gap-2"><strong>{NOVOS[m.tipo].nome}</strong><IconButton icon={Trash2} size={14} label={`Retirar ${NOVOS[m.tipo].nome}`} onClick={() => mudar(midias.filter((_, j) => j !== i))} /></div>
      <Rotulo nome="Onde aparece"><Select value={m.posicao} onChange={(e) => trocar(i, { posicao: e.target.value as 'acima' | 'abaixo' })}><option value="abaixo">Abaixo do botão</option><option value="acima">Acima da pergunta</option></Select></Rotulo>
      {m.tipo === 'depoimento' && <>
        <Rotulo nome="Texto do depoimento"><Textarea rows={4} maxLength={600} value={m.texto} onChange={(e) => trocar(i, { texto: e.target.value })} /></Rotulo>
        <Rotulo nome="Autor (nome — empresa)"><Input maxLength={120} value={m.autor} onChange={(e) => trocar(i, { autor: e.target.value })} /></Rotulo>
        <Rotulo nome="Foto do autor (URL HTTPS, opcional)"><Input type="url" value={m.foto} onChange={(e) => trocar(i, { foto: e.target.value })} /></Rotulo>
      </>}
      {m.tipo === 'imagem' && <>
        <Rotulo nome="Imagem (URL HTTPS)"><Input type="url" value={m.url} onChange={(e) => trocar(i, { url: e.target.value })} /></Rotulo>
        <Rotulo nome="Legenda (opcional)"><Input maxLength={200} value={m.legenda} onChange={(e) => trocar(i, { legenda: e.target.value })} /></Rotulo>
      </>}
      {m.tipo === 'carrossel' && <Rotulo nome="Imagens do carrossel (URL HTTPS, uma por linha, de 2 a 10)"><Textarea rows={5} value={m.urls.join('\n')} onChange={(e) => trocar(i, { urls: e.target.value.split('\n') })} /></Rotulo>}
      {m.tipo === 'video' && <>
        <Rotulo nome="Link do vídeo (YouTube, Vimeo ou .mp4)"><Input type="url" value={m.url} onChange={(e) => trocar(i, { url: e.target.value })} /></Rotulo>
        <Rotulo nome="Legenda (opcional)"><Input maxLength={200} value={m.legenda} onChange={(e) => trocar(i, { legenda: e.target.value })} /></Rotulo>
      </>}
    </div>)}
    <div className="flex flex-wrap gap-2">{(Object.keys(NOVOS) as MidiaFormulario['tipo'][]).map((t) => <Button key={t} size="sm" icon={Plus} disabled={midias.length >= 6} onClick={() => mudar([...midias, NOVOS[t].vazio])}>{NOVOS[t].nome}</Button>)}</div>
  </Recolhivel>
}
