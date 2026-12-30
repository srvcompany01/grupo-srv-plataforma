'use client'

// "Novo post" do desenho novo: cliente e rede, conteúdo e mídia, quando publicar, com a prévia ao lado.
// Usa as mesmas funções da tarefa: cria o post, salva a legenda, envia as mídias e agenda.
import { ArrowLeft, Bookmark, CalendarClock, Heart, ImagePlus, MessageCircle, Send, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { agendarPostAcao, criarPostAcao, salvarConteudoAcao } from '@/acoes/conteudo'
import { avisar } from '@/componentes/tarefas/avisar'
import type { TarefaMae } from '@/componentes/conteudo/NovoPostDialog'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/field'
import { FORMATOS, ROTULO_FORMATO, type Formato } from '@/dominio/conteudo'
import { TIPOS_ACEITOS } from '@/dominio/midias'
import { validarPublicacao, type Alvo, type ModoPublicacao } from '@/dominio/publicacao'
import { cn } from '@/lib/cn'
import { enviarMidia } from '@/lib/envios/midia'
import { Logo, type Rede } from '../_marketing/pecas'

export type ClienteDoPost = { id: string; nome: string; pagina: boolean; google: boolean }
export type DadosDoCompositor = { listaId: string; maes: TarefaMae[]; clientes: ClienteDoPost[] }

const REDES: { alvo: Alvo | null; rede: Rede; nome: string }[] = [
  { alvo: 'instagram', rede: 'instagram', nome: 'Instagram' },
  { alvo: 'facebook', rede: 'facebook', nome: 'Facebook' },
  { alvo: 'google', rede: 'gmn', nome: 'Google Negócio' },
  { alvo: null, rede: 'blog', nome: 'Blog' },
  { alvo: null, rede: 'linkedin', nome: 'LinkedIn' },
  { alvo: null, rede: 'tiktok', nome: 'TikTok' },
]

// Belém não tem horário de verão: o fuso é sempre -03:00.
const emBelem = (d: Date) => {
  const t = new Date(d.getTime() - 3 * 3600_000).toISOString()
  return { data: t.slice(0, 10), hora: t.slice(11, 16) }
}

function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-surface p-5 shadow-[0_10px_30px_rgb(20_20_35/0.07)]">
      <h2 className="text-base font-semibold">{titulo}</h2>
      {children}
    </div>
  )
}

const pilula = (ativa: boolean) => cn('h-10 rounded-full px-4 text-sm font-medium', ativa ? 'bg-ink text-surface' : 'bg-subtle text-ink hover:bg-hover')

export function Compositor({ listaId, maes, clientes, clienteInicial, hoje, voltar }: DadosDoCompositor & { clienteInicial: string | null; hoje: string; voltar: () => void }) {
  const router = useRouter()
  const [clienteId, setClienteId] = useState(clientes.find((c) => c.id === clienteInicial)?.id ?? clientes[0]?.id ?? '')
  const cliente = clientes.find((c) => c.id === clienteId)
  const doCliente = maes.filter((m) => !m.cliente || m.cliente === cliente?.nome)
  const [maeEscolhida, setMae] = useState<string | null>(null)
  const paiId = maeEscolhida ?? doCliente.find((m) => m.cliente)?.id ?? ''
  const [titulo, setTitulo] = useState('')
  const [formato, setFormato] = useState<Formato>('feed')
  const [marcadas, setMarcadas] = useState<Alvo[]>(['instagram'])
  const [legenda, setLegenda] = useState('')
  const [arquivos, setArquivos] = useState<File[]>([])
  const [data, setData] = useState('')
  const [hora, setHora] = useState('')
  const [modo, setModo] = useState<ModoPublicacao>('aprovacao')
  const [andamento, setAndamento] = useState<string | null>(null)

  const disponivel = (a: Alvo) => (a === 'google' ? !!cliente?.google : !!cliente?.pagina)
  const alvos = marcadas.filter(disponivel)
  const fotoOuVideo = useMemo(() => arquivos.map((f) => ({ nome: f.name, tipo: TIPOS_ACEITOS[f.type] ?? 'imagem', url: URL.createObjectURL(f) })), [arquivos])
  useEffect(() => () => fotoOuVideo.forEach((m) => URL.revokeObjectURL(m.url)), [fotoOuVideo])

  const juntar = (lista: FileList | null) => {
    const novos = [...(lista ?? [])]
    const recusado = novos.find((f) => !TIPOS_ACEITOS[f.type])
    if (recusado) avisar({ erro: `"${recusado.name}": formato não aceito. Use JPG, PNG, WEBP, MP4 ou MOV.` })
    setArquivos((atuais) => [...atuais, ...novos.filter((f) => TIPOS_ACEITOS[f.type])])
  }

  const agora = new Date()
  const atalhos = [
    ['Daqui a 1 hora', emBelem(new Date(agora.getTime() + 3600_000))],
    ['Hoje às 18h', { data: hoje, hora: '18:00' }],
    ['Amanhã às 9h', { data: emBelem(new Date(agora.getTime() + 86400_000)).data, hora: '09:00' }],
    ['Amanhã às 18h', { data: emBelem(new Date(agora.getTime() + 86400_000)).data, hora: '18:00' }],
  ] as const

  /** O que impede de agendar (conferido antes de criar o post, para não deixar rascunho pela metade). */
  function problema(): string | null {
    if (!cliente) return 'Escolha o cliente.'
    if (!data || !hora) return 'Informe o dia e a hora da publicação.'
    if (new Date(`${data}T${hora}:00-03:00`).getTime() < Date.now()) return 'Esse horário já passou. Escolha outro.'
    if (formato !== 'stories' && !legenda.trim()) return 'Escreva a legenda antes de agendar.'
    if (alvos.includes('google') && legenda.length > 1500) return 'No Google Meu Negócio o texto vai até 1.500 caracteres.'
    return validarPublicacao(formato, alvos, fotoOuVideo.map((m) => ({ tipo: m.tipo, nome: m.nome, chave: m.tipo === 'video' ? 'video.mp4' : 'foto.jpg' })))
  }

  async function salvar(agendar: boolean) {
    const nome = titulo.trim() || legenda.trim().split('\n')[0].slice(0, 80)
    const erro = !nome ? 'Informe o título do post.' : !data ? 'Informe a data do post.' : agendar ? problema() : null
    if (erro) return void avisar({ erro })
    const mae = doCliente.find((m) => m.id === paiId)
    setAndamento('Criando o post…')
    let id: string | undefined
    try {
      const r = await criarPostAcao({ listaId: mae?.listaId ?? listaId, clienteId, titulo: nome, formato, dataPrevista: data, paiId: mae?.id ?? null })
      if (r.erro || !r.id) throw new Error(r.erro ?? 'Não foi possível criar o post.')
      id = r.id
      if (legenda.trim()) {
        setAndamento('Salvando a legenda…')
        const s = await salvarConteudoAcao(id, { ideia: '', objetivo: '', legenda })
        if (s.erro) throw new Error(s.erro)
      }
      for (const [i, arquivo] of arquivos.entries()) await enviarMidia(id, arquivo, (pct) => setAndamento(`Enviando arquivo ${i + 1} de ${arquivos.length}: ${pct}%`))
      if (!agendar) {
        avisar({ ok: 'Rascunho salvo.' }, true)
        return router.push(`/tarefas/${id}`)
      }
      setAndamento('Agendando…')
      const a = await agendarPostAcao(id, { data, hora, alvos, modo })
      if (a?.erro) throw new Error(a.erro)
      avisar(a, true)
      voltar()
      router.refresh()
    } catch (e) {
      const texto = e instanceof Error ? e.message : 'Algo deu errado.'
      setAndamento(null)
      // O post já existe: abre a tarefa para terminar, em vez de criar outro na próxima tentativa.
      avisar({ erro: id ? `${texto} O post ficou salvo como rascunho: termine por aqui.` : texto })
      if (id) router.push(`/tarefas/${id}`)
    }
  }

  const ocupado = andamento !== null
  const quando = data && hora ? `${data.split('-').reverse().join('/')} às ${hora}` : 'escolha o dia e a hora'
  return (
    <div data-estilo="novo" className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-full bg-tint text-tint-ink"><CalendarClock size={20} aria-hidden /></span>
        <h1 className="mr-auto text-2xl font-bold tracking-tight">Novo post</h1>
        <Button icon={ArrowLeft} onClick={voltar} disabled={ocupado}>Voltar à fila</Button>
        <Button onClick={() => salvar(false)} disabled={ocupado}>Salvar rascunho</Button>
        <Button variant="primary" onClick={() => salvar(true)} disabled={ocupado}>{alvos.length > 1 ? `Agendar em ${alvos.length} redes` : 'Agendar'}</Button>
      </header>
      {andamento && <p role="status" className="rounded-2xl bg-tint px-4 py-3 font-medium text-tint-ink">{andamento}</p>}
      <div className="flex flex-wrap items-start gap-4">
        <fieldset disabled={ocupado} className="flex min-w-0 flex-[999_1_32rem] flex-col gap-4">
          <Cartao titulo="Cliente e rede">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Cliente">{(p) => <Select {...p} value={clienteId} onChange={(e) => { setClienteId(e.target.value); setMae(null) }}>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</Select>}</Field>
              <Field label="Tarefa-mãe (campanha ou tema)">{(p) => (
                <Select {...p} value={paiId} onChange={(e) => setMae(e.target.value)}>
                  {doCliente.map((m) => <option key={m.id} value={m.id}>{m.titulo}{m.cliente ? '' : ' (sem cliente)'}</option>)}
                  <option value="">Post avulso (sem tarefa-mãe)</option>
                </Select>
              )}</Field>
            </div>
            <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(9rem, 1fr))' }}>
              {REDES.map((r) => {
                const pode = !!r.alvo && disponivel(r.alvo)
                const ativa = !!r.alvo && alvos.includes(r.alvo)
                return (
                  <button key={r.rede} type="button" aria-pressed={ativa} disabled={!pode} onClick={() => setMarcadas(ativa ? marcadas.filter((a) => a !== r.alvo) : [...marcadas, r.alvo!])}
                    className={cn('flex min-w-0 items-center gap-2 rounded-2xl px-3 py-2.5 text-left', ativa ? 'bg-ink text-surface' : 'bg-subtle hover:bg-hover', !pode && 'opacity-50')}>
                    <Logo rede={r.rede} tamanho={30} />
                    <span className="flex min-w-0 flex-col"><strong className="truncate text-xs">{r.nome}</strong><span className="truncate text-xs opacity-70">{!r.alvo ? 'em breve' : !pode ? (r.alvo === 'google' ? 'sem perfil' : 'sem Página') : ativa ? 'selecionado' : 'incluir'}</span></span>
                  </button>
                )
              })}
            </div>
            <div role="group" aria-label="Formato" className="flex flex-wrap gap-2">
              {FORMATOS.map((f) => <button key={f} type="button" aria-pressed={formato === f} onClick={() => setFormato(f)} className={pilula(formato === f)}>{f === 'feed' ? 'Feed ou carrossel' : ROTULO_FORMATO[f]}</button>)}
            </div>
          </Cartao>

          <Cartao titulo="Conteúdo e mídia">
            <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!ocupado) juntar(e.dataTransfer.files) }} className="flex cursor-pointer flex-col items-center gap-1 rounded-3xl border-2 border-dashed border-line-strong px-4 py-7 text-center focus-within:border-action hover:bg-subtle">
              <ImagePlus size={24} aria-hidden className="text-muted" />
              <strong>Arraste a foto ou o vídeo para cá</strong>
              <span className="text-xs text-muted">ou toque para escolher. Várias fotos viram carrossel.</span>
              <input type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" className="sr-only" onChange={(e) => { juntar(e.target.files); e.target.value = '' }} />
            </label>
            {arquivos.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {fotoOuVideo.map((m, i) => (
                  <li key={m.url} className="relative size-20 overflow-hidden rounded-2xl bg-subtle">
                    {m.tipo === 'video' ? <video src={m.url} muted className="h-full w-full object-cover" />
                      // eslint-disable-next-line @next/next/no-img-element -- prévia local do arquivo escolhido
                      : <img src={m.url} alt={m.nome} className="h-full w-full object-cover" />}
                    <button type="button" aria-label={`Tirar ${m.nome}`} onClick={() => setArquivos(arquivos.filter((_, j) => j !== i))} className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-black/70 text-white"><Trash2 size={13} aria-hidden /></button>
                  </li>
                ))}
              </ul>
            )}
            <Field label="Título (só para a equipe)">{(p) => <Input {...p} maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Lançamento da coleção. Vazio = primeira linha da legenda" />}</Field>
            <Field label="Legenda">{(p) => <Textarea {...p} rows={6} value={legenda} onChange={(e) => setLegenda(e.target.value)} placeholder="Escreva a legenda do post" />}</Field>
            <p className="text-xs text-muted">{legenda.length} caracteres. As hashtags fixas do cliente entram sozinhas na publicação.</p>
          </Cartao>

          <Cartao titulo="Quando publicar">
            <div className="flex flex-wrap gap-2">
              {atalhos.map(([nome, v]) => <button key={nome} type="button" aria-pressed={data === v.data && hora === v.hora} onClick={() => { setData(v.data); setHora(v.hora) }} className={pilula(data === v.data && hora === v.hora)}>{nome}</button>)}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Data">{(p) => <Input {...p} type="date" min={hoje} value={data} onChange={(e) => setData(e.target.value)} />}</Field>
              <Field label="Horário (Belém)">{(p) => <Input {...p} type="time" value={hora} onChange={(e) => setHora(e.target.value)} />}</Field>
              <Field label="Destino">{(p) => <Select {...p} value={modo} onChange={(e) => setModo(e.target.value as ModoPublicacao)}><option value="aprovacao">Enviar para o cliente aprovar</option><option value="direto">Agendar direto na rede</option></Select>}</Field>
            </div>
          </Cartao>
        </fieldset>

        <div className="flex min-w-0 flex-[1_1_18rem] flex-col gap-4 lg:sticky lg:top-4">
          <figure className="overflow-hidden rounded-3xl bg-surface shadow-[0_10px_30px_rgb(20_20_35/0.07)]">
            <figcaption className="flex items-center gap-2 px-4 py-3"><Logo rede={alvos.includes('instagram') || !alvos.length ? 'instagram' : alvos[0] === 'google' ? 'gmn' : 'facebook'} tamanho={30} /><strong className="min-w-0 flex-1 truncate">{cliente?.nome ?? 'Cliente'}</strong><span className="text-xs text-muted">Prévia</span></figcaption>
            <div className={cn('relative flex items-center justify-center bg-subtle text-muted', formato === 'reels' || formato === 'stories' || formato === 'tiktok' ? 'aspect-[9/16]' : 'aspect-square')}>
              {!fotoOuVideo[0] ? <span className="text-xs">A foto ou o vídeo aparece aqui</span>
                : fotoOuVideo[0].tipo === 'video' ? <video src={fotoOuVideo[0].url} controls className="h-full w-full bg-black object-contain" />
                  // eslint-disable-next-line @next/next/no-img-element -- prévia local do arquivo escolhido
                  : <img src={fotoOuVideo[0].url} alt="" className="h-full w-full object-cover" />}
              {fotoOuVideo.length > 1 && <span className="absolute right-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-xs text-white">1/{fotoOuVideo.length}</span>}
            </div>
            <div className="flex flex-col gap-2 px-4 py-3">
              <span aria-hidden className="flex gap-3"><Heart size={20} /><MessageCircle size={20} /><Send size={20} /><Bookmark size={20} className="ml-auto" /></span>
              <p className="line-clamp-4 whitespace-pre-line text-sm"><strong className="mr-1">{cliente?.nome}</strong>{legenda || <span className="text-faint">A legenda aparece aqui.</span>}</p>
            </div>
          </figure>
          <Cartao titulo="Resumo">
            <dl className="flex flex-col gap-2.5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted">Cliente</dt><dd className="truncate font-semibold">{cliente?.nome}</dd></div>
              <div className="flex items-center justify-between gap-3"><dt className="text-muted">Redes</dt><dd className="flex gap-1">{alvos.length ? alvos.map((a) => <Logo key={a} rede={a === 'google' ? 'gmn' : a} tamanho={22} />) : 'nenhuma'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Formato</dt><dd className="font-semibold">{formato === 'feed' && arquivos.length > 1 ? 'Carrossel' : ROTULO_FORMATO[formato]}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Quando</dt><dd className="text-right font-semibold">{quando}</dd></div>
            </dl>
          </Cartao>
        </div>
      </div>
    </div>
  )
}
