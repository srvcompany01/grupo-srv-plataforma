'use client'

import { CalendarDays, Copy, Kanban, List, LoaderCircle, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Tecla } from '@/componentes/app/pecas'
import { Avatar } from '@/componentes/Avatar'
import { Abas, Segmentado } from '@/componentes/ui/abas'
import { Cartao, Erro, Etiqueta, EtiquetaCliente, Indicador, LinhasCarregando, PilulaStatus, Prioridade, Progresso, SemPermissao, Vazio } from '@/componentes/ui/blocos'
import { Button } from '@/componentes/ui/button'
import { Checkbox } from '@/componentes/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/componentes/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/componentes/ui/dropdown-menu'
import { Input } from '@/componentes/ui/input'
import { Interruptor } from '@/componentes/ui/interruptor'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/componentes/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/componentes/ui/sheet'
import { Textarea } from '@/componentes/ui/textarea'

const CORES = [
  ['Ação', 'bg-action', '#d9246d', '#d9246d'], ['Fundo', 'bg-fundo', '#f8f8f9', '#101115'], ['Superfície', 'bg-surface', '#ffffff', '#17181d'],
  ['Linha', 'bg-line', '#e4e5ea', '#2b2d37'], ['Texto', 'bg-[var(--text)]', '#1c1d22', '#edeef2'], ['Texto de apoio', 'bg-muted', '#5d606b', '#a9adba'],
  ['Destaque suave', 'bg-tint', '#fce8f0', '#3a1827'], ['Sucesso', 'bg-ok', '#17704a', '#6fd3a5'], ['Atenção', 'bg-warn', '#8a5300', '#f2bd62'],
  ['Erro', 'bg-bad', '#b3261e', '#ff9a92'], ['Informação', 'bg-info', '#2455b8', '#9dbbff'],
] as const
const TIPOS = [
  ['text-2xl font-semibold', '24 / 32', 'Número de destaque'], ['text-xl font-semibold', '20 / 28', 'Título da tela'], ['text-lg font-semibold', '16 / 24', 'Título de seção'],
  ['text-base', '14 / 20', 'Texto de leitura'], ['text-sm', '13 / 18', 'Texto da interface'], ['text-xs text-muted', '12 / 16', 'Apoio e legendas (o menor tamanho)'],
] as const
const STATUS = [
  { nome: 'Pendente', cor: '#87909e', categoria: 'todo' }, { nome: 'Em progresso', cor: '#2455b8', categoria: 'in_progress' },
  { nome: 'Em aprovação', cor: '#b26a00', categoria: 'review' }, { nome: 'Publicado', cor: '#17704a', categoria: 'done' },
]
// Linhas só para mostrar as peças desta vitrine; nenhuma vem do banco.
const LINHAS = [
  { id: '1', titulo: 'Calendário editorial', cliente: 'Cliente A', cor: '#b45309', status: 1, prioridade: 'alta', prazo: '28/12', pessoa: 'Pessoa Um' },
  { id: '2', titulo: 'Roteiro do vídeo de bastidores', cliente: 'Cliente B', cor: '#2563eb', status: 0, prioridade: 'normal', prazo: '29/12', pessoa: 'Pessoa Dois' },
  { id: '3', titulo: 'Carrossel da promoção', cliente: 'Cliente C', cor: '#0f766e', status: 2, prioridade: 'urgente', prazo: '26/12', pessoa: 'Outra Pessoa' },
  { id: '4', titulo: 'Relatório mensal', cliente: 'Cliente D', cor: '#15803d', status: 3, prioridade: 'baixa', prazo: '23/12', pessoa: 'Pessoa Um' },
]

const Secao = ({ titulo, texto, children }: { titulo: string; texto?: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3">
    <div><h2 className="text-lg font-semibold">{titulo}</h2>{texto && <p className="max-w-2xl text-muted">{texto}</p>}</div>
    {children}
  </section>
)

function Campo({ rotulo, nota, erro, children }: { rotulo: string; nota?: string; erro?: boolean; children: (p: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      {children({ id, 'aria-describedby': nota ? `${id}-nota` : undefined, 'aria-invalid': erro || undefined })}
      {nota && <p id={`${id}-nota`} className={`text-xs ${erro ? 'text-bad' : 'text-faint'}`}>{nota}</p>}
    </div>
  )
}

/** Vitrine dos componentes de base. Mudar a peça muda todas as telas; confira nos dois temas. */
export function Demonstracao() {
  const [aba, setAba] = useState('lista')
  const [periodo, setPeriodo] = useState('semana')
  const [estado, setEstado] = useState('carregando')
  const [marcadas, setMarcadas] = useState<string[]>(['2'])
  const [avisar, setAvisar] = useState(true)
  const [janela, setJanela] = useState(false)
  const [gaveta, setGaveta] = useState(false)
  const todas = marcadas.length === LINHAS.length

  return (
    <div className="flex max-w-5xl flex-col gap-8 pb-10">
      <p className="max-w-2xl text-muted">Componentes compartilhados da plataforma. Todas as telas usam estes mesmos. Para ver o tema escuro, abra o perfil ou pressione <Tecla>Shift</Tecla> <Tecla>D</Tecla>.</p>

      <Secao titulo="Cores" texto="A barra de módulos usa o degradê #cb1a60, #a3174f e #5a1136. Cada cor mostra o valor no tema claro e no escuro.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          <div className="cs-faixa min-h-16 rounded-xl p-2.5"><p className="font-semibold">Barra</p><p className="text-xs">#cb1a60 → #5a1136</p></div>
          {CORES.map(([nome, classe, claro, escuro]) => (
            <div key={nome} className="flex min-w-0 items-center gap-2.5 rounded-xl border border-line bg-surface p-2.5">
              <span aria-hidden="true" className={`size-10 shrink-0 rounded-lg border border-line ${classe}`} />
              <div className="min-w-0"><p className="truncate font-medium">{nome}</p><p className="text-xs text-muted">{claro}</p><p className="text-xs text-faint">{escuro}</p></div>
            </div>
          ))}
        </div>
      </Secao>

      <Secao titulo="Tipografia" texto="Inter, com algarismos alinhados em tabelas e números.">
        <Cartao>
          <ul className="flex flex-col divide-y divide-line">
            {TIPOS.map(([classe, medida, uso]) => <li key={medida} className="flex flex-wrap items-baseline gap-x-4 py-2 first:pt-0 last:pb-0"><span className="w-16 shrink-0 text-xs tabular-nums text-faint">{medida}</span><span className={classe}>{uso}</span></li>)}
          </ul>
        </Cartao>
      </Secao>

      <Secao titulo="Botões e menus">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => toast('Este é o aviso que aparece depois de uma ação.')}><Plus aria-hidden="true" />Criar tarefa</Button>
          <Button variant="outline">Cancelar</Button><Button variant="ghost">Ver tudo</Button><Button variant="destructive"><Trash2 aria-hidden="true" />Excluir</Button>
          <Button disabled aria-busy="true"><LoaderCircle aria-hidden="true" className="animate-spin" />Salvando</Button>
          <Button variant="outline" disabled>Indisponível</Button><Button variant="outline" size="sm">Pequeno</Button>
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Mais ações" title="Mais ações" className="botao botao-fantasma botao-icone"><MoreHorizontal aria-hidden="true" /></DropdownMenuTrigger>
            <DropdownMenuContent><DropdownMenuItem><Pencil aria-hidden="true" />Editar</DropdownMenuItem><DropdownMenuItem><Copy aria-hidden="true" />Duplicar</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => setJanela(true)}><Trash2 aria-hidden="true" />Excluir</DropdownMenuItem></DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" onClick={() => setJanela(true)}>Abrir janela</Button><Button variant="outline" onClick={() => setGaveta(true)}>Abrir painel lateral</Button>
        </div>
      </Secao>

      <Secao titulo="Campos">
        <Cartao>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Campo rotulo="Nome">{(p) => <Input {...p} placeholder="Ex.: Campanha de verão" />}</Campo>
            <Campo rotulo="E-mail" erro nota="Informe um e-mail válido.">{(p) => <Input {...p} defaultValue="nome@exemplo" />}</Campo>
            <Campo rotulo="Status">{(p) => <Select defaultValue="Pendente"><SelectTrigger {...p}><SelectValue /></SelectTrigger><SelectContent>{STATUS.map((s) => <SelectItem key={s.nome} value={s.nome}>{s.nome}</SelectItem>)}</SelectContent></Select>}</Campo>
            <Campo rotulo="Descrição" nota="Aparece para a equipe.">{(p) => <Textarea {...p}/>}</Campo>
            <Campo rotulo="Buscar">{(p) => <span className="relative block"><Search size={14} aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" /><Input {...p} type="search" className="pl-8" placeholder="Buscar tarefa" /></span>}</Campo>
            <Campo rotulo="Desativado">{(p) => <Input {...p} disabled defaultValue="Somente leitura" />}</Campo>
          </div>
          <div className="mt-3 flex flex-wrap gap-5">
            <span className="inline-flex items-center gap-2"><Interruptor marcado={avisar} aoMudar={setAvisar} rotulo="Avisar o cliente" />Avisar o cliente</span>
            <label className="inline-flex cursor-pointer items-center gap-2"><Checkbox checked={!avisar} onCheckedChange={(v) => setAvisar(v !== true)} />Somente a equipe</label>
          </div>
        </Cartao>
      </Secao>

      <Secao titulo="Abas, seleção e etiquetas">
        <Abas rotulo="Visualizações" valor={aba} aoMudar={setAba} itens={[{ id: 'lista', nome: 'Lista', icone: List, contagem: LINHAS.length }, { id: 'kanban', nome: 'Kanban', icone: Kanban }, { id: 'calendario', nome: 'Calendário', icone: CalendarDays }]} />
        <Segmentado rotulo="Período" valor={periodo} aoMudar={setPeriodo} itens={[{ id: 'dia', nome: 'Dia' }, { id: 'semana', nome: 'Semana' }, { id: 'mes', nome: 'Mês' }]} />
        <Cartao>
          {marcadas.length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg bg-tint px-3 py-1.5 text-tint-ink">
              <span className="font-semibold">{marcadas.length} selecionada{marcadas.length > 1 ? 's' : ''}</span>
              <Button size="sm" variant="ghost" onClick={() => setMarcadas([])}>Limpar seleção</Button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left [&_td]:h-8 [&_td]:px-0 [&_td]:py-0 [&_th]:h-8 [&_th]:px-0 [&_th]:py-0">
              <thead className="text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="w-8"><Checkbox aria-label="Selecionar todas" checked={todas || (marcadas.length > 0 && 'indeterminate')} onCheckedChange={(v) => setMarcadas(v === true ? LINHAS.map((l) => l.id) : [])} /></th>
                  {['Tarefa', 'Cliente', 'Status', 'Prioridade', 'Vence', 'Responsável'].map((c) => <th key={c} className="font-medium">{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {LINHAS.map((l) => {
                  const marcada = marcadas.includes(l.id)
                  return (
                    <tr key={l.id} aria-selected={marcada} className={`border-b border-line last:border-0 ${marcada ? 'bg-tint/60' : 'hover:bg-hover'}`}>
                      <td><Checkbox aria-label={`Selecionar ${l.titulo}`} checked={marcada} onCheckedChange={(v) => setMarcadas((m) => (v === true ? [...m, l.id] : m.filter((x) => x !== l.id)))} /></td>
                      <td className="pr-3 font-medium">{l.titulo}</td><td className="pr-3"><EtiquetaCliente nome={l.cliente} cor={l.cor} /></td><td className="pr-3"><PilulaStatus {...STATUS[l.status]} /></td>
                      <td className="pr-3"><Prioridade nivel={l.prioridade} /></td><td className="pr-3 tabular-nums">{l.prazo}</td><td><Avatar nome={l.pessoa} tamanho="size-6" /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Cartao>
        <div className="flex flex-wrap items-center gap-2">
          {STATUS.map((s) => <PilulaStatus key={s.nome} {...s} />)}
          <Etiqueta tom="destaque">Conteúdo</Etiqueta><Etiqueta>em breve</Etiqueta><EtiquetaCliente nome="Cliente A" cor="#b45309" /><Avatar nome="Pessoa Um" tamanho="size-8 text-xs" />
        </div>
      </Secao>

      <Secao titulo="Cartões e indicadores">
        <div className="grid gap-2 sm:grid-cols-3">
          <Indicador rotulo="Alcance no mês" valor="48.200" variacao="12% acima do mês anterior" bom />
          <Indicador rotulo="Investimento" valor="R$ 3.150" variacao="4% acima do planejado" bom={false} />
          <Cartao titulo="Estratégia preenchida"><p className="mb-2 text-muted">60% de cinco blocos</p><Progresso valor={60} rotulo="Estratégia preenchida" /></Cartao>
        </div>
      </Secao>

      <Secao titulo="Estados" texto="Foco: use Tab para percorrer a tela e ver o contorno. Seleção: veja a tabela acima.">
        <Segmentado rotulo="Estado" valor={estado} aoMudar={setEstado} itens={[{ id: 'carregando', nome: 'Carregando' }, { id: 'vazio', nome: 'Vazio' }, { id: 'erro', nome: 'Erro' }, { id: 'permissao', nome: 'Sem permissão' }]} />
        <Cartao>
          {estado === 'carregando' ? <LinhasCarregando /> : estado === 'vazio' ? <Vazio titulo="Nenhuma tarefa aqui" texto="Crie a primeira tarefa desta lista." acao={<Button><Plus aria-hidden="true" />Criar tarefa</Button>} />
            : estado === 'erro' ? <Erro aoTentar={() => setEstado('carregando')} /> : <SemPermissao />}
        </Cartao>
      </Secao>

      <Dialog open={janela} onOpenChange={setJanela}>
        <DialogContent>
          <DialogHeader><DialogTitle>Excluir tarefa?</DialogTitle><DialogDescription>Esta janela é só uma demonstração: nada é excluído.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setJanela(false)}>Cancelar</Button><Button variant="destructive" onClick={() => setJanela(false)}>Excluir tarefa</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Sheet open={gaveta} onOpenChange={setGaveta}>
        <SheetContent>
          <SheetHeader><SheetTitle>Calendário editorial</SheetTitle><SheetDescription>Painel que abre ao lado, sem sair da tela.</SheetDescription></SheetHeader>
          <div className="flex flex-col gap-3 p-4"><PilulaStatus {...STATUS[1]} /><Campo rotulo="Comentário">{(p) => <Textarea {...p} placeholder="Escreva um comentário" />}</Campo></div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
