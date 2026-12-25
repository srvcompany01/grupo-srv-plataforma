import {
  Bot, Briefcase, Building2, CalendarDays, ChartColumn, ChartLine, CheckSquare, Clapperboard, Coins, Database, Files, FolderKanban, FormInput, Funnel, Gauge,
  HardDrive, Home, Images, Inbox, LayoutGrid, MapPin, Megaphone, MessageSquare, Newspaper, Palette, PencilRuler, Plug, Presentation, Send, Settings,
  SlidersHorizontal, Sparkles, Target, Trophy, UserCog, Users, Video, Wallet, type LucideIcon,
} from 'lucide-react'
import type { IdModulo } from '@/dominio/modulos'

export const ICONE_MODULO: Record<IdModulo, LucideIcon> = { dia: Home, clientes: Building2, marketing: ChartLine, gestao: FolderKanban, config: Settings }

/** Ícone de cada tela (ids de `dominio/modulos.ts`), iguais aos da referência aprovada. */
export const ICONE_TELA: Record<string, LucideIcon> = {
  home: Home, tarefas: CheckSquare, chat: MessageSquare, agenda: CalendarDays, reunioes: Video, time: Users,
  clientes: Building2, 'clientes-trabalhados': Trophy, estrategia: Target, agendamentos: Send, 'caixa-de-entrada': Clapperboard, 'caixa-config': Inbox, redes: Images,
  anuncios: Megaphone, performance: Gauge, insights: ChartColumn, gmn: MapPin, biolytics: Bot, funis: Funnel,
  'painel-de-gestao': Presentation, projetos: Briefcase, financeiro: Wallet, documentos: Files, quadros: PencilRuler, blog: Newspaper,
  usuarios: UserCog, espacos: LayoutGrid, campos: SlidersHorizontal, formularios: FormInput, 'campos-clientes': Database, integracoes: Plug,
  armazenamento: HardDrive, custos: Coins, personalizacao: Palette, design: Sparkles,
}
