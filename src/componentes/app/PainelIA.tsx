'use client'

import { ArrowUp, Brain, Maximize2, Mic, Minimize2, Sparkles, X } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { BotaoIcone } from './pecas'

const BALAO = 'max-w-[85%] break-words rounded-xl px-3 py-2'
const FICHA = 'min-h-7 rounded-full border border-line px-2.5 text-left text-xs text-muted hover:bg-hover hover:text-ink'

type Mensagem = { role: 'user' | 'assistant'; content: string }

/** Reconhecimento de voz do navegador (Chrome, Edge, Safari). Não vem nos tipos padrão do TypeScript. */
type ReconhecimentoVoz = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

function criarReconhecimento(): ReconhecimentoVoz | null {
  const w = window as unknown as { SpeechRecognition?: new () => ReconhecimentoVoz; webkitSpeechRecognition?: new () => ReconhecimentoVoz }
  const Classe = w.SpeechRecognition ?? w.webkitSpeechRecognition
  return Classe ? new Classe() : null
}

/** As escolhas do painel (Pensar e tamanho) ficam no navegador. */
function lerPreferencia(chave: string): boolean {
  try {
    return typeof window !== 'undefined' && localStorage.getItem(chave) === '1'
  } catch {
    return false
  }
}
function guardarPreferencia(chave: string, valor: boolean) {
  try {
    localStorage.setItem(chave, valor ? '1' : '0')
  } catch {}
}
type Proposta = { id: string; nome: string; argumentos: Record<string, unknown>; resumo: string }

const SUGESTOES = ['O que está atrasado esta semana?', 'Crie uma tarefa “Reunião de pauta” para sexta', 'Quais clientes têm risco de churn alto?']

/** Qualquer valor vindo do servidor vira texto: um objeto no lugar de texto derrubaria a página inteira. */
const comoTexto = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v))

/** Trecho com **negrito** (e crases) em texto normal, sem HTML: nenhum asterisco solto aparece na conversa. */
function Linha({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/(\*\*[^*]+\*\*)/g).map((parte, i) => (parte.startsWith('**') && parte.endsWith('**') && parte.length > 4 ? <strong key={i}>{parte.slice(2, -2)}</strong> : <span key={i}>{parte.replace(/`/g, '')}</span>))}
    </>
  )
}

/** Resposta da IA com o mínimo de formatação: parágrafos, listas com "-" e **negrito**. */
function TextoFormatado({ texto }: { texto: string }) {
  return (
    <div className="space-y-1">
      {texto.split('\n').map((l, i) => {
        const item = /^\s*(?:[-•*])\s+(.*)$/.exec(l)
        const titulo = /^\s*#{1,6}\s+(.*)$/.exec(l)
        if (!l.trim()) return <div key={i} className="h-1.5" />
        if (item) return <div key={i} className="flex gap-2 pl-1"><span aria-hidden="true">•</span><span className="min-w-0 flex-1"><Linha texto={item[1]} /></span></div>
        return <div key={i} className={titulo ? 'font-semibold' : undefined}><Linha texto={titulo ? titulo[1] : l} /></div>
      })}
    </div>
  )
}

/** Se o painel falhar ao desenhar, só ele cai: a plataforma continua de pé e o motivo aparece na tela. */
class ProtegePainel extends Component<{ children: ReactNode; aberto: boolean; aoFechar: () => void }, { erro: Error | null }> {
  state = { erro: null as Error | null }
  static getDerivedStateFromError(erro: Error) {
    return { erro }
  }
  componentDidCatch(erro: Error) {
    console.error('Painel da IA', erro)
  }
  render() {
    if (!this.state.erro || !this.props.aberto) return this.props.children
    return (
      <aside role="alert" className="flex w-[21rem] shrink-0 flex-col items-start gap-2 border-l border-line bg-surface p-3 max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:z-30 max-lg:shadow-pop max-md:w-full">
        <p className="font-semibold text-bad">A Emma encontrou um problema</p>
        <p className="break-words text-xs text-muted">{this.state.erro.message}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => this.setState({ erro: null })} className="botao botao-primario">Tentar de novo</button>
          <button type="button" onClick={() => { this.setState({ erro: null }); this.props.aoFechar() }} className="botao">Fechar</button>
        </div>
      </aside>
    )
  }
}

type Props = { aberto: boolean; aoFechar: () => void }

/** Emma, a assistente da plataforma, ao lado do conteúdo. Consulta e, com confirmação, cria tarefas e documentos. */
export function PainelIA(props: Props) {
  return (
    <ProtegePainel {...props}>
      <PainelIAInterno {...props} />
    </ProtegePainel>
  )
}

/** Fica montado mesmo fechado (sem desenhar nada), para a conversa não se perder ao fechar e abrir. */
function PainelIAInterno({ aberto, aoFechar }: Props) {
  const caminho = usePathname()
  const router = useRouter()
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [texto, setTexto] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [propostas, setPropostas] = useState<Proposta[] | null>(null)
  const [andamento, setAndamento] = useState<string | null>(null)
  const [pensar, setPensar] = useState(() => lerPreferencia('srv-ia-pensar'))
  const [grande, setGrande] = useState(() => lerPreferencia('srv-ia-grande'))
  const [ouvindo, setOuvindo] = useState(false)
  const [avisoVoz, setAvisoVoz] = useState<string | null>(null)
  const voz = useRef<ReconhecimentoVoz | null>(null)
  const campoRef = useRef<HTMLTextAreaElement>(null)
  const fim = useRef<HTMLDivElement>(null)

  // Chaves de propósito: o efeito não pode devolver nada (se o navegador devolver uma Promise, o React tenta chamá-la e a página cai).
  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'end' })
  }, [mensagens, carregando, aberto])
  // O campo cresce com o texto (até um limite), inclusive quando o texto vem do microfone.
  useEffect(() => {
    const el = campoRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 176)}px`
  }, [texto, aberto, grande])

  const enviar = async (pergunta: string) => {
    const limpa = pergunta.trim()
    if (!limpa || carregando) return
    voz.current?.stop()
    const proximas: Mensagem[] = [...mensagens, { role: 'user', content: limpa }]
    setMensagens(proximas)
    setTexto('')
    setCarregando(true)
    try {
      const r = await fetch('/api/ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensagens: proximas, caminho, pensar }) })
      const dados = (await r.json().catch(() => ({}))) as { resposta?: string; erro?: string; propostas?: Proposta[] }
      setMensagens([...proximas, { role: 'assistant', content: comoTexto(dados.resposta ?? dados.erro) || 'Não foi possível consultar a IA.' }])
      setPropostas(Array.isArray(dados.propostas) && dados.propostas.length ? dados.propostas.map((p) => ({ ...p, resumo: comoTexto(p.resumo) })) : null)
    } catch {
      setMensagens([...proximas, { role: 'assistant', content: 'Sem conexão. Tente de novo.' }])
    } finally {
      setCarregando(false)
    }
  }

  /** Executa as ações confirmadas, uma por vez, mostrando o andamento. Para na primeira que falhar. */
  const confirmar = async () => {
    if (!propostas || andamento) return
    const lista = propostas
    const feitas: string[] = []
    let falha: string | null = null
    for (const [i, p] of lista.entries()) {
      setAndamento(`Executando ${i + 1} de ${lista.length}…`)
      const r = await fetch('/api/ia/executar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: p.nome, argumentos: p.argumentos }) })
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; resumo?: string; erro?: string }
      if (!d.ok) {
        falha = `“${p.resumo}”: ${d.erro ?? 'não foi possível executar'}`
        break
      }
      feitas.push(`✔ ${p.resumo} (${d.resumo})`)
    }
    setAndamento(null)
    setPropostas(null)
    setMensagens((m) => [...m, { role: 'assistant', content: [...feitas, ...(falha ? [`✖ Parei em ${falha}`] : [`Pronto: ${feitas.length} ${feitas.length === 1 ? 'ação feita' : 'ações feitas'}.`])].join('\n') }])
    router.refresh()
  }

  /** Liga ou desliga o microfone: a fala vira texto no campo (aparece enquanto você fala) e você envia quando quiser. */
  const alternarMicrofone = () => {
    if (ouvindo) {
      voz.current?.stop()
      return
    }
    const r = criarReconhecimento()
    if (!r) {
      setAvisoVoz('Este navegador não reconhece voz. Use o Chrome, o Edge ou o Safari.')
      return
    }
    const base = texto.trim() ? `${texto.trim()} ` : ''
    r.lang = 'pt-BR'
    r.continuous = true
    r.interimResults = true
    r.onresult = (e) => {
      let finais = ''
      let parcial = ''
      for (let i = 0; i < e.results.length; i++) {
        const trecho = e.results[i][0].transcript
        if (e.results[i].isFinal) finais += trecho
        else parcial += trecho
      }
      setTexto((base + finais + parcial).slice(0, 2000))
    }
    r.onerror = (e) => setAvisoVoz(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Permita o uso do microfone no navegador para ditar.' : e.error === 'no-speech' ? 'Não ouvi nada. Tente de novo.' : 'Não foi possível usar o microfone.')
    r.onend = () => {
      setOuvindo(false)
      voz.current = null
    }
    voz.current = r
    setAvisoVoz(null)
    try {
      r.start()
      setOuvindo(true)
    } catch {
      setAvisoVoz('Não foi possível usar o microfone.')
    }
  }

  const fechar = () => { voz.current?.stop(); aoFechar() }
  const vazio = mensagens.length === 0
  if (!aberto) return null
  return (
    <aside
      aria-label="Emma, assistente da Grupo SRV"
      onKeyDown={(e) => { if (e.key === 'Escape' && !e.nativeEvent.isComposing) { e.stopPropagation(); fechar() } }}
      className={`no-print flex min-h-0 shrink-0 flex-col border-l border-line bg-surface max-lg:fixed max-lg:inset-y-0 max-lg:right-0 max-lg:z-30 max-lg:shadow-pop ${grande ? 'w-[min(56rem,60vw)] max-lg:w-full' : 'w-[21rem] max-md:w-full'}`}
    >
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line pl-3 pr-2">
        <span aria-hidden="true" className="rail-gradient flex size-7 items-center justify-center rounded-lg text-white"><Sparkles size={15} /></span>
        <h2 className="min-w-0 flex-1 font-semibold">Emma</h2>
        <BotaoIcone rotulo={grande ? 'Diminuir o painel' : 'Ampliar o painel'} icone={grande ? Minimize2 : Maximize2} tamanho={15} onClick={() => { setGrande(!grande); guardarPreferencia('srv-ia-grande', !grande) }} className="max-md:hidden" />
        <BotaoIcone rotulo="Fechar a Emma" icone={X} onClick={fechar} />
      </header>
      <div role="log" aria-label="Conversa com a Emma" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
        {vazio && <div className={`${BALAO} self-start bg-subtle`}>Oi, eu sou a Emma! Posso consultar tarefas, listas, clientes e documentos, e criar tarefas e documentos para você. Antes de gravar qualquer coisa, eu mostro o que vou fazer e espero a sua confirmação.</div>}
        {mensagens.map((m, i) => (
          <div key={i} className={`${BALAO} ${m.role === 'user' ? 'self-end whitespace-pre-wrap bg-action text-white' : 'self-start bg-subtle'}`}>
            <span className="sr-only">{m.role === 'user' ? 'Você: ' : 'Emma: '}</span>
            {m.role === 'user' ? comoTexto(m.content) : <TextoFormatado texto={comoTexto(m.content)} />}
          </div>
        ))}
        {propostas && (
          <div className="flex flex-col gap-2 rounded-xl border border-line-strong p-3">
            <p className="font-semibold">Confirma estas ações?</p>
            <ul className="list-disc space-y-1 pl-5 text-muted">{propostas.map((p) => <li key={p.id}>{p.resumo}</li>)}</ul>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!!andamento} onClick={() => void confirmar()} className="botao botao-primario">{andamento ?? 'Confirmar e executar'}</button>
              <button type="button" disabled={!!andamento} onClick={() => { setPropostas(null); setMensagens((m) => [...m, { role: 'assistant', content: 'Cancelado. Nada foi alterado.' }]) }} className="botao">Cancelar</button>
            </div>
          </div>
        )}
        {carregando && <p role="status" className="text-xs text-faint">Emma está escrevendo…</p>}
        <div ref={fim} />
      </div>
      <div className="flex flex-wrap gap-1.5 px-3 pb-2">
        {vazio && SUGESTOES.map((s) => <button key={s} type="button" onClick={() => void enviar(s)} className={FICHA}>{s}</button>)}
        <button
          type="button"
          aria-pressed={pensar}
          title="Pensar: respostas melhores em pedidos difíceis, porém mais lentas e mais caras. Só funciona com o DeepSeek."
          onClick={() => { setPensar(!pensar); guardarPreferencia('srv-ia-pensar', !pensar) }}
          className={`${FICHA} inline-flex items-center gap-1 ${pensar ? 'border-transparent bg-tint font-semibold text-tint-ink' : ''}`}
        >
          <Brain size={13} aria-hidden="true" /> Pensar {pensar ? 'ligado' : 'desligado'}
        </button>
      </div>
      {avisoVoz && <p role="status" className="px-3 pb-2 text-xs text-bad">{avisoVoz}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void enviar(texto) }} className={`m-3 mt-0 flex items-end gap-1 rounded-xl border p-1 ${ouvindo ? 'border-bad' : 'border-line-strong focus-within:border-action'}`}>
        <textarea
          ref={campoRef}
          rows={2}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void enviar(texto)
            }
          }}
          aria-label="Mensagem para a Emma"
          placeholder={ouvindo ? 'Estou ouvindo… pode falar' : 'Peça algo à Emma'}
          maxLength={2000}
          autoFocus
          className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1 leading-[18px] outline-none focus:shadow-none placeholder:text-faint max-md:text-[16px]"
        />
        <button type="button" aria-pressed={ouvindo} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar em vez de digitar'} title={ouvindo ? 'Parar de ouvir' : 'Falar em vez de digitar (o navegador transcreve a sua voz)'} onClick={alternarMicrofone} className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${ouvindo ? 'animate-pulse bg-bad text-white' : 'text-muted hover:bg-hover hover:text-ink'}`}><Mic size={16} aria-hidden="true" /></button>
        <button type="submit" disabled={carregando || !texto.trim()} aria-label="Enviar" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-action text-white disabled:opacity-45"><ArrowUp size={16} aria-hidden="true" /></button>
      </form>
    </aside>
  )
}
