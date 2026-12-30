'use client'

import { Search, Trash2, Upload } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { escolherCapaUnsplashAcao, iniciarUploadCapaAcao, iniciarUploadLogoAcao, removerCapaAcao, salvarCapaEnviadaAcao, salvarLogoAcao } from '@/acoes/clientes/galeria'
import { avisar } from '@/componentes/tarefas/avisar'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { SearchInput } from '@/components/ui/field'
import { Card } from '@/components/ui/states'
import { cn } from '@/lib/cn'
import { validarCapa } from '@/dominio/clientes-galeria'

type Foto = { id: string; descricao: string; miniatura: string; url: string; credito: string; download: string }

/** Área de soltar uma imagem (mesmo desenho do FileDrop, mas entrega o arquivo para o envio). */
function Soltar({ rotulo, desligado, onArquivo }: { rotulo: string; desligado: boolean; onArquivo: (f: File) => void }) {
  const [sobre, setSobre] = useState(false)
  const pegar = (f?: File) => { if (f && !desligado) onArquivo(f) }
  return (
    <label onDragOver={(e) => { e.preventDefault(); setSobre(true) }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); pegar(e.dataTransfer.files[0]) }}
      className={cn('flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-muted hover:bg-hover focus-within:outline-2 focus-within:outline-action', sobre && 'border-action bg-tint', desligado && 'opacity-55')}>
      <Upload size={18} aria-hidden /><span className="font-medium text-ink">{rotulo}</span><span className="text-xs">Arraste para cá ou clique para escolher</span>
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={desligado} className="sr-only" onChange={(e) => { pegar(e.target.files?.[0]); e.target.value = '' }} />
    </label>
  )
}

export function CapaELogo({ clienteId, capa, credito, logo, podeGerir }: { clienteId: string; capa: string | null; credito: string | null; logo: string | null; podeGerir: boolean }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [fotos, setFotos] = useState<Foto[] | null>(null)
  const [erroBusca, setErroBusca] = useState<string | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [pendente, iniciar] = useTransition()

  const concluir = () => { setAberto(false); router.refresh() }

  const buscar = async () => {
    if (!busca.trim()) return
    setBuscando(true)
    setErroBusca(null)
    try {
      const resp = await fetch(`/api/unsplash?q=${encodeURIComponent(busca.trim())}`)
      const corpo = (await resp.json()) as { fotos?: Foto[]; erro?: string }
      if (!resp.ok) setErroBusca(corpo.erro ?? 'Não foi possível buscar imagens.')
      else setFotos(corpo.fotos ?? [])
    } catch {
      setErroBusca('Não foi possível buscar imagens.')
    } finally {
      setBuscando(false)
    }
  }

  const enviar = (tipo: 'capa' | 'logo', f: File) =>
    iniciar(async () => {
      const erro = validarCapa({ mime: f.type, tamanho: f.size })
      if (erro) return void avisar({ erro })
      const preparo = await (tipo === 'capa' ? iniciarUploadCapaAcao : iniciarUploadLogoAcao)(clienteId, f.type, f.size)
      if ('erro' in preparo) return void avisar({ erro: preparo.erro })
      const resp = await fetch(preparo.url, { method: 'PUT', headers: { 'Content-Type': f.type }, body: f })
      if (!resp.ok) return void avisar({ erro: 'Falha ao enviar a imagem.' })
      if (avisar(await (tipo === 'capa' ? salvarCapaEnviadaAcao(clienteId, preparo.chave) : salvarLogoAcao(clienteId, preparo.chave)), true)) concluir()
    })

  return (
    <Card title="Capa e logo">
      <p className="mb-2 text-muted">A capa aparece no cartão da galeria; o logo, no cartão e no topo desta página.</p>
      {capa ? (
        <figure className="mb-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- origem externa (Unsplash) ou URL assinada do R2 */}
          <img src={capa} alt="Capa atual" className="h-24 w-full rounded-lg object-cover" />
          {credito ? <figcaption className="text-xs text-faint">{credito}</figcaption> : null}
        </figure>
      ) : null}
      {podeGerir ? (
        <>
          <Soltar rotulo={capa ? 'Trocar capa' : 'Enviar capa'} desligado={pendente} onArquivo={(f) => enviar('capa', f)} />
          <div className="mt-2"><Soltar rotulo={logo ? 'Trocar logo' : 'Enviar logo'} desligado={pendente} onArquivo={(f) => enviar('logo', f)} /></div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" icon={Search} onClick={() => setAberto(true)}>Buscar capa no Unsplash</Button>
            {capa ? <Button size="sm" variant="ghost" icon={Trash2} disabled={pendente} onClick={() => iniciar(async () => { if (avisar(await removerCapaAcao(clienteId), true)) concluir() })}>Remover capa</Button> : null}
            {logo ? <Button size="sm" variant="ghost" icon={Trash2} disabled={pendente} onClick={() => iniciar(async () => { if (avisar(await salvarLogoAcao(clienteId, null), true)) concluir() })}>Remover logo</Button> : null}
          </div>
        </>
      ) : null}
      <Dialog open={aberto} onClose={() => setAberto(false)} title="Capa do cliente" variant="medium">
        <form onSubmit={(e) => { e.preventDefault(); void buscar() }} className="flex gap-2">
          <SearchInput aria-label="Buscar foto" placeholder="Buscar foto, ex.: clínica, restaurante…" className="min-w-0 flex-1" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <Button type="submit" variant="primary" loading={buscando} disabled={!busca.trim()}>Buscar</Button>
        </form>
        {erroBusca ? <p role="alert" className="mt-2 text-bad">{erroBusca}</p> : null}
        {fotos && fotos.length === 0 && !erroBusca ? <p className="mt-2 text-faint">Nenhuma foto encontrada. Tente outra palavra.</p> : null}
        {fotos?.length ? (
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {fotos.map((foto) => (
              <li key={foto.id}>
                <button type="button" disabled={pendente} onClick={() => iniciar(async () => { if (avisar(await escolherCapaUnsplashAcao(clienteId, { url: foto.url, credito: foto.credito, download: foto.download }), true)) concluir() })}
                  className="relative block aspect-[16/10] w-full overflow-hidden rounded-lg border border-line disabled:opacity-50">
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniatura externa do Unsplash */}
                  <img src={foto.miniatura} alt={foto.descricao} loading="lazy" className="size-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-2 py-1 text-left text-xs text-white">{foto.credito}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </Dialog>
    </Card>
  )
}
