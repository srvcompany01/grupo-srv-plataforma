'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, EmptyState } from '@/components/ui/states'
import { ajuda, linkBotao } from './pecas'
import { interpolarTexto, numeroWhatsappFormulario, type CampoFormulario, type ConfigFormulario } from '@/dominio/formularios'
import type { RespostaParcial } from '@/servicos/formularios'
import { contatarParcialAcao, respostasParciaisAcao } from '@/acoes/config/formularios'

const PADRAO = 'Olá {nome}! Vimos que você começou a preencher nosso formulário e não terminou. Posso te ajudar a concluir?'
const texto = (v: unknown) => typeof v === 'string' ? v.trim() : ''

/** Leads que começaram e não enviaram. A recuperação é por um clique (WhatsApp ou e-mail); não há envio automático. */
export function Incompletos({ id, campos, config }: { id: string; campos: CampoFormulario[]; config: ConfigFormulario }) {
  const [itens, setItens] = useState<RespostaParcial[]>([]), [carregando, setCarregando] = useState(true), [erro, setErro] = useState<string | null>(null), [atualizacao, setAtualizacao] = useState(0)
  useEffect(() => { let ativo = true; respostasParciaisAcao(id).then((r) => { if (ativo) { setItens(r.itens); setErro(r.erro ?? null); setCarregando(false) } }).catch(() => { if (ativo) { setErro('Não foi possível carregar os leads incompletos.'); setCarregando(false) } }); return () => { ativo = false } }, [id, atualizacao])
  const contatar = async (item: RespostaParcial, contatada: boolean) => { const r = await contatarParcialAcao(item.id, contatada); if (!r?.erro) setAtualizacao((v) => v + 1) }
  const achar = (item: RespostaParcial, tipo: string) => { const c = campos.find((x) => x.tipo === tipo && texto(item.respostas[x.key])); return c ? texto(item.respostas[c.key]) : '' }
  return <Card title="Leads incompletos"><div className="flex flex-col gap-2">
    <div className="flex items-center justify-between gap-2"><div><p className={ajuda}>{config.salvarPorEtapa ? `${itens.length} pessoas começaram e não enviaram.` : 'O recurso está desligado neste formulário. Ative em Opções → Leads incompletos para passar a guardar as respostas parciais.'}</p></div><Button variant="secondary" disabled={carregando} onClick={() => { setCarregando(true); setErro(null); setAtualizacao((v) => v + 1) }}>Atualizar</Button></div>
    {erro ? <p className="text-xs text-bad" role="alert">{erro}</p> : carregando ? <p role="status">Carregando…</p> : itens.map((r) => {
      const nome = achar(r, 'name') || texto(r.respostas.title), email = achar(r, 'email'), telefone = achar(r, 'phone')
      const numero = telefone ? numeroWhatsappFormulario(telefone) : null
      const mensagem = interpolarTexto(config.mensagemRecuperacao || PADRAO, campos, r.respostas)
      return <details className="rounded-lg border border-line p-3 [&_dd]:[overflow-wrap:anywhere] [&_dl]:my-3 [&_dl]:grid [&_dl]:gap-3 [&_dl]:sm:grid-cols-2 [&_dt]:text-xs [&_dt]:text-faint [&_summary]:flex [&_summary]:cursor-pointer [&_summary]:flex-wrap [&_summary]:justify-between [&_summary]:gap-2" key={r.id}>
        <summary><strong>{nome || email || telefone || 'Sem identificação'}</strong><span>{new Date(r.atualizadaEm).toLocaleString('pt-BR')} · parou na pergunta {r.etapa + 1}{r.contatadaEm ? ' · contatado' : ''}</span></summary>
        <dl>{campos.filter((c) => r.respostas[c.key] !== undefined).map((c) => <div key={c.key}><dt>{c.label}</dt><dd>{Array.isArray(r.respostas[c.key]) ? (r.respostas[c.key] as string[]).join(', ') : typeof r.respostas[c.key] === 'boolean' ? r.respostas[c.key] ? 'Sim' : 'Não' : String(r.respostas[c.key])}</dd></div>)}</dl>
        {!!Object.keys(r.origem).length && <p className={ajuda}>Origem: {Object.entries(r.origem).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {numero && <a className={linkBotao} href={`https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer">Chamar no WhatsApp</a>}
          {email && <a className={linkBotao} href={`mailto:${email}?subject=${encodeURIComponent('Vimos que você não terminou')}&body=${encodeURIComponent(mensagem)}`}>Enviar e-mail</a>}
          <Button variant="secondary" onClick={() => void contatar(r, !r.contatadaEm)}>{r.contatadaEm ? 'Desmarcar contato' : 'Marcar como contatado'}</Button>
        </div>
      </details>
    })}
    {!carregando && !erro && !itens.length && <EmptyState title="Nenhum lead incompleto agora" text="Quem começar e não enviar aparece aqui." />}
  </div></Card>
}
