/** Conteúdo da página da bio: editado em Biolytics e mostrado no link público. */
export interface BioLink { title: string; url: string }
export interface BioPage { links: BioLink[]; questions: { text: string; options: string }[]; final: string; phone: string }
export type BioOrigin = "Instagram" | "Link direto" | "Anúncios";
export interface QuizLead { id: string; date: string; origin: BioOrigin; answers: string[] }
/** Visitas e cliques feitos agora, somados aos números de exemplo. */
export interface BioEvents { visits: number; clicks: Record<string, number> }
export const bioSeed = (client: string): BioPage => ({
  links: [{ title: "Falar no WhatsApp", url: "" }, { title: "Ver catálogo", url: "https://exemplo.com.br/catalogo" }, { title: "Como chegar", url: "https://exemplo.com.br/mapa" }],
  phone: "(91) 90000-0000",
  questions: [
    { text: "O que você procura hoje?", options: "Conhecer os produtos\nPedir um orçamento\nTirar uma dúvida" },
    { text: "Para quando precisa?", options: "Esta semana\nEste mês\nSó pesquisando" },
    { text: "Qual o seu nome?", options: "" },
  ],
  final: `Olá! Acabei de responder o quiz de ${client}.`,
});
export const exampleLeads = (): QuizLead[] => [["Instagram", "Conhecer os produtos", "Este mês", "Lia Exemplo"], ["Anúncios", "Pedir um orçamento", "Esta semana", "Caio Exemplo"], ["Instagram", "Pedir um orçamento", "Este mês", "Rita Exemplo"], ["Link direto", "Tirar uma dúvida", "Só pesquisando", "João Exemplo"], ["Instagram", "Pedir um orçamento", "Esta semana", "Nina Exemplo"], ["Anúncios", "Conhecer os produtos", "Só pesquisando", "Davi Exemplo"]]
  .map(([origin, a, b, c], i) => ({ id: `ex${i}`, date: `2026-12-${String(24 - i).padStart(2, "0")}`, origin: origin as BioOrigin, answers: [a, b, c] }));
