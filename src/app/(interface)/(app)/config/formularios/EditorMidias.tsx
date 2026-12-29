'use client'

import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'
import { Textarea } from '@/componentes/ui/textarea'
import type { MidiaFormulario } from '@/dominio/formularios'
import s from './estudio.module.css'

const NOVOS: Record<MidiaFormulario['tipo'], { nome: string; vazio: MidiaFormulario }> = {
  depoimento: { nome: 'Depoimento', vazio: { tipo: 'depoimento', posicao: 'abaixo', texto: '', autor: '', foto: '' } },
  imagem: { nome: 'Imagem', vazio: { tipo: 'imagem', posicao: 'abaixo', url: '', legenda: '' } },
  carrossel: { nome: 'Carrossel', vazio: { tipo: 'carrossel', posicao: 'abaixo', urls: [] } },
  video: { nome: 'Vídeo / VSL', vazio: { tipo: 'video', posicao: 'abaixo', url: '', legenda: '' } },
}
const Rotulo = ({ nome, children }: { nome: string; children: React.ReactNode }) => <label className={s.campo}><span>{nome}</span>{children}</label>

/** Blocos de mídia de uma pergunta: depoimento, imagem, carrossel e vídeo. */
export function EditorMidias({ midias = [], mudar }: { midias?: MidiaFormulario[]; mudar: (m: MidiaFormulario[]) => void }) {
  const trocar = (i: number, v: Partial<MidiaFormulario>) => mudar(midias.map((m, j) => j === i ? { ...m, ...v } as MidiaFormulario : m))
  return <details className={s.detalhes} open={!!midias.length}>
    <summary>Mídias e depoimentos ({midias.length}/6)</summary>
    {midias.map((m, i) => <div key={i} className={s.blocoMidia}>
      <div className={s.tituloSecao}><strong>{NOVOS[m.tipo].nome}</strong><Button variant="ghost" size="icon-sm" aria-label={`Retirar ${NOVOS[m.tipo].nome}`} onClick={() => mudar(midias.filter((_, j) => j !== i))}><Trash2 /></Button></div>
      <Rotulo nome="Onde aparece"><select value={m.posicao} onChange={(e) => trocar(i, { posicao: e.target.value as 'acima' | 'abaixo' })}><option value="abaixo">Abaixo do botão</option><option value="acima">Acima da pergunta</option></select></Rotulo>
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
    <div className={s.ferramentasPergunta}>{(Object.keys(NOVOS) as MidiaFormulario['tipo'][]).map((t) => <Button key={t} variant="secondary" disabled={midias.length >= 6} onClick={() => mudar([...midias, NOVOS[t].vazio])}><Plus />{NOVOS[t].nome}</Button>)}</div>
  </details>
}
