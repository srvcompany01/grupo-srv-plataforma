/** Serviços que a plataforma vai ligar. Nesta versão nada é conectado de verdade. */
export const INTEGRATIONS = [["Meta Ads", "Campanhas e resultados de anúncios", true], ["Google Ads", "Campanhas do Google", true], ["Instagram", "Publicação e métricas orgânicas", true], ["Google Agenda", "Eventos da equipe", false], ["Google Drive", "Vídeos da caixa de entrada", true], ["Google Meu Negócio", "Perfil e avaliações", false], ["WhatsApp", "Avisos e quiz", false], ["Serviço de IA", "Emma e atas de reunião", false], ["Claude", "Acesso do Claude à plataforma, com a sua autorização", false]] as const;
export const SYNC: Record<string, string[]> = {
  "Meta Ads": ["Campanhas", "Conjuntos e anúncios", "Resultados diários"], "Google Ads": ["Campanhas", "Palavras-chave", "Resultados diários"], Instagram: ["Publicações", "Métricas orgânicas", "Comentários"], "Google Agenda": ["Eventos da equipe", "Reuniões"],
  "Google Drive": ["Pasta de vídeos", "Arquivos dos clientes"], "Google Meu Negócio": ["Dados do perfil", "Avaliações", "Publicações"], WhatsApp: ["Avisos da equipe", "Mensagens do quiz"], "Serviço de IA": ["Emma", "Atas de reunião", "Transcrição de vídeo"], Claude: ["Tarefas e clientes", "Conteúdo e estratégia", "Métricas"],
};
export type Link = { on: boolean; account: string; sync: string[]; last: string };
export const integrationSeed = (): Record<string, Link> => Object.fromEntries(INTEGRATIONS.map(([n, , on]) => [n, { on, account: on ? "conta@exemplo.com.br" : "", sync: [...SYNC[n]], last: on ? "hoje, 07:00" : "" }]));
