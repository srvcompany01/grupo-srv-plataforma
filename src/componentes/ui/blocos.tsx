import { CircleAlert, CircleCheck, CircleDashed, CircleDot, CircleEllipsis, CircleX, Flag, Inbox, Lock, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * Blocos comuns das telas, com as medidas da referência aprovada (components/ui e components/blocks).
 * Botões, campos, menus, janelas e abas ficam nos arquivos ao lado, com o desenho em base.css.
 */

const juntar = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export type Tom = 'neutro' | 'ok' | 'aviso' | 'erro' | 'info' | 'destaque'
const TONS: Record<Tom, string> = {
  neutro: 'bg-subtle text-muted', ok: 'bg-ok-bg text-ok', aviso: 'bg-warn-bg text-warn',
  erro: 'bg-bad-bg text-bad', info: 'bg-info-bg text-info', destaque: 'bg-tint text-tint-ink',
}
const CAIXA = 'inline-flex h-5 max-w-full items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-xs font-medium'

export function Etiqueta({ tom = 'neutro', icone: Icone, children, className }: { tom?: Tom; icone?: LucideIcon; children: ReactNode; className?: string }) {
  return <span className={juntar(CAIXA, TONS[tom], className)}>{Icone && <Icone size={12} aria-hidden="true" className="shrink-0" />}{children}</span>
}

const ICONE_CATEGORIA: Record<string, LucideIcon> = { todo: CircleDashed, in_progress: CircleDot, review: CircleEllipsis, done: CircleCheck, cancelled: CircleX, canceled: CircleX }

/** Status de tarefa. O nome e a cor são os cadastrados na lista; a cor vira fundo suave e texto legível nos dois temas. */
export function PilulaStatus({ nome, cor, categoria }: { nome: string; cor: string; categoria: string }) {
  // As categorias do banco não separam "em aprovação" de "em andamento": o nome decide só o ícone.
  const Icone = ICONE_CATEGORIA[categoria === 'in_progress' && /aprov|revis/i.test(nome) ? 'review' : categoria] ?? CircleDashed
  return (
    <span className={CAIXA} title={nome} style={{ background: `color-mix(in srgb, ${cor} 14%, var(--bg))`, color: `color-mix(in srgb, ${cor} 55%, var(--text))` }}>
      <Icone size={12} aria-hidden="true" className="shrink-0" /><span className="truncate">{nome}</span>
    </span>
  )
}

const PRIORIDADES: Record<string, { nome: string; cor: string }> = {
  urgente: { nome: 'Urgente', cor: 'text-bad' }, alta: { nome: 'Alta', cor: 'text-warn' }, normal: { nome: 'Normal', cor: 'text-info' }, baixa: { nome: 'Baixa', cor: 'text-faint' },
}

export function Prioridade({ nivel }: { nivel: string }) {
  const p = PRIORIDADES[nivel]
  return p ? <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-muted"><Flag size={13} aria-hidden="true" className={`shrink-0 ${p.cor}`} />{p.nome}</span> : null
}

export function EtiquetaCliente({ nome, cor, className }: { nome: string; cor?: string | null; className?: string }) {
  return (
    <span className={juntar('inline-flex h-5 min-w-0 max-w-full items-center gap-1.5 whitespace-nowrap rounded-md border border-line px-1.5 text-xs text-ink', className)} title={nome}>
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: cor || 'var(--primary)' }} /><span className="truncate">{nome}</span>
    </span>
  )
}

export function Progresso({ valor, rotulo }: { valor: number; rotulo: string }) {
  const v = Math.min(100, Math.max(0, valor))
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
      <div className="h-full rounded-full bg-action" style={{ width: `${v}%` }} />
    </div>
  )
}

/** Cartão branco de contorno fino. Com título, ganha o cabeçalho de 40px. */
export function Cartao({ titulo, acao, children, className, semRecuo }: { titulo?: ReactNode; acao?: ReactNode; children: ReactNode; className?: string; /** Tabelas e listas que encostam na borda. */ semRecuo?: boolean }) {
  return (
    <section className={juntar('min-w-0 rounded-xl border border-line bg-surface', className)}>
      {titulo && <header className="flex min-h-10 items-center gap-2 border-b border-line px-3"><h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{titulo}</h2>{acao}</header>}
      <div className={semRecuo ? undefined : 'p-3'}>{children}</div>
    </section>
  )
}

/** Número com rótulo. `bom` só existe quando dá para dizer se a variação é boa ou ruim. */
export function Indicador({ rotulo, valor, variacao, bom }: { rotulo: string; valor: ReactNode; variacao?: ReactNode; bom?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-3">
      <div className="text-xs text-muted">{rotulo}</div>
      <div className="text-2xl font-semibold tabular-nums">{valor}</div>
      {variacao && <div className={juntar('text-xs font-medium', bom === undefined ? 'text-muted' : bom ? 'text-ok' : 'text-bad')}>{variacao}</div>}
    </div>
  )
}

/** Parte da página sem caixa em volta: título, explicação e botões numa linha; os cartões e tabelas vêm soltos embaixo. */
export function Secao({ titulo, descricao, acoes, children }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">{titulo}</h2>{descricao && <p className="text-xs text-muted">{descricao}</p>}</div>
        {acoes}
      </div>
      {children}
    </section>
  )
}

/** Tabela de leitura: contorno fino, cabeçalho de 36px e linhas de 40px. `forte` = linha de total. */
export function Tabela({ rotulo, colunas, linhas }: { rotulo: string; colunas: (string | { nome: string; direita: true })[]; linhas: { id: string; celulas: ReactNode[]; forte?: boolean }[] }) {
  const direita = (i: number) => typeof colunas[i] === 'object'
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-max border-collapse text-left" aria-label={rotulo}>
        <thead><tr className="border-b border-line text-xs text-muted">{colunas.map((c, i) => <th key={i} scope="col" className={juntar('h-9 px-3 font-medium', direita(i) && 'text-right')}>{typeof c === 'object' ? c.nome : c}</th>)}</tr></thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.id} className={juntar('border-b border-line last:border-0 hover:bg-hover', l.forte && 'bg-subtle font-semibold')}>
              {l.celulas.map((c, i) => <td key={i} className={juntar('h-10 px-3 py-1', direita(i) && 'text-right tabular-nums')}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Estado({ icone: Icone, titulo, texto, acao, erro }: { icone: LucideIcon; titulo: string; texto?: ReactNode; acao?: ReactNode; erro?: boolean }) {
  return (
    <div role={erro ? 'alert' : undefined} className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
      <span className={juntar('mb-1 flex size-10 items-center justify-center rounded-full', erro ? 'bg-bad-bg text-bad' : 'bg-subtle text-muted')}><Icone size={18} aria-hidden="true" /></span>
      <p className="text-base font-semibold">{titulo}</p>
      {texto && <p className="max-w-sm text-muted">{texto}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  )
}

export const Vazio = ({ icone = Inbox, ...resto }: { titulo: string; texto?: ReactNode; acao?: ReactNode; icone?: LucideIcon }) => <Estado icone={icone} {...resto} />
export const Erro = ({ titulo = 'Não foi possível carregar', texto = 'Confira sua conexão e tente de novo.', aoTentar }: { titulo?: string; texto?: ReactNode; aoTentar?: () => void }) => (
  <Estado erro icone={CircleAlert} titulo={titulo} texto={texto} acao={aoTentar && <button type="button" className="botao" onClick={aoTentar}>Tentar de novo</button>} />
)
export const SemPermissao = ({ texto = 'Peça acesso a um administrador.', acao }: { texto?: string; acao?: ReactNode }) => <Estado icone={Lock} titulo="Você não tem permissão para ver isto" texto={texto} acao={acao} />

export function LinhasCarregando({ linhas = 4 }: { linhas?: number }) {
  return (
    <div role="status" aria-label="Carregando" className="flex flex-col gap-3 p-3">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="skeleton size-4" /><span className="skeleton h-3 flex-1" style={{ maxWidth: `${70 - (i % 3) * 14}%` }} /><span className="skeleton h-3 w-16" />
        </div>
      ))}
    </div>
  )
}
