/** Formulários e quizzes: modelo, exemplos e contas do relatório. Tudo fictício, guardado só na memória. */
import { addDays, series, TODAY } from "./example";

export type BlockType = "titulo" | "texto" | "imagem" | "video" | "botao" | "escolha" | "multipla" | "campo" | "nota"
  | "depoimentos" | "carrossel" | "faixa" | "beneficios" | "contador" | "faq" | "carregando" | "resultado";
export type FieldType = "texto" | "longo" | "email" | "telefone" | "numero" | "data";
/** Opção, depoimento, slide, frase da faixa, pergunta frequente ou faixa de resultado. */
export interface Item { id: string; title: string; text: string; emoji: string; points: number; go: string; image: string }
export interface Block { id: string; type: BlockType; text: string; items: Item[]; required: boolean; field: FieldType; placeholder: string; image: string; url: string; action: "proxima" | "enviar" | "link" | "whatsapp"; layout: "lista" | "cartoes"; seconds: number }
export interface Step { id: string; name: string; blocks: Block[] }
export interface FormTheme { color: string; background: "claro" | "suave" | "escuro"; radius: "reto" | "medio" | "redondo"; progress: "barra" | "etapas" | "nenhuma"; animation: "surgir" | "subir" | "deslizar" | "nenhuma"; font: "padrao" | "serifa"; logo: string }
export interface FormDoc {
  id: string; name: string; client: string; status: "Publicado" | "Rascunho"; updated: string;
  steps: Step[]; theme: FormTheme; thanks: string; pixel: string; gtag: string; utm: boolean;
  bio: boolean; bioLabel: string; lead: { task: boolean; list: string; owner: string };
  /** Visitas de exemplo anteriores à demonstração. Formulário novo começa em zero. */
  base: number;
}
export type Origin = "Link comum" | "Biolytics" | "Anúncios";
export const ORIGINS: Origin[] = ["Link comum", "Biolytics", "Anúncios"];
export interface Submission { id: string; date: string; origin: Origin; answers: Record<string, string>; score: number; result: string; complete: boolean }
export interface Events { views: Partial<Record<Origin, number>>; reach: Record<string, number> }

let counter = 0;
export const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;
export const item = (title: string, extra: Partial<Item> = {}): Item => ({ id: uid("i"), title, text: "", emoji: "", points: 0, go: "", image: "", ...extra });

export const BLOCKS: Record<BlockType, { name: string; group: string; hint: string }> = {
  titulo: { name: "Título", group: "Conteúdo", hint: "Chamada em destaque" }, texto: { name: "Texto", group: "Conteúdo", hint: "Parágrafo de apoio" }, imagem: { name: "Imagem", group: "Conteúdo", hint: "Foto ou arte" }, video: { name: "Vídeo", group: "Conteúdo", hint: "YouTube ou Vimeo" }, botao: { name: "Botão", group: "Conteúdo", hint: "Avançar, enviar, link ou WhatsApp" },
  escolha: { name: "Escolha única", group: "Perguntas", hint: "Quiz: uma resposta, com pontos e caminho" }, multipla: { name: "Múltipla escolha", group: "Perguntas", hint: "Várias respostas" }, campo: { name: "Campo de captura", group: "Perguntas", hint: "Nome, WhatsApp, e-mail e outros" }, nota: { name: "Nota de 0 a 10", group: "Perguntas", hint: "Escala" },
  depoimentos: { name: "Depoimentos", group: "Persuasão", hint: "Prova social com estrelas" }, carrossel: { name: "Carrossel", group: "Persuasão", hint: "Imagens que passam" }, faixa: { name: "Faixa rolando", group: "Persuasão", hint: "Frases em movimento" }, beneficios: { name: "Benefícios", group: "Persuasão", hint: "Lista com ícones" }, contador: { name: "Contador regressivo", group: "Persuasão", hint: "Urgência" }, faq: { name: "Perguntas frequentes", group: "Persuasão", hint: "Abre e fecha" },
  carregando: { name: "Analisando respostas", group: "Quiz", hint: "Animação que avança sozinha" }, resultado: { name: "Resultado", group: "Quiz", hint: "Muda conforme a pontuação" },
};

export function block(type: BlockType, text = "", extra: Partial<Block> = {}): Block {
  const items: Partial<Record<BlockType, () => Item[]>> = {
    escolha: () => [item("Opção 1"), item("Opção 2")], multipla: () => [item("Opção 1"), item("Opção 2")],
    depoimentos: () => [item("Cliente Exemplo", { text: "Atendimento ótimo, recomendo.", points: 5 })],
    carrossel: () => [item("Slide 1"), item("Slide 2"), item("Slide 3")], faixa: () => [item("Entrega rápida"), item("Parcelamento"), item("Garantia")],
    beneficios: () => [item("Primeiro benefício", { emoji: "✅" }), item("Segundo benefício", { emoji: "✅" })], faq: () => [item("Qual é o prazo?", { text: "Explique aqui." })],
    carregando: () => [item("Lendo suas respostas"), item("Cruzando informações"), item("Montando o resultado")],
    resultado: () => [item("Seu resultado", { text: "Explique o que essa pontuação significa.", points: 0 })],
  };
  const texts: Partial<Record<BlockType, string>> = { titulo: "Seu título aqui", texto: "Escreva o texto.", botao: "Continuar", escolha: "Qual opção combina com você?", multipla: "O que você quer? Escolha quantas quiser.", campo: "Seu nome", nota: "De 0 a 10, quanto você recomendaria?", depoimentos: "O que dizem os clientes", contador: "A oferta termina em", faq: "Perguntas frequentes", carregando: "Analisando suas respostas" };
  return { id: uid("b"), type, text: text || (texts[type] ?? ""), items: items[type]?.() ?? [], required: ["escolha", "campo"].includes(type), field: "texto", placeholder: "", image: "", url: "", action: "proxima", layout: "lista", seconds: type === "contador" ? 600 : 3, ...extra };
}
export const step = (name: string, blocks: Block[], id = uid("s")): Step => ({ id, name, blocks });

export const defaultTheme = (color = "#a3174f"): FormTheme => ({ color, background: "claro", radius: "medio", progress: "barra", animation: "subir", font: "padrao", logo: "" });
const base = (patch: Partial<FormDoc> & Pick<FormDoc, "id" | "name" | "client" | "steps">): FormDoc => ({
  status: "Publicado", updated: TODAY, theme: defaultTheme(), thanks: "Recebemos suas respostas. Vamos falar com você em breve.", pixel: "", gtag: "", utm: true,
  bio: false, bioLabel: "", lead: { task: false, list: "Funil comercial", owner: "Bruno Exemplo" }, base: 0, ...patch,
});

/* ---------- Modelos para começar ---------- */
const leadStep = () => step("Seus dados", [block("titulo", "Para onde enviamos?"), block("campo", "Seu nome"), block("campo", "WhatsApp", { field: "telefone", placeholder: "(91) 90000-0000" }), block("botao", "Enviar", { action: "enviar" })]);
export const TEMPLATES: { id: string; name: string; hint: string; make: () => Step[] }[] = [
  { id: "captacao", name: "Captação de leads", hint: "Chamada, pergunta e dados de contato", make: () => [
    step("Abertura", [block("titulo", "Peça seu orçamento"), block("texto", "Leva menos de um minuto."), block("botao", "Começar")]),
    step("Interesse", [block("escolha", "O que você procura?", { items: [item("Conhecer os produtos", { emoji: "👀" }), item("Pedir um orçamento", { emoji: "💰" }), item("Tirar uma dúvida", { emoji: "💬" })] })]), leadStep()] },
  { id: "quiz", name: "Quiz com resultado", hint: "Perguntas com pontos, análise e diagnóstico", make: () => {
    const q = (text: string, labels: string[]) => step(text, [block("escolha", text, { items: labels.map((l, i) => item(l, { points: (i + 1) * 10 })) })]);
    return [step("Abertura", [block("titulo", "Descubra o seu perfil"), block("texto", "Responda três perguntas."), block("botao", "Fazer o quiz")]),
      q("Com que frequência isso acontece?", ["Quase nunca", "Às vezes", "Sempre"]), q("Quanto isso incomoda?", ["Pouco", "Bastante", "Muito"]), q("Quando quer resolver?", ["Sem pressa", "Este mês", "Agora"]), leadStep(),
      step("Análise", [block("carregando")]),
      step("Resultado", [block("resultado", "", { items: [item("Você está no começo", { text: "Dá para resolver com calma.", points: 0 }), item("Já vale agir", { text: "Vamos montar um plano juntos.", points: 50 }), item("É urgente", { text: "Fale com a gente hoje.", points: 75 })] }), block("botao", "Falar no WhatsApp", { action: "whatsapp", url: "5591900000000" })])];
  } },
  { id: "branco", name: "Em branco", hint: "Comece do zero", make: () => [step("Etapa 1", [])] },
];

/* ---------- Exemplos prontos ---------- */
export const seedForms = (): FormDoc[] => [
  base({ id: "orcamento", name: "Pedido de orçamento", client: "horizonte", base: 1240, bio: true, bioLabel: "Peça seu orçamento", lead: { task: true, list: "Funil comercial", owner: "Bruno Exemplo" }, theme: defaultTheme("#0f766e"), thanks: "Recebemos seu pedido. Vamos chamar você no WhatsApp.", steps: [
    step("Abertura", [block("faixa", "", { items: [item("Entrega em Belém"), item("Parcele em 10x"), item("Montagem grátis")] }), block("titulo", "Monte a sua sala com quem entende"), block("carrossel", "", { items: [item("Sofás sob medida"), item("Mesas de jantar"), item("Colchões")] }), block("botao", "Começar")], "s1"),
    step("Produto", [block("escolha", "O que você procura?", { layout: "cartoes", items: [item("Sofá", { emoji: "🛋️", points: 10 }), item("Mesa", { emoji: "🍽️", points: 10 }), item("Colchão", { emoji: "🛏️", points: 10 })] })], "s2"),
    step("Prazo", [block("escolha", "Para quando você precisa?", { items: [item("Esta semana", { points: 30 }), item("Este mês", { points: 20 }), item("Só pesquisando", { points: 5 })] })], "s3"),
    step("Seus dados", [block("depoimentos", "Quem já comprou", { items: [item("Lia Exemplo", { text: "Chegou antes do prazo e ficou lindo.", points: 5 }), item("Caio Exemplo", { text: "Fui muito bem atendido.", points: 5 })] }), block("campo", "Seu nome"), block("campo", "WhatsApp", { field: "telefone", placeholder: "(91) 90000-0000" }), block("botao", "Enviar pedido", { action: "enviar" })], "s4"),
  ] }),
  base({ id: "diagnostico", name: "Quiz: quanto dá para economizar", client: "solar", base: 560, bio: true, bioLabel: "Simule sua economia", theme: { ...defaultTheme("#15803d"), background: "suave" }, steps: [
    step("Abertura", [block("titulo", "Quanto sua conta de luz pode cair?"), block("beneficios", "", { items: [item("Resposta em um minuto", { emoji: "⚡" }), item("Sem compromisso", { emoji: "🤝" })] }), block("contador", "Condição de fim de ano termina em", { seconds: 5400 }), block("botao", "Simular agora")], "q1"),
    step("Conta", [block("escolha", "Quanto vem sua conta por mês?", { items: [item("Até R$ 300", { points: 10 }), item("R$ 300 a R$ 700", { points: 30 }), item("Mais de R$ 700", { points: 50 })] })], "q2"),
    step("Imóvel", [block("escolha", "O imóvel é seu?", { items: [item("Sim", { points: 30 }), item("Não, é alugado", { points: 5 })] })], "q3"),
    step("Seus dados", [block("campo", "Seu nome"), block("campo", "E-mail", { field: "email" }), block("botao", "Ver resultado", { action: "enviar" })], "q4"),
    step("Análise", [block("carregando", "Calculando sua economia")], "q5"),
    step("Resultado", [block("resultado", "", { items: [item("Economia baixa", { text: "Vale conversar antes de investir.", points: 0 }), item("Boa economia", { text: "Seu perfil tem retorno provável em poucos anos.", points: 40 }), item("Economia alta", { text: "Você é um ótimo candidato para energia solar.", points: 70 })] }), block("faq", "Dúvidas comuns", { items: [item("Funciona no inverno?", { text: "Sim, com geração menor nos meses de chuva." })] }), block("botao", "Falar com um consultor", { action: "whatsapp", url: "5591900000000" })], "q6"),
  ] }),
  base({ id: "briefing", name: "Briefing de novo cliente", client: "", base: 86, utm: false, theme: defaultTheme("#1f4fa8"), thanks: "Obrigado! Vamos analisar e responder.", steps: [
    step("Empresa", [block("titulo", "Conte sobre o seu negócio"), block("campo", "Nome da empresa"), block("campo", "O que vocês vendem?", { field: "longo" }), block("botao", "Continuar")], "b1"),
    step("Momento", [block("multipla", "O que vocês querem melhorar?", { items: [item("Vendas"), item("Redes sociais"), item("Anúncios"), item("Atendimento")] }), block("nota", "De 0 a 10, quanto o marketing de hoje atende vocês?"), block("botao", "Continuar")], "b2"),
    step("Contato", [block("campo", "Seu nome"), block("campo", "WhatsApp", { field: "telefone" }), block("botao", "Enviar", { action: "enviar" })], "b3"),
  ] }),
];

/* ---------- Contas do relatório ---------- */
export const inputs = (f: FormDoc) => f.steps.flatMap((s) => s.blocks).filter((b) => ["escolha", "multipla", "campo", "nota"].includes(b.type));
const submitAt = (f: FormDoc) => { const i = f.steps.findIndex((s) => s.blocks.some((b) => b.type === "botao" && b.action === "enviar")); return i < 0 ? f.steps.length - 1 : i; };
const seedOf = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);

export function exampleSubmissions(f: FormDoc): Submission[] {
  if (!f.base) return [];
  const names = ["Lia", "Caio", "Rita", "João", "Nina", "Paulo", "Bia", "Davi", "Sara", "Igor"];
  return names.map((n, i) => {
    let score = 0;
    const answers: Record<string, string> = {};
    inputs(f).forEach((b, j) => {
      const pick = b.items.length ? b.items[(i * 3 + j) % b.items.length] : null;
      if (pick) { answers[b.text] = pick.title; score += pick.points; }
      else if (b.type === "nota") answers[b.text] = String(5 + ((i + j) % 6));
      else answers[b.text] = b.field === "telefone" ? `(91) 90000-00${String(i + 1).padStart(2, "0")}` : b.field === "email" ? `${n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()}@exemplo.com.br` : /nome/i.test(b.text) && !/empresa/i.test(b.text) ? `${n} Exemplo` : "Resposta de exemplo";
    });
    return { id: `${f.id}-ex${i}`, date: addDays(TODAY, -i), origin: ORIGINS[(i + (f.bio ? 1 : 0)) % (f.client ? 3 : 1)], answers, score, result: resultFor(f, score), complete: i % 5 !== 4 };
  });
}
export function resultFor(f: FormDoc, score: number): string {
  const ranges = f.steps.flatMap((s) => s.blocks).find((b) => b.type === "resultado")?.items ?? [];
  return [...ranges].sort((a, b) => b.points - a.points).find((r) => score >= r.points)?.title ?? "";
}

export function reportOf(f: FormDoc, events: Events | undefined, live: Submission[]) {
  const seed = seedOf(f.id);
  const baseReach: number[] = [];
  f.steps.forEach((_, i) => baseReach.push(i === 0 ? f.base : Math.round(baseReach[i - 1] * (0.76 + ((seed + i * 7) % 18) / 100))));
  const liveViews = Object.values(events?.views ?? {}).reduce((a, b) => a + (b ?? 0), 0);
  const reach = f.steps.map((s, i) => baseReach[i] + (events?.reach[s.id] ?? 0));
  const views = f.base + liveViews;
  const leads = Math.round((baseReach[submitAt(f)] ?? 0) * 0.84) + live.filter((s) => s.complete).length;
  const partial = Math.round((baseReach[submitAt(f)] ?? 0) * 0.16) + live.filter((s) => !s.complete).length;
  const share: Record<Origin, number> = !f.client ? { "Link comum": 1, Biolytics: 0, "Anúncios": 0 } : f.bio ? { "Link comum": 0.34, Biolytics: 0.41, "Anúncios": 0.25 } : { "Link comum": 0.65, Biolytics: 0, "Anúncios": 0.35 };
  const origins = ORIGINS.map((o) => ({ label: o, value: Math.round(f.base * share[o]) + (events?.views[o] ?? 0) }));
  const days = series(seed, 25, Math.max(0, f.base / 25), 0.35).map((v, i) => Math.round(v) + (i === 24 ? liveViews : 0));
  return { views, reach, leads, partial, rate: views ? (leads / views) * 100 : 0, origins, days, seconds: f.base ? 45 + (seed % 50) : 0 };
}
