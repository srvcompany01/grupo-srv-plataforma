import {
  Bot, Briefcase, Building2, CalendarDays, ChartColumn, ChartLine, CheckSquare, Clapperboard, Database, FileText, Files,
  FolderKanban, FormInput, Funnel, Gauge, Globe, HardDrive, Home, IdCard, Images, LayoutGrid, ListChecks, ListTodo,
  MapPin, Megaphone, MessageSquare, Newspaper, Palette, PencilRuler, PenLine, Plug, Presentation, Send,
  Settings, SlidersHorizontal, Sparkles, Target, Trophy, UserCog, Users, Video, Wallet, Workflow, Inbox, Coins,
  AtSign, CheckCheck, Reply, UserRoundCheck, FolderOpen, type LucideIcon,
} from "lucide-react";

export type ModuleId = "dia" | "clientes" | "marketing" | "gestao" | "documentos" | "config";

export interface Module { id: ModuleId; name: string; icon: LucideIcon }

export interface Screen {
  n: number;
  id: string;
  name: string;
  module: ModuleId;
  icon: LucideIcon;
  stage: 1 | 2 | 3;
  summary: string;
  adminOnly?: boolean;
}

export const MODULES: Module[] = [
  { id: "dia", name: "Dia a dia", icon: Home },
  { id: "clientes", name: "Clientes e conteúdo", icon: Building2 },
  { id: "marketing", name: "Marketing e resultados", icon: ChartLine },
  { id: "gestao", name: "Gestão e criação", icon: FolderKanban },
  { id: "documentos", name: "Documentos", icon: Files },
  { id: "config", name: "Configurações", icon: Settings },
];

type Row = [number, string, string, LucideIcon, string, (1 | 2 | 3)?];
const group = (module: ModuleId, rows: Row[]): Screen[] =>
  rows.map(([n, id, name, icon, summary, stage]) => ({ n, id, name, module, icon, summary, stage: stage ?? 3 }));

export const SCREENS: Screen[] = [
  ...group("dia", [
    [52, "entrada", "Entrada", Sparkles, "Perguntar à Emma, retomar conversas e criar tarefas, listas e documentos.", 1],
    [1, "home", "Home", Home, "Prioridades, agenda de hoje, resultado do mês e clientes que precisam de atenção.", 2],
    [2, "minhas-tarefas", "Minhas tarefas", CheckSquare, "Em atraso, hoje, próximos 7 dias, depois e sem vencimento."],
    [3, "espaco", "Espaço", LayoutGrid, "Tarefas, pastas, listas e membros do espaço."],
    [51, "pasta", "Pasta", FolderOpen, "Visão geral das listas de uma pasta."],
    [4, "lista", "Lista", ListTodo, "Lista, kanban, calendário, tabela, galeria, linha do tempo, carga, atividade, painel e documentos.", 2],
    [5, "tarefa", "Tarefa", ListChecks, "Janela e página da tarefa, com subtarefas, comentários e aprovação do post.", 2],
    [6, "chat", "Chat", MessageSquare, "Canais, conversas diretas, tópicos e menções."],
    [7, "agenda", "Agenda", CalendarDays, "Dia, semana, mês, categorias, tags e Google Agenda."],
    [8, "reunioes", "Reuniões", Video, "Gravação e ata feita por IA."],
    [9, "time", "Time", Users, "Quem está ativo, status de cada pessoa e tempo ativo."],
    [45, "caixa-de-entrada", "Caixa de entrada", Inbox, "Avisos para você."],
    [46, "respostas", "Respostas", Reply, "Respostas nos seus tópicos."],
    [47, "comentarios-atribuidos", "Comentários atribuídos", UserRoundCheck, "Comentários para você resolver."],
    [48, "atividade-do-chat", "Atividade do chat", AtSign, "Menções e reações."],
    [49, "rascunhos", "Rascunhos e enviadas", Send, "Mensagens em rascunho e enviadas."],
    [50, "todas-as-tarefas", "Todas as tarefas", CheckCheck, "Tarefas de todos os espaços."],
  ]),
  ...group("clientes", [
    [10, "clientes", "Clientes", Building2, "Galeria de cartões com o botão “trabalhei hoje”."],
    [11, "pagina-do-cliente", "Página do cliente", IdCard, "Visão geral, tarefas, posts, arquivos, estratégia, acessos, hashtags, relatório e cadastro.", 2],
    [12, "clientes-trabalhados", "Clientes trabalhados", Trophy, "Ranking de dias trabalhados por cliente."],
    [13, "estrategia", "Estratégia", Target, "Público, jornada, posicionamento, receita e SWOT, com percentual preenchido."],
    [14, "agendamentos", "Agendamentos", Send, "Agendados, aguardando o cliente, pedindo atenção, publicados e análise do post."],
    [15, "caixa-de-videos", "Caixa de entrada de vídeos", Clapperboard, "Upload, Google Drive, destino do vídeo e transcrição."],
    [16, "configuracoes-da-caixa", "Configurações da caixa de entrada", Inbox, "Regras da caixa de entrada de vídeos."],
    [17, "redes-sociais", "Redes sociais", Images, "Panorama geral das redes."],
    [18, "rede", "Página de cada rede", Globe, "Instagram, Google Meu Negócio e Blog ativos; as demais em breve."],
  ]),
  ...group("marketing", [
    [19, "anuncios", "Anúncios", Megaphone, "Visão geral, campanhas, criativos e aprovações, com Meta e Google Ads."],
    [20, "performance", "Performance", Gauge, "Resumo, evolução, projeção, Meta Ads, Google Ads, orgânico, Google Meu Negócio e lançamentos.", 2],
    [21, "insights", "Insights", ChartColumn, "Panorama do Instagram, comentários dos posts e dos anúncios."],
    [22, "google-meu-negocio", "Google Meu Negócio", MapPin, "Perfil e saúde, posição no mapa em grade e prospecção."],
    [23, "biolytics", "Biolytics", Bot, "Visão geral, link da bio e quiz do WhatsApp."],
    [38, "formularios", "Formulários", FormInput, "Construtor de formulários e quizzes, com Biolytics e relatório."],
    [24, "funis", "Funis", Funnel, "Lista de funis."],
    [25, "editor-de-funil", "Editor de funil", Workflow, "Etapas ligadas, conversão, custo, receita e ROAS."],
  ]),
  ...group("gestao", [
    [26, "painel-de-gestao", "Painel de Gestão", Presentation, "Tarefas por cliente e por departamento."],
    [27, "projetos", "Projetos", Briefcase, "Andamento, foco e tempo investido."],
    [28, "financeiro", "Financeiro", Wallet, "Entradas, despesas, saldo e margens."],
    [31, "quadros-brancos", "Quadros brancos", PencilRuler, "Lista de quadros."],
    [32, "editor-de-quadro", "Editor de quadro branco", PenLine, "Desenho e organização livre."],
    [33, "blog", "Blog", Newspaper, "Artigos, autores, contexto da marca e newsletter."],
    [34, "editor-de-artigo", "Editor de artigo", PenLine, "Edição com checklist de SEO."],
  ]),
  ...group("documentos", [
    [29, "documentos", "Documentos", Files, "Lista de documentos."],
    [30, "editor-de-documento", "Editor de documento", FileText, "Subpáginas, versões, comentários e compartilhamento."],
  ]),
  ...group("config", [
    [35, "usuarios", "Usuários", UserCog, "Pessoas e papéis."],
    [36, "espacos", "Espaços", LayoutGrid, "Espaços, pastas e listas."],
    [37, "campos-personalizados", "Campos personalizados", SlidersHorizontal, "Campos das tarefas."],
    [39, "campos-de-cliente", "Campos de cliente", Database, "Campos do cadastro de clientes."],
    [40, "integracoes", "Integrações", Plug, "Serviços conectados."],
    [41, "armazenamento", "Armazenamento", HardDrive, "Espaço usado por arquivos."],
    [42, "custos-e-usos", "Custos e usos", Coins, "Consumo e custos da plataforma."],
    [43, "personalizacao", "Personalização", Palette, "Cores do tema e da barra."],
    [44, "design", "Design", Sparkles, "Guia de componentes.", 1],
  ]),
].map((s) => (s.id === "financeiro" ? { ...s, adminOnly: true } : s));

export const screenById = (id: string): Screen | undefined => SCREENS.find((s) => s.id === id);

export const EXTERNAL_SCREENS = ["Login e nova senha", "Portal do cliente", "Links públicos", "Blog público"];

