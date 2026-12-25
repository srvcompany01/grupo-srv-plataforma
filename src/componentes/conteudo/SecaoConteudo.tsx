'use client'

import { ImagePlus, Trash2, TriangleAlert } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'
import { alterarFormatoAcao, removerMidiaAcao, salvarConteudoAcao } from '@/app/(app)/conteudo/acoes'
import { useConfirmar } from '@/componentes/ConfirmarProvider'
import { avisar } from '@/componentes/tarefas/avisar'
import { Campo } from '@/componentes/tarefas/tela/Campo'
import { Cartao, Etiqueta } from '@/componentes/ui/blocos'
import { dataLocal, horaLocal } from '@/dominio/agenda'
import { edicaoCriaNovaVersao, FORMATOS, ROTULO_APROVACAO, ROTULO_FORMATO } from '@/dominio/conteudo'
import { TIPOS_ACEITOS } from '@/dominio/midias'
import type { ConteudoDaTarefa, PublicacaoDoPost, VersaoDoPost } from '@/servicos/conteudo'
import { BlocoPublicacao, type ContaMeta } from './BlocoPublicacao'
import { enviarMidia } from './enviarMidia'
import { PreviaPost } from './PreviaPost'

const TOM_APROVACAO = { rascunho: 'neutro', aguardando: 'aviso', aprovado: 'ok', ajuste: 'erro' } as const

function Midias({ tarefaId, versao, editavel }: { tarefaId: string; versao: VersaoDoPost; editavel: boolean }) {
  const confirmar = useConfirmar()
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const [pendente, iniciar] = useTransition()
  const [progresso, setProgresso] = useState<number | null>(null)

  const enviar = async (arquivos: FileList | null) => {
    if (!arquivos?.length) return
    for (const arquivo of Array.from(arquivos)) {
      try {
        setProgresso(0)
        await enviarMidia(tarefaId, arquivo, setProgresso)
      } catch (e) {
        avisar({ erro: (e as Error).message })
      }
    }
    setProgresso(null)
    if (entrada.current) entrada.current.value = ''
    router.refresh()
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
        {versao.midias.map((m) => (
          <div key={m.id} className="group relative overflow-hidden rounded-lg border border-line bg-subtle">
            {m.tipo === 'imagem' ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL assinada do R2
              <img loading="lazy" decoding="async" src={m.url} alt={m.nome} className="aspect-square w-full object-cover" />
            ) : (
              <video src={m.url} controls className="aspect-square w-full bg-black object-cover" />
            )}
            <p className="truncate px-2 py-1 text-xs text-muted">{m.nome}</p>
            {editavel && (
              <button
                type="button"
                disabled={pendente}
                aria-label={`Remover ${m.nome}`}
                onClick={async () => {
                  if (!(await confirmar({ titulo: 'Remover esta mídia?', confirmar: 'Remover', perigo: true }))) return
                  iniciar(async () => {
                    if (avisar(await removerMidiaAcao(m.id), true)) router.refresh()
                  })
                }}
                className="absolute right-1 top-1 rounded-md bg-black/55 p-1.5 text-[#fff] opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
        {editavel && (
          <button type="button" onClick={() => entrada.current?.click()} disabled={progresso !== null} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong text-muted transition hover:bg-hover disabled:opacity-60">
            <ImagePlus size={18} aria-hidden="true" />
            {progresso === null ? 'Adicionar mídia' : `Enviando ${progresso}%`}
          </button>
        )}
      </div>
      {versao.midias.length === 0 && !editavel && <p className="text-xs text-faint">Nenhuma mídia nesta versão.</p>}
      <input ref={entrada} type="file" multiple accept={Object.keys(TIPOS_ACEITOS).join(',')} className="hidden" onChange={(e) => enviar(e.target.files)} />
    </div>
  )
}

/** Editor do post dentro da tarefa: ideia, objetivo, legenda, mídias e o histórico de versões. */
export function SecaoConteudo({ tarefaId, titulo, cliente, conteudo, podeEditar, publicacao, conta, hoje, hashtagsInstagram = [] }: { tarefaId: string; titulo: string; cliente: { nome: string | null; cor: string | null }; conteudo: ConteudoDaTarefa; podeEditar: boolean; publicacao?: PublicacaoDoPost | null; conta?: ContaMeta; hoje: string; hashtagsInstagram?: string[] }) {
  const router = useRouter()
  const atual = conteudo.versoes[0]
  const [ideia, setIdeia] = useState(atual.ideia)
  const [objetivo, setObjetivo] = useState(atual.objetivo)
  const [legenda, setLegenda] = useState(atual.legenda)
  const [pendente, iniciar] = useTransition()
  const congelada = edicaoCriaNovaVersao(conteudo.aprovacao)
  const alterado = ideia !== atual.ideia || objetivo !== atual.objetivo || legenda !== atual.legenda

  const salvar = () =>
    iniciar(async () => {
      const r = await salvarConteudoAcao(tarefaId, { ideia, objetivo, legenda })
      if (avisar(r, true)) router.refresh()
    })

  // O pedido fica na versão respondida, que pode já não ser a atual.
  const pedido = conteudo.aprovacao === 'ajuste' ? conteudo.versoes.find((v) => v.resposta?.decisao === 'ajuste')?.resposta?.comentario : null
  const legendaLonga = legenda.length > 2200
  const faltamNaLegenda = hashtagsInstagram.filter((h) => !legenda.toLowerCase().includes(h.toLowerCase()))
  const diaMes = (dia: string) => dia.split('-').reverse().slice(0, 2).join('/')
  const previsto = publicacao?.publicadoEm ? `Publicado em ${diaMes(dataLocal(publicacao.publicadoEm))} às ${horaLocal(publicacao.publicadoEm)}`
    : publicacao?.em ? `Previsto para ${diaMes(dataLocal(publicacao.em))} às ${horaLocal(publicacao.em)}`
    : publicacao?.dataPrevista ? `Previsto para ${diaMes(publicacao.dataPrevista)}` : null

  return (
    <Cartao
      titulo="Post e aprovação do cliente"
      acao={<span className="flex items-center gap-2"><span className="text-xs text-muted">Versão {conteudo.versaoAtual}</span><Etiqueta tom={TOM_APROVACAO[conteudo.aprovacao]}>{ROTULO_APROVACAO[conteudo.aprovacao]}</Etiqueta></span>}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-3">
          {pedido && <p role="note" className="rounded-lg bg-warn-bg px-3 py-2 text-warn"><strong>Pedido do cliente:</strong> {pedido}</p>}
          {congelada && (
            <p className="flex items-start gap-2 rounded-lg bg-warn-bg px-3 py-2 text-warn" role="note">
              <TriangleAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              O cliente já respondeu a esta versão. Ao salvar uma alteração, nasce a versão {conteudo.versaoAtual + 1} e o post volta a aguardar aprovação.
            </p>
          )}
          <Campo rotulo="Formato" className="sm:w-1/2">
            <select value={conteudo.formato} disabled={pendente || !podeEditar} onChange={(e) => iniciar(async () => { if (avisar(await alterarFormatoAcao(tarefaId, e.target.value), true)) router.refresh() })}>
              {FORMATOS.map((f) => <option key={f} value={f}>{ROTULO_FORMATO[f]}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Ideia"><textarea disabled={!podeEditar} value={ideia} onChange={(e) => setIdeia(e.target.value)} rows={2} /></Campo>
          <Campo rotulo="Objetivo"><textarea disabled={!podeEditar} value={objetivo} onChange={(e) => setObjetivo(e.target.value)} rows={2} /></Campo>
          <Campo
            rotulo="Legenda"
            dica={<><span className={legendaLonga ? 'text-bad' : ''}>{legenda.length.toLocaleString('pt-BR')} de 2.200 caracteres{legendaLonga && '. O Instagram corta acima disso'}</span>{hashtagsInstagram.length > 0 && <span className="block">Ao publicar no Instagram, as hashtags do cliente que ainda não estão na legenda entram sozinhas no fim: {hashtagsInstagram.join(' ')}</span>}</>}
          >
            <textarea disabled={!podeEditar} value={legenda} onChange={(e) => setLegenda(e.target.value)} rows={6} />
          </Campo>
          {podeEditar && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={pendente || !alterado} onClick={salvar} className="botao botao-primario">{pendente ? 'Salvando…' : congelada ? 'Salvar como nova versão' : 'Salvar'}</button>
              {alterado && <button type="button" className="botao botao-fantasma" onClick={() => { setIdeia(atual.ideia); setObjetivo(atual.objetivo); setLegenda(atual.legenda) }}>Descartar</button>}
            </div>
          )}

          <Campo solto rotulo={`Mídias da versão ${atual.numero}`} dica={atual.resposta && 'Esta versão já foi respondida; as mídias dela estão congeladas.'}>
            <Midias tarefaId={tarefaId} versao={atual} editavel={podeEditar && !atual.resposta} />
          </Campo>

          {publicacao && podeEditar && <BlocoPublicacao tarefaId={tarefaId} p={publicacao} conta={conta ?? null} formato={conteudo.formato} aprovacao={conteudo.aprovacao} hoje={hoje} />}

          {conteudo.versoes.some((v) => v.resposta || v.numero < conteudo.versaoAtual) && (
            <Campo solto rotulo="Histórico de versões">
              <ul className="flex flex-col">
                {conteudo.versoes.map((v) => (
                  <li key={v.id} className="border-b border-line py-2 last:border-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">Versão {v.numero}</span>
                      {v.resposta ? <><Etiqueta tom={v.resposta.decisao === 'aprovado' ? 'ok' : 'erro'}>{v.resposta.decisao === 'aprovado' ? 'Aprovada' : 'Ajuste pedido'}</Etiqueta><span className="text-muted">por {v.resposta.nome}</span></> : <span className="text-muted">sem resposta</span>}
                    </p>
                    {v.resposta?.comentario && <p className="mt-1 text-muted">“{v.resposta.comentario}”</p>}
                  </li>
                ))}
              </ul>
            </Campo>
          )}
        </div>
        <PreviaPost cliente={cliente} formato={ROTULO_FORMATO[conteudo.formato]} titulo={titulo} legenda={legenda} hashtags={faltamNaLegenda} midia={atual.midias[0]} previsto={previsto} />
      </div>
    </Cartao>
  )
}
