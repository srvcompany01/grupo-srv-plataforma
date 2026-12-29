import { Ban, Bookmark, CheckCircle2, Clock, ExternalLink, Eye, Heart, MessageCircle, Radar, Repeat2, Send, Sparkles, Target, X, XCircle, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { SeloTom } from '@/componentes/insights/tom'
import { NomeCliente } from '@/componentes/NomeCliente'
import { ROTULO_FORMATO } from '@/dominio/conteudo'
import type { Tom } from '@/dominio/insights'
import { engajamento, ROTULO_NOTA, type MetricasPost, type Nota } from '@/dominio/insights-post'
import { criarClienteServidor } from '@/infra/supabase/servidor'
import { insightDoPost } from '@/servicos/insights-post'
import { BotaoAnalisar } from './BotaoAnalisar'

export const TOM_DA_NOTA: Record<Nota, Tom> = { bom: 'bom', mediano: 'atencao', ruim: 'ruim' }
const n = (v: number) => v.toLocaleString('pt-BR', { notation: v >= 10_000 ? 'compact' : 'standard', maximumFractionDigits: 1 })

export function SeloNota({ nota }: { nota: Nota }) {
  return <SeloTom tom={TOM_DA_NOTA[nota]} rotulo={ROTULO_NOTA[nota]} />
}

/** Números do post numa linha (lista e Kanban). */
export function MetricasMini({ m }: { m: MetricasPost }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs tabular-nums text-muted">
      <span className="inline-flex items-center gap-1" title="Visualizações"><Eye className="h-3 w-3 text-[#1d6fe0]" />{n(m.visualizacoes)}</span>
      <span className="inline-flex items-center gap-1" title="Alcance"><Radar className="h-3 w-3 text-[#16a34a]" />{n(m.alcance)}</span>
      <span className="inline-flex items-center gap-1" title="Interações"><Heart className="h-3 w-3 text-[#db2777]" />{n(m.interacoes)}</span>
      <span title="Engajamento sobre o alcance">{engajamento(m).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</span>
    </span>
  )
}

function Numero({ icone: Icone, cor, rotulo, valor, media }: { icone: LucideIcon; cor: string; rotulo: string; valor: string; media?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-3">
      <p className="flex items-center gap-1 text-xs text-muted"><Icone className="h-3.5 w-3.5 shrink-0" style={{ color: cor }} />{rotulo}</p>
      <p className="text-xl font-semibold tabular-nums">{valor}</p>
      {media && <p className="text-xs text-faint">perfil: {media}</p>}
    </div>
  )
}

function Bloco({ titulo, icone: Icone, tom, itens }: { titulo: string; icone: LucideIcon; tom: string; itens: string[] }) {
  if (!itens.length) return null
  return (
    <div className="rounded-lg border border-line p-2.5">
      <p className={`mb-1 flex items-center gap-1.5 text-xs font-semibold ${tom}`}><Icone className="h-4 w-4" />{titulo}</p>
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted">{itens.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  )
}

/** Painel lateral com as métricas ao vivo do post, a comparação com o perfil e a análise da IA. */
export async function PainelInsight({ id, fechar }: { id: string; fechar: string }) {
  const p = await insightDoPost(await criarClienteServidor(), id)
  const m = p.metricas
  const r = p.referencia
  const a = p.analise
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Insight do post</p>
          <h2 className="text-base font-semibold">{p.titulo}</h2>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
            {p.cliente && <NomeCliente nome={p.cliente.nome} href={`/clientes/${p.cliente.id}`} />}
            <span>{ROTULO_FORMATO[p.formato]}</span>
            {p.publicadoEm && <span>publicado em {new Date(p.publicadoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Belem' })}</span>}
            {p.link && <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-link hover:underline">Ver no Instagram <ExternalLink className="h-3 w-3" /></a>}
          </p>
        </div>
        <Link href={fechar} aria-label="Fechar" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-ink max-md:size-10"><X className="h-4 w-4" /></Link>
      </div>

      {p.erro && <p className="rounded-lg bg-warn-bg px-3 py-2 text-xs text-warn">{p.erro}</p>}

      {m && r && p.nota && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <SeloNota nota={p.nota} />
            <span className="text-xs text-faint">números atualizados a cada 5 minutos{r.posts ? ` · comparado com ${r.posts} posts dos últimos 90 dias` : ''}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Numero icone={Eye} cor="#1d6fe0" rotulo="Visualizações" valor={n(m.visualizacoes)} media={r.posts ? n(r.visualizacoes) : undefined} />
            <Numero icone={Radar} cor="#16a34a" rotulo="Alcance" valor={n(m.alcance)} media={r.posts ? n(r.alcance) : undefined} />
            <Numero icone={Target} cor="#7c3aed" rotulo="Engajamento" valor={`${engajamento(m).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`} media={r.posts ? `${r.engajamento.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : undefined} />
            <Numero icone={Heart} cor="#db2777" rotulo="Curtidas" valor={n(m.curtidas)} />
            <Numero icone={MessageCircle} cor="#e0620d" rotulo="Comentários" valor={n(m.comentarios)} />
            <Numero icone={Send} cor="#0866ff" rotulo="Compartilhamentos" valor={n(m.compartilhamentos)} media={r.posts ? n(r.compartilhamentos) : undefined} />
            <Numero icone={Bookmark} cor="#e08a00" rotulo="Salvamentos" valor={n(m.salvamentos)} media={r.posts ? n(r.salvamentos) : undefined} />
            {m.tempoMedioSeg ? <Numero icone={Clock} cor="#8b8b94" rotulo="Tempo médio assistido" valor={`${m.tempoMedioSeg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`} /> : <Numero icone={Repeat2} cor="#8b8b94" rotulo="Interações" valor={n(m.interacoes)} />}
          </div>
          <ul className="space-y-0.5 text-xs text-muted">{p.motivos.map((x) => <li key={x}>• {x}</li>)}</ul>
        </>
      )}

      <div className="space-y-3 rounded-xl border border-line bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 font-semibold"><Sparkles className="h-4 w-4 text-[#7c3aed]" /> Análise da IA</p>
          {m && <BotaoAnalisar id={p.id} refazer={!!a} />}
        </div>
        {!a ? (
          <p className="text-xs text-muted">{m ? 'A IA assiste o post (vídeo ou imagem), cruza com os números e diz o que deu certo, o que não deu e o que replicar.' : 'A análise fica disponível quando o post tiver métricas.'}</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <SeloNota nota={a.nota} />
              {a.tipo && <span className="inline-flex h-5 items-center rounded-md bg-subtle px-1.5 text-xs font-medium text-muted">{a.tipo}</span>}
              <span className="text-xs text-faint">{a.assistiuVideo ? 'assistiu o arquivo' : 'sem o arquivo (só números e legenda)'} · {new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Belem' })}</span>
            </div>
            <p>{a.resumo}</p>
            <div className="grid gap-2">
              <Bloco titulo="O que deu certo" icone={CheckCircle2} tom="text-ok" itens={a.deuCerto} />
              <Bloco titulo="O que não deu certo" icone={XCircle} tom="text-bad" itens={a.naoDeuCerto} />
              <Bloco titulo="Replicar nos próximos" icone={Repeat2} tom="text-info" itens={a.replicar} />
              <Bloco titulo="Não replicar" icone={Ban} tom="text-warn" itens={a.evitar} />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
