/** Formulário do banco → modelo que a interface desenha. As perguntas com condição e os textos com {resposta} seguem o que já foi respondido. */
import { interpolarTexto, perguntasVisiveis, telefoneComMascara, type CampoFormulario, type ConfigFormulario, type MidiaFormulario, type RespostasFormulario, type ValorResposta } from "@/dominio/formularios";
import { block, defaultTheme, item, step, type Block, type FieldType, type FormDoc, type Step } from "./forms";
import { TODAY } from "./example";

export interface DefinicaoFormulario { nome: string; descricao: string; campos: CampoFormulario[]; config: ConfigFormulario }
/** Fim escolhido pelo servidor depois do envio. */
export interface FimFormulario { titulo?: string; texto?: string; botao?: { texto: string; acao: "link" | "whatsapp"; url: string } | null }

const SIM = "Sim";
const FIM = "fim";
const CAMPO: Partial<Record<string, FieldType>> = { long_text: "longo", address: "longo", email: "email", phone: "telefone", number: "numero", money: "numero", date: "data" };
const tipoDe = (c: CampoFormulario) => c.tipo ?? (c.key === "description" ? "long_text" : "text");
const escuro = (cor: string) => /^#[0-9a-f]{6}$/i.test(cor) && parseInt(cor.slice(1, 3), 16) * 0.299 + parseInt(cor.slice(3, 5), 16) * 0.587 + parseInt(cor.slice(5, 7), 16) * 0.114 < 110;

/** Texto guardado pela tela → valor que o servidor espera. */
export function valorDe(c: CampoFormulario, v: string): ValorResposta | undefined {
  const tipo = tipoDe(c);
  if (!v.trim()) return undefined;
  if (tipo === "checkbox" || tipo === "terms") return v === SIM;
  if (tipo === "multiple_choice" && c.multipla) return (c.opcoes ?? []).filter((o) => v === o || v.split(" | ").includes(o));
  if (tipo === "number" || tipo === "money" || tipo === "rating") return Number(v.replace(",", "."));
  if (tipo === "phone" && c.telefoneAvancado && !v.trim().startsWith("+")) return telefoneComMascara("55", v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, ""));
  return v.trim();
}
export const respostasDe = (campos: CampoFormulario[], v: Record<string, string>): RespostasFormulario =>
  Object.fromEntries(campos.map((c) => [c.key, valorDe(c, v[c.key] ?? "")] as const).filter((x): x is readonly [string, ValorResposta] => x[1] !== undefined));

const id = (b: Block, chave: string): Block => ({ ...b, id: chave, items: b.items.map((x, i) => ({ ...x, id: `${chave}-${i}` })) });

function midia(m: MidiaFormulario, chave: string): Block {
  if (m.tipo === "imagem") return id(block("imagem", m.legenda || "Imagem", { image: m.url }), chave);
  if (m.tipo === "carrossel") return id(block("carrossel", "", { items: m.urls.map((u, i) => item(`${i + 1} de ${m.urls.length}`, { image: u })) }), chave);
  if (m.tipo === "video") return id(block("video", m.legenda, { url: m.url }), chave);
  return id(block("depoimentos", " ", { items: [item(m.autor, { text: m.texto, points: 5 })] }), chave);
}

function pergunta(c: CampoFormulario): Block[] {
  const tipo = tipoDe(c);
  const antes = [
    ...(c.midias ?? []).filter((m) => m.posicao === "acima").map((m, i) => midia(m, `${c.key}-a${i}`)),
    ...(tipo === "statement" ? [id(block("titulo", c.label), `${c.key}-t`)] : []),
    ...(c.imagem ? [id(block("imagem", "Imagem da pergunta", { image: c.imagem }), `${c.key}-i`)] : []),
    ...(c.descricao ? [id(block("texto", c.descricao), `${c.key}-d`)] : []),
  ];
  if (tipo === "statement") return antes;
  const comum = { required: c.required, placeholder: c.placeholder ?? "" };
  const pontos = (o: string) => c.pontos?.[o] ?? 0;
  if (tipo === "dropdown" || tipo === "multiple_choice") return [...antes, id(block(c.multipla && tipo === "multiple_choice" ? "multipla" : "escolha", c.label, { ...comum, items: (c.opcoes ?? []).map((o) => item(o, { points: pontos(o) })) }), c.key)];
  if (tipo === "rating") return [...antes, id(block("escolha", c.label, { ...comum, layout: "cartoes", items: Array.from({ length: Math.min(10, Math.max(2, c.maximo ?? 5)) }, (_, i) => item(String(i + 1), { points: pontos(String(i + 1)) })) }), c.key)];
  if (tipo === "checkbox" || tipo === "terms") return [...antes, id(block("escolha", c.label, { ...comum, items: tipo === "terms" ? [item(SIM)] : [item(SIM), item("Não")] }), c.key)];
  return [...antes, id(block("campo", c.label, { ...comum, field: CAMPO[tipo] ?? "texto" }), c.key)];
}
const depois = (c: CampoFormulario) => (c.midias ?? []).filter((m) => m.posicao !== "acima").map((m, i) => midia(m, `${c.key}-b${i}`));

/** Etapas do formulário. A última é sempre o encerramento, que só aparece depois do envio. */
export function etapasDe(f: DefinicaoFormulario, valores: Record<string, string> = {}, fim: FimFormulario | null = null): Step[] {
  const { config } = f;
  const respostas = respostasDe(f.campos, valores);
  const t = (s: string) => (s.includes("{") ? interpolarTexto(s, f.campos, respostas) : s);
  const campos = perguntasVisiveis(f.campos, respostas).map((c) => ({ ...c, label: t(c.label), descricao: c.descricao && t(c.descricao) }));
  const enviar = id(block("botao", config.textoEnvio, { action: "enviar" }), "enviar");
  const etapas: Step[] = [];
  if (config.boasVindas) etapas.push(step("Boas-vindas", [id(block("titulo", config.tituloBoasVindas), "bv-t"), ...(config.textoBoasVindas ? [id(block("texto", config.textoBoasVindas), "bv-d")] : []), id(block("botao", config.botaoInicio), "bv-b")], "boas-vindas"));
  if (config.modo === "conversa") campos.forEach((c, i) => etapas.push(step(c.label, [...pergunta(c), i === campos.length - 1 ? enviar : id(block("botao", tipoDe(c) === "statement" ? "Continuar" : "Avançar"), `${c.key}-ir`), ...depois(c)], c.key)));
  else etapas.push(step(f.nome, [id(block("titulo", f.nome), "p-t"), ...(f.descricao ? [id(block("texto", f.descricao), "p-d")] : []), ...campos.flatMap((c) => [...pergunta(c), ...depois(c)]), enviar], "perguntas"));
  const botao = fim ? fim.botao : config.destinoFinal === "whatsapp" ? { texto: config.botaoFinal.trim() || "Enviar pelo WhatsApp", acao: "whatsapp" as const, url: "" } : config.linkFinal && config.botaoFinal ? { texto: config.botaoFinal, acao: "link" as const, url: config.linkFinal } : null;
  etapas.push(step("Encerramento", [
    id(block("titulo", t(fim?.titulo || config.tituloFinal)), "fim-t"),
    ...(fim?.texto || config.textoFinal ? [id(block("texto", t(fim?.texto || config.textoFinal)), "fim-d")] : []),
    ...(botao ? [id(block("botao", botao.texto, { action: botao.acao, url: botao.url }), "fim-b")] : []),
  ], FIM));
  return etapas;
}

export function formularioDe(codigo: string, f: DefinicaoFormulario, extra: Partial<FormDoc> = {}, valores?: Record<string, string>, fim?: FimFormulario | null): FormDoc {
  const { config } = f;
  return {
    id: codigo, name: f.nome, client: "", status: "Publicado", updated: TODAY, steps: etapasDe(f, valores, fim),
    theme: { ...defaultTheme(config.corBotao), background: escuro(config.corFundo) ? "escuro" : "claro", radius: config.bordas < 6 ? "reto" : config.bordas > 22 ? "redondo" : "medio", progress: config.barraProgresso ? "barra" : "nenhuma", font: config.fonte === "serif" ? "serifa" : "padrao", logo: config.logo },
    thanks: config.tituloFinal, pixel: config.metaPixelId, gtag: config.googleTagId, utm: config.capturarUtm, bio: false, bioLabel: "", lead: { task: false, list: "", owner: "" }, base: 0, ...extra,
  };
}
