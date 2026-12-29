/** Modelos de tarefa: o que se repete em cada tipo de entrega. Exemplos fictícios. */
export interface TaskTemplate { id: string; name: string; title: string; description: string; priority: "urgente" | "alta" | "normal" | "baixa"; checklist: string[]; subtasks: string[] }
export const seedTemplates = (): TaskTemplate[] => [
  { id: "post", name: "Post para Instagram", title: "Post: ", description: "## Planejamento\n- Funil: \n- Objetivo: \n- Público: ", priority: "normal", checklist: ["Legenda revisada", "Arte conferida", "Hashtags"], subtasks: ["Levantar referências", "Produzir a arte", "Revisar com a equipe"] },
  { id: "onboarding", name: "Entrada de cliente", title: "Onboarding: ", description: "## O que fazer\n- Coletar acessos\n- Agendar a primeira reunião", priority: "alta", checklist: ["Contrato assinado", "Acessos recebidos"], subtasks: ["Coletar acessos", "Reunião de diagnóstico", "Montar o plano do mês"] },
];
