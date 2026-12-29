import type { ComponentType } from "react";
import { AdsScreen, InsightsScreen } from "./marketing";
import { AgendaScreen, ChatScreen, MeetingsScreen, MyTasks, TeamScreen } from "./dia";
import { AppearanceScreen, ClientFieldsScreen, CostsScreen, CustomFieldsScreen, IntegrationsScreen, SpacesScreen, StorageScreen, UsersScreen } from "./config";
import { ArticleEditor, BlogScreen, BoardEditor, BoardsScreen, DocEditor, DocsScreen, FinanceScreen, ManagementScreen, ProjectsScreen } from "./gestao";
import { BiolyticsScreen, BusinessScreen, FunnelEditor, FunnelsScreen } from "./marketing2";
import { ClientPage } from "./cliente";
import { ClientsScreen, InboxSettings, NetworkScreen, ScheduleScreen, SocialScreen, StrategyScreen, VideoInbox, WorkedScreen } from "./clientes";
import { AssignedScreen, AllTasksScreen, ChatActivityScreen, DraftsScreen, MailboxScreen, RepliesScreen } from "./inicio";
import { TelaDaPasta, TelaDoEspaco } from "./local";
import { FormsScreen } from "./formularios";
import { DesignGuide } from "./DesignGuide";
import { EntryScreen } from "./entrada";
import { EXTERNAL_SCREENS } from "./externas";
import { HomeScreen } from "./home";
import { ListaScreen } from "./lista";
import { PerformanceScreen } from "./performance";
import { TarefaScreen } from "./tarefa";

export const VIEWS: Record<string, ComponentType> = {
  entrada: EntryScreen, pasta: TelaDaPasta,
  "caixa-de-entrada": MailboxScreen, respostas: RepliesScreen, "comentarios-atribuidos": AssignedScreen, "atividade-do-chat": ChatActivityScreen, rascunhos: DraftsScreen, "todas-as-tarefas": AllTasksScreen,
  home: HomeScreen, "minhas-tarefas": MyTasks, espaco: TelaDoEspaco, lista: ListaScreen, tarefa: TarefaScreen, chat: ChatScreen, agenda: AgendaScreen, reunioes: MeetingsScreen, time: TeamScreen,
  clientes: ClientsScreen, "pagina-do-cliente": ClientPage, "clientes-trabalhados": WorkedScreen, estrategia: StrategyScreen, agendamentos: ScheduleScreen, "caixa-de-videos": VideoInbox, "configuracoes-da-caixa": InboxSettings, "redes-sociais": SocialScreen, rede: NetworkScreen,
  anuncios: AdsScreen, performance: PerformanceScreen, insights: InsightsScreen, "google-meu-negocio": BusinessScreen, biolytics: BiolyticsScreen, funis: FunnelsScreen, "editor-de-funil": FunnelEditor,
  "painel-de-gestao": ManagementScreen, projetos: ProjectsScreen as ComponentType, financeiro: FinanceScreen, documentos: DocsScreen, "editor-de-documento": DocEditor, "quadros-brancos": BoardsScreen, "editor-de-quadro": BoardEditor, blog: BlogScreen, "editor-de-artigo": ArticleEditor,
  usuarios: UsersScreen, espacos: SpacesScreen, "campos-personalizados": CustomFieldsScreen, formularios: FormsScreen, "campos-de-cliente": ClientFieldsScreen, integracoes: IntegrationsScreen, armazenamento: StorageScreen, "custos-e-usos": CostsScreen, personalizacao: AppearanceScreen, design: DesignGuide,
};
export const EXTERNAL: { id: string; name: string; view: ComponentType<{ param: string }> }[] = EXTERNAL_SCREENS;

/** Texto do estado vazio de cada tela. */
export const EMPTY_TEXT: Record<string, string> = {
  entrada: "Comece uma conversa com a Emma.", pasta: "Crie uma lista nesta pasta.",
  "caixa-de-entrada": "Nenhum aviso para você.", respostas: "Ninguém respondeu ainda.", "comentarios-atribuidos": "Nenhum comentário para resolver.", "atividade-do-chat": "Sem menções por enquanto.", rascunhos: "Nenhuma mensagem guardada.", "todas-as-tarefas": "Crie a primeira tarefa.",
  home: "Crie a primeira tarefa para ver suas prioridades.", "minhas-tarefas": "Nenhuma tarefa está com você.", espaco: "Crie uma pasta ou lista neste espaço.", lista: "Crie uma tarefa ou importe um CSV.", tarefa: "Escolha uma tarefa na lista.",
  chat: "Crie um canal ou comece uma conversa direta.", agenda: "Crie um evento ou conecte a Google Agenda.", reunioes: "Grave a primeira reunião para gerar a ata.", time: "Convide pessoas para a equipe.",
  clientes: "Cadastre o primeiro cliente.", "pagina-do-cliente": "Preencha o cadastro do cliente para começar.", "clientes-trabalhados": "Marque “trabalhei hoje” na tela Clientes.", estrategia: "Escolha um cliente e responda o primeiro bloco.", agendamentos: "Crie o post numa tarefa de conteúdo.", "caixa-de-videos": "Envie um vídeo ou importe do Drive.", "configuracoes-da-caixa": "Defina o destino padrão dos vídeos.", "redes-sociais": "Conecte uma rede para ver o panorama.", rede: "Conecte esta rede para ver os resultados.",
  anuncios: "Crie uma campanha ou conecte uma conta de anúncios.", performance: "Conecte uma conta de anúncios para ver resultados.", insights: "Conecte o Instagram para ver o panorama.", "google-meu-negocio": "Conecte o perfil do negócio.", biolytics: "Monte o link da bio do cliente.", funis: "Crie o primeiro funil.", "editor-de-funil": "Adicione a primeira etapa do funil.",
  "painel-de-gestao": "Crie tarefas para ver o painel.", projetos: "Crie o primeiro projeto.", financeiro: "Faça o primeiro lançamento.", documentos: "Crie o primeiro documento.", "editor-de-documento": "Comece a escrever ou crie uma subpágina.", "quadros-brancos": "Crie o primeiro quadro.", "editor-de-quadro": "Adicione uma nota para começar.", blog: "Escreva o primeiro artigo.", "editor-de-artigo": "Dê um título e comece o texto.",
  usuarios: "Adicione a primeira pessoa.", espacos: "Crie o primeiro espaço.", "campos-personalizados": "Adicione o primeiro campo.", formularios: "Crie o primeiro formulário.", "campos-de-cliente": "Adicione o primeiro campo do cadastro.", integracoes: "Conecte o primeiro serviço.", armazenamento: "Nenhum arquivo enviado ainda.", "custos-e-usos": "Ainda não há consumo registrado.", personalizacao: "Usando as cores originais.", design: "O guia de componentes aparece aqui.",
};
