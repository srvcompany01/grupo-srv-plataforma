import { CalendarDays, ChartColumn, FileText, GanttChart, Hash, History, Images, Kanban, LayoutDashboard, List, Table2, type LucideIcon } from 'lucide-react'
import type { VisaoTarefas } from '@/dominio/filtros'

const ICONE: Record<VisaoTarefas | 'canal', LucideIcon> = {
  canal: Hash,
  lista: List,
  calendario: CalendarDays,
  kanban: Kanban,
  tabela: Table2,
  galeria: Images,
  cronograma: GanttChart,
  carga: ChartColumn,
  atividade: History,
  painel: LayoutDashboard,
  documentos: FileText,
}

/** Ícone de cada tipo de visualização: contorno fino, na cor do texto. */
export function IconeVisao({ visao, tamanho = 15, className }: { visao: VisaoTarefas | 'canal'; tamanho?: number; className?: string }) {
  const Icone = ICONE[visao]
  return <Icone size={tamanho} aria-hidden="true" className={className} />
}
