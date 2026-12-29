'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/componentes/ui/button'
import { interpolarTexto, numeroWhatsappFormulario, type CampoFormulario, type ConfigFormulario } from '@/dominio/formularios'
import type { RespostaParcial } from '@/servicos/formularios'
import { contatarParcialAcao, respostasParciaisAcao } from '@/acoes/config/formularios'
import s from './estudio.module.css'

const PADRAO = 'Olá {nome}! Vimos que você começou a preencher nosso formulário e não terminou. Posso te ajudar a concluir?'
const texto = (v: unknown) => typeof v === 'string' ? v.trim() : ''

/** Leads que começaram e não enviaram. A recuperação é por um clique (WhatsApp ou e-mail); não há envio automático. */
export function Incompletos({ id, campos, config }: { id: string; campos: CampoFormulario[]; config: ConfigFormulario }) {
  const [itens, setItens] = useState<RespostaParcial[]>([]), [carregando, setCarregando] = useState(true), [erro, setErro] = useState<string | null>(null), [atualizacao, setAtualizacao] = useState(0)
  useEffect(() => { let ativo = true; respostasParciaisAcao(id).then((r) => { if (ativo) { setItens(r.itens); setErro(r.erro ?? null); setCarregando(false) } }).catch(() => { if (ativo) { setErro('Não foi possível carregar os leads incompletos.'); setCarregando(false) } }); return () => { ativo = false } }, [id, atualizacao])
  const contatar = async (item: RespostaParcial, contatada: boolean) => { const r = await contatarParcialAcao(item.id, contatada); if (!r?.erro) setAtualizacao((v) => v + 1) }
  const achar = (item: RespostaParcial, tipo: string) => { const c = campos.find((x) => x.tipo === tipo && texto(item.respostas[x.key])); return c ? texto(item.respostas[c.key]) : '' }
  return <div>
    <div className={s.tituloSecao}><div><h2>Leads incompletos</h2><p className={s.ajuda}>{config.salvarPorEtapa ? `${itens.length} pessoas começaram e não enviaram.` : 'O recurso está desligado neste formulário. Ative em Opções → Leads incompletos para passar a guardar as respostas parciais.'}</p></div><Button variant="secondary" disabled={carregando} onClick={() => { setCarregando(true); setErro(null); setAtualizacao((v) => v + 1) }}>Atualizar</Button></div>
    {erro ? <p className={s.erro} role="alert">{erro}</p> : carregando ? <p role="status">Carregando…</p> : itens.map((r) => {
      const nome = achar(r, 'name') || texto(r.respostas.title), email = achar(r, 'email'), telefone = achar(r, 'phone')
      const numero = telefone ? numeroWhatsappFormulario(telefone) : null
      const mensagem = interpolarTexto(config.mensagemRecuperacao || PADRAO, campos, r.respostas)
      return <details className={s.resposta} key={r.id}>
        <summary><strong>{nome || email || telefone || 'Sem identificação'}</strong><span>{new Date(r.atualizadaEm).toLocaleString('pt-BR')} · parou na pergunta {r.etapa + 1}{r.contatadaEm ? ' · contatado' : ''}</span></summary>
        <dl>{campos.filter((c) => r.respostas[c.key] !== undefined).map((c) => <div key={c.key}><dt>{c.label}</dt><dd>{Array.isArray(r.respostas[c.key]) ? (r.respostas[c.key] as string[]).join(', ') : typeof r.respostas[c.key] === 'boolean' ? r.respostas[c.key] ? 'Sim' : 'Não' : String(r.respostas[c.key])}</dd></div>)}</dl>
        {!!Object.keys(r.origem).length && <p className={s.ajuda}>Origem: {Object.entries(r.origem).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>}
        <div className={s.botoes}>
          {numero && <Button asChild><a href={`https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer">Chamar no WhatsApp</a></Button>}
          {email && <Button variant="secondary" asChild><a href={`mailto:${email}?subject=${encodeURIComponent('Vimos que você não terminou')}&body=${encodeURIComponent(mensagem)}`}>Enviar e-mail</a></Button>}
          <Button variant="secondary" onClick={() => void contatar(r, !r.contatadaEm)}>{r.contatadaEm ? 'Desmarcar contato' : 'Marcar como contatado'}</Button>
        </div>
      </details>
    })}
    {!carregando && !erro && !itens.length && <p className={s.ajuda}>Nenhum lead incompleto agora.</p>}
  </div>
}
