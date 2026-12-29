'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Upload } from 'lucide-react'
import { Progress } from './pecas'
import { avisar } from '@/componentes/tarefas/avisar'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisoDeVideoGrande, problemaDoVideo, ROTULO_TIPO_VIDEO, type TipoDoVideo } from '@/dominio/caixa-de-entrada'
import { confirmarEnvioCaixaAcao, prepararEnvioCaixaAcao } from '@/acoes/caixa-de-entrada'

type Envio = { chave: string; nome: string; pct: number; erro?: string; pronto?: boolean }

/** Arrastar e soltar (ou escolher) vários vídeos: cada um vai direto para o armazenamento, com barra de progresso. */
export function EnviarVideos({ clienteId }: { clienteId: string }) {
  const router = useRouter()
  const confirmar = useConfirmar()
  const [envios, setEnvios] = useState<Envio[]>([])
  const [tipo, setTipo] = useState<TipoDoVideo>('indefinido')
  const [sobre, setSobre] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)

  const mudar = (chave: string, p: Partial<Envio>) => setEnvios((a) => a.map((e) => (e.chave === chave ? { ...e, ...p } : e)))

  const enviarUm = async (arquivo: File, chave: string) => {
    const problema = problemaDoVideo({ mime: arquivo.type, tamanho: arquivo.size })
    if (problema) return mudar(chave, { erro: problema })
    const prep = await prepararEnvioCaixaAcao({ clienteId, nome: arquivo.name, mime: arquivo.type, tamanho: arquivo.size, tipo, confirmarGrande: true })
    if ('erro' in prep) return mudar(chave, { erro: prep.erro })
    try {
      await new Promise<void>((ok, falha) => {
        const x = new XMLHttpRequest()
        x.open('PUT', prep.urlEnvio)
        x.setRequestHeader('Content-Type', arquivo.type)
        x.upload.onprogress = (e) => e.lengthComputable && mudar(chave, { pct: Math.round((e.loaded / e.total) * 100) })
        x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : falha(new Error(`O armazenamento recusou o envio (${x.status}).`)))
        x.onerror = () => falha(new Error('A conexão caiu durante o envio.'))
        x.send(arquivo)
      })
      const r = await confirmarEnvioCaixaAcao(prep.id)
      if (!avisar(r)) return mudar(chave, { erro: 'O arquivo não chegou. Tente de novo.' })
      mudar(chave, { pct: 100, pronto: true })
    } catch (e) {
      mudar(chave, { erro: e instanceof Error ? e.message : 'Falha no envio.' })
    }
  }

  const tentarIniciar = (arquivos: FileList | File[]) => {
    if (!clienteId) return avisar({ erro: 'Escolha o cliente deste material antes de enviar.' })
    if (tipo === 'indefinido') return avisar({ erro: 'Marque se o material é Conteúdo ou Criativo antes de enviar.' })
    return iniciar(arquivos)
  }

  const iniciar = async (arquivos: FileList | File[]) => {
    let lista = Array.from(arquivos)
    // Acima de 1 GB: a plataforma não comprime, mas a Meta pode recusar ou recomprimir. A pessoa precisa saber antes de enviar.
    const grandes = lista.filter((f) => avisoDeVideoGrande(f.size))
    if (grandes.length) {
      const nomes = grandes.map((f) => `${f.name} (${(f.size / 1024 ** 3).toFixed(2).replace('.', ',')} GB)`).join('; ')
      const ok = await confirmar({ titulo: grandes.length === 1 ? 'Vídeo acima de 1 GB' : `${grandes.length} vídeos acima de 1 GB`, descricao: `${nomes}. A plataforma NÃO comprime nem reduz a qualidade: o vídeo é guardado exatamente como está. Mas o envio demora mais e o Instagram/Meta pode recusar o arquivo ou recomprimi-lo ao publicar. Se a qualidade for importante, confira o post depois de publicado.`, confirmar: 'Enviar mesmo assim' })
      if (!ok) lista = lista.filter((f) => !avisoDeVideoGrande(f.size))
    }
    if (!lista.length) return
    const novos = lista.map((f, i) => ({ chave: `${Date.now()}-${i}-${f.name}`, nome: f.name, pct: 0 }))
    setEnvios((a) => [...novos, ...a])
    // Um de cada vez: vídeos grandes disputam a mesma conexão.
    for (const [i, f] of lista.entries()) await enviarUm(f, novos[i].chave)
    router.refresh()
  }

  return (
    <section className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="O que você está enviando" className="flex flex-wrap items-center gap-2">
        <span className="text-muted">Este material é:</span>
        <span className="inline-flex rounded-lg bg-subtle p-0.5">
          {(['organico', 'anuncio'] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={tipo === t} onClick={() => setTipo(t)} className={`h-7 rounded-md px-2.5 text-xs font-medium max-md:min-h-9 ${tipo === t ? 'bg-surface text-ink ring-1 ring-line' : 'text-muted hover:text-ink'}`}>{ROTULO_TIPO_VIDEO[t]}</button>
          ))}
        </span>
      </div>
      <div
        onDragOver={(e) => { e.preventDefault(); setSobre(true) }}
        onDragLeave={() => setSobre(false)}
        onDrop={(e) => { e.preventDefault(); setSobre(false); if (e.dataTransfer.files.length) void tentarIniciar(e.dataTransfer.files) }}
        className={`flex flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-8 text-center text-muted ${sobre ? 'border-action bg-tint' : 'border-line-strong'} ${clienteId ? '' : 'opacity-60'}`}
      >
        <Upload className="h-4.5 w-4.5" aria-hidden />
        <p className="font-medium text-ink">{clienteId ? 'Arraste os vídeos aqui ou' : 'Escolha o cliente acima e arraste os vídeos aqui, ou'} <button type="button" onClick={() => (clienteId ? entrada.current?.click() : avisar({ erro: 'Escolha o cliente primeiro.' }))} className="font-medium text-link hover:underline">escolha no computador</button></p>
        <p className="text-xs">MP4 ou MOV, até 4 GB cada, sem compressão (acima de 1 GB a plataforma avisa antes). Vários de uma vez.</p>
        <input ref={entrada} type="file" multiple accept="video/mp4,video/quicktime,.mp4,.mov" hidden onChange={(e) => { if (e.target.files?.length) void tentarIniciar(e.target.files); e.target.value = '' }} />
      </div>
      {envios.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {envios.map((e) => (
            <li key={e.chave} className="flex min-h-10 items-center gap-3 px-3 py-2">
              {e.erro ? <CircleAlert className="shrink-0 text-bad" aria-hidden /> : e.pronto ? <CircleCheck className="shrink-0 text-ok" aria-hidden /> : <Upload className="shrink-0 text-faint" aria-hidden />}
              <span className="min-w-0 flex-1 truncate">{e.nome}</span>
              {e.erro ? <span className="max-w-[55%] truncate text-xs text-bad" title={e.erro}>{e.erro}</span> : (
                <span className="flex w-40 items-center gap-2"><Progress value={e.pct} label={`Enviando ${e.nome}`} /><span className="w-9 text-right text-xs tabular-nums text-faint">{e.pct}%</span></span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
