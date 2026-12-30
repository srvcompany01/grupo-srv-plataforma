'use client'

import { Download, ExternalLink, FileText, MessageCircle } from 'lucide-react'
import { useState, useTransition } from 'react'
import { gerarRelatorioAcao } from '@/acoes/clientes/relatorio'
import { CopiarTexto } from '@/componentes/CopiarTexto'
import { avisar } from '@/componentes/tarefas/avisar'
import { Button } from '@/components/ui/button'
import { Checkbox, Input, Select } from '@/components/ui/field'

const link = 'inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink hover:bg-hover max-md:min-h-10'
const rotulo = 'flex flex-col gap-1 text-xs font-medium text-muted'

const dia = (d: Date) => d.toISOString().slice(0, 10)
const menos = (hoje: string, n: number) => dia(new Date(Date.parse(`${hoje}T12:00:00Z`) - n * 86_400_000))

/** Hoje, períodos prontos até ontem ou personalizado. */
function periodo(tipo: string, hoje: string): { de: string; ate: string } {
  const [a, m] = hoje.split('-').map(Number)
  if (tipo === 'hoje') return { de: hoje, ate: hoje }
  if (tipo === '7') return { de: menos(hoje, 7), ate: menos(hoje, 1) }
  if (tipo === '30') return { de: menos(hoje, 30), ate: menos(hoje, 1) }
  if (tipo === 'mes-passado') return { de: dia(new Date(Date.UTC(a, m - 2, 1))), ate: dia(new Date(Date.UTC(a, m - 1, 0))) }
  const inicio = `${hoje.slice(0, 7)}-01`
  return { de: inicio, ate: menos(hoje, 1) < inicio ? hoje : menos(hoje, 1) }
}

/** Gera o relatório do cliente e entrega o link, o texto e o botão do WhatsApp (com o número do cadastro). */
export function EnviarRelatorio({ clienteId, hoje }: { clienteId: string; hoje: string; temWhatsapp?: boolean }) {
  const [tipo, setTipo] = useState('30')
  const [de, setDe] = useState(menos(hoje, 30))
  const [ate, setAte] = useState(menos(hoje, 1))
  const [investimento, setInvestimento] = useState(true)
  const [pronto, setPronto] = useState<{ url: string; texto: string; whatsapp: string | null; avisos: string[] } | null>(null)
  const [pendente, iniciar] = useTransition()
  const escolher = (t: string) => {
    setTipo(t)
    if (t !== 'personalizado') {
      const p = periodo(t, hoje)
      setDe(p.de)
      setAte(p.ate)
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className={`${rotulo} w-44`}>
          <span>Período</span>
          <Select value={tipo} onChange={(e) => escolher(e.target.value)}>
            <option value="hoje">Hoje</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="este-mes">Este mês</option>
            <option value="mes-passado">Mês passado</option>
            <option value="personalizado">Personalizado</option>
          </Select>
        </label>
        {tipo === 'personalizado' && (
          <>
            <label className={rotulo}><span>De</span><Input type="date" className="!w-40" value={de} max={ate} onChange={(e) => setDe(e.target.value)} /></label>
            <label className={rotulo}><span>Até</span><Input type="date" className="!w-40" value={ate} min={de} max={hoje} onChange={(e) => setAte(e.target.value)} /></label>
          </>
        )}
        <span className="flex h-8 items-center max-md:h-10"><Checkbox label="Mostrar investimento" checked={investimento} onChange={setInvestimento} /></span>
        <Button variant="primary" icon={FileText} disabled={pendente} onClick={() => iniciar(async () => {
          const r = await gerarRelatorioAcao(clienteId, de, ate, investimento)
          if ('erro' in r) avisar(r)
          else setPronto(r)
        })}>{pendente ? 'Gerando…' : 'Gerar relatório'}</Button>
      </div>
      {pronto && (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-subtle p-3">
          <div className="flex flex-wrap gap-2">
            {pronto.whatsapp && <a href={pronto.whatsapp} target="_blank" rel="noreferrer" className={link}><MessageCircle size={15} aria-hidden /> Enviar no WhatsApp do cliente</a>}
            {!pronto.whatsapp && <a href={`https://wa.me/?text=${encodeURIComponent(pronto.texto)}`} target="_blank" rel="noreferrer" className={link}><MessageCircle size={15} aria-hidden /> Abrir WhatsApp e escolher o contato</a>}
            <a href={pronto.url} target="_blank" rel="noreferrer" className={link}><ExternalLink size={15} aria-hidden /> Ver relatório</a>
            <a href={`${pronto.url}?imprimir=1`} target="_blank" rel="noreferrer" className={link}><Download size={15} aria-hidden /> Baixar PDF</a>
            <CopiarTexto texto={pronto.texto} rotulo="Copiar texto" />
          </div>
          {pronto.avisos.length > 0 && (
            <div className="rounded-lg bg-warn-bg p-2 text-xs text-warn">
              <p className="font-semibold">Só para a equipe (o cliente não vê):</p>
              <ul className="list-disc pl-5">{pronto.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
          )}
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-surface p-2 font-sans text-xs text-muted">{pronto.texto}</pre>
        </div>
      )}
    </div>
  )
}
