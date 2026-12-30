'use client'

// Barra da Performance: mês, enviar ao cliente e exportar.
import { Download, ExternalLink, FileText, MessageCircle, Send } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { gerarRelatorioAcao } from '@/acoes/clientes/relatorio'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Checkbox, Field, Input, Select } from '@/components/ui/field'
import { CopiarTexto } from '@/componentes/CopiarTexto'
import { avisar } from '@/componentes/tarefas/avisar'
import { rotuloMesLongo } from '@/dominio/performance'

const LINK = 'inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 font-medium hover:bg-hover'
const dia = (d: Date) => d.toISOString().slice(0, 10)
const menos = (hoje: string, n: number) => dia(new Date(Date.parse(`${hoje}T12:00:00Z`) - n * 86_400_000))

export function SeletorMes({ mes, hoje, ocultos }: { mes: string; hoje: string; ocultos: Record<string, string> }) {
  const router = useRouter()
  const [a, m] = hoje.split('-').map(Number)
  const meses = Array.from({ length: 24 }, (_, i) => dia(new Date(Date.UTC(a, m - 1 - i, 1))).slice(0, 7))
  if (!meses.includes(mes)) meses.push(mes)
  return (
    <Select aria-label="Mês" value={mes} onChange={(e) => router.push(`/performance?${new URLSearchParams({ ...ocultos, mes: e.target.value })}`)} className="!w-44">
      {meses.map((x) => <option key={x} value={x}>{rotuloMesLongo(x)}</option>)}
    </Select>
  )
}

/** Hoje, períodos prontos até ontem ou personalizado. */
function datas(tipo: string, hoje: string): { de: string; ate: string } {
  const [a, m] = hoje.split('-').map(Number)
  if (tipo === 'hoje') return { de: hoje, ate: hoje }
  if (tipo === '7') return { de: menos(hoje, 7), ate: menos(hoje, 1) }
  if (tipo === '30') return { de: menos(hoje, 30), ate: menos(hoje, 1) }
  if (tipo === 'mes-passado') return { de: dia(new Date(Date.UTC(a, m - 2, 1))), ate: dia(new Date(Date.UTC(a, m - 1, 0))) }
  const inicio = `${hoje.slice(0, 7)}-01`
  return { de: inicio, ate: menos(hoje, 1) < inicio ? hoje : menos(hoje, 1) }
}

/** Gera o relatório do cliente e entrega o link, o texto, o PDF e o botão do WhatsApp. */
export function EnviarAoCliente({ clienteId, nome, hoje }: { clienteId: string; nome: string; hoje: string }) {
  const [aberto, setAberto] = useState(false)
  const [tipo, setTipo] = useState('30')
  const [de, setDe] = useState(menos(hoje, 30))
  const [ate, setAte] = useState(menos(hoje, 1))
  const [investimento, setInvestimento] = useState(true)
  const [pronto, setPronto] = useState<{ url: string; texto: string; whatsapp: string | null; avisos: string[] } | null>(null)
  const [pendente, iniciar] = useTransition()
  const escolher = (t: string) => {
    setTipo(t)
    if (t !== 'personalizado') { const p = datas(t, hoje); setDe(p.de); setAte(p.ate) }
  }
  const gerar = () => iniciar(async () => {
    const r = await gerarRelatorioAcao(clienteId, de, ate, investimento)
    if ('erro' in r) avisar(r)
    else setPronto(r)
  })
  return (
    <>
      <Button icon={Send} onClick={() => setAberto(true)}>Enviar ao cliente</Button>
      <Dialog open={aberto} onClose={() => setAberto(false)} title={`Enviar relatório · ${nome}`} footer={<Button variant="primary" icon={FileText} disabled={pendente} onClick={gerar}>{pendente ? 'Gerando…' : 'Gerar relatório'}</Button>}>
        <div className="flex flex-col gap-3">
          <Field label="Período">{(p) => (
            <Select {...p} value={tipo} onChange={(e) => escolher(e.target.value)}>
              <option value="hoje">Hoje</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="este-mes">Este mês</option><option value="mes-passado">Mês passado</option><option value="personalizado">Personalizado</option>
            </Select>
          )}</Field>
          {tipo === 'personalizado' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="De">{(p) => <Input {...p} type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} />}</Field>
              <Field label="Até">{(p) => <Input {...p} type="date" value={ate} min={de} max={hoje} onChange={(e) => setAte(e.target.value)} />}</Field>
            </div>
          )}
          <Checkbox label="Mostrar investimento" checked={investimento} onChange={setInvestimento} />
          {pronto && (
            <div className="flex flex-col gap-2 rounded-lg border border-line bg-subtle p-3">
              <div className="flex flex-wrap gap-2">
                <a href={pronto.whatsapp ?? `https://wa.me/?text=${encodeURIComponent(pronto.texto)}`} target="_blank" rel="noreferrer" className={LINK}><MessageCircle size={15} aria-hidden />{pronto.whatsapp ? 'Enviar no WhatsApp do cliente' : 'Abrir WhatsApp e escolher o contato'}</a>
                <a href={pronto.url} target="_blank" rel="noreferrer" className={LINK}><ExternalLink size={15} aria-hidden />Ver relatório</a>
                <a href={`${pronto.url}?imprimir=1`} target="_blank" rel="noreferrer" className={LINK}><Download size={15} aria-hidden />Baixar PDF</a>
                <CopiarTexto texto={pronto.texto} rotulo="Copiar texto" />
              </div>
              {pronto.avisos.length > 0 && (
                <div className="rounded-lg bg-warn-bg p-2 text-xs text-warn">
                  <p className="font-semibold">Só para a equipe (o cliente não vê):</p>
                  <ul className="list-disc pl-5">{pronto.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
                </div>
              )}
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-surface p-2 font-sans text-xs text-muted">{pronto.texto}</pre>
            </div>
          )}
        </div>
      </Dialog>
    </>
  )
}

export function Exportar({ href, rotulo, nota }: { href: string; rotulo: string; nota: string }) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <Button icon={Download} onClick={() => setAberto(true)}>Exportar</Button>
      <Dialog open={aberto} onClose={() => setAberto(false)} title="Exportar performance">
        <div className="flex flex-col gap-3">
          <a href={href} onClick={() => setAberto(false)} className={LINK}><Download size={15} aria-hidden />{rotulo}</a>
          <p className="text-xs text-muted">{nota}</p>
        </div>
      </Dialog>
    </>
  )
}
