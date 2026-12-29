"use client";

/**
 * Lembretes e notas na tela. Com o banco atualizado (migração 94) tudo vai para ele;
 * sem ela, fica só neste navegador (e só para quem criou), e as janelas avisam.
 */
import { alterarLembreteAcao, criarLembreteAcao, dispararLembretesAcao, excluirLembreteAcao, gravarNotasAcao, listarLembretesAcao, lerNotasAcao, lerPerfisAcao } from "@/acoes/atalhos";
import { horaDoAviso, lerLembrete, lerNotas, mudarLembrete, type Lembrete, type Nota } from "@/dominio/atalhos";
import { adiar, avisar, extrasOk, gravar, pessoas } from "./dados-reais";
import { load, save } from "./storage";
import { definirEu, ME, myProfile } from "./profile";
import { definir, read, touch } from "./store";

export const meuId = () => pessoas.get(ME) ?? "";
export const nomeDaPessoa = (id: string) => [...pessoas].find(([, x]) => x === id)?.[0] ?? "Quem saiu da equipe";

const LEMBRETES = "atalhos:lembretes", NOTAS = "atalhos:notas";
export const lembretes = () => read<Lembrete[] | null>(LEMBRETES, null) ?? [];
export const notas = () => read<Nota[] | null>(NOTAS, null);
/** Só redesenha as telas quando o conteúdo mudou de verdade (a busca se repete a cada minuto). */
const por = (chave: string, valor: unknown) => {
  if (JSON.stringify(read(chave, null)) === JSON.stringify(valor)) return;
  definir(chave, valor);
  touch();
};

const noNavegador = (chave: string) => `srv-${chave}-${meuId()}`;
const locais = () => load<unknown[]>(noNavegador("lembretes"), []).flatMap((x) => lerLembrete(x) ?? []);
const guardarLocais = (l: Lembrete[]) => { save(noNavegador("lembretes"), l); por(LEMBRETES, l); };

export async function carregarLembretes(): Promise<void> {
  if (!extrasOk()) return por(LEMBRETES, locais());
  // O que foi criado neste navegador antes da atualização do banco sobe agora.
  const antigos = locais();
  if (antigos.length) {
    save(noNavegador("lembretes"), []);
    const falhas: Lembrete[] = [];
    for (const l of antigos) if ((await criarLembreteAcao(l).catch(() => ({ erro: "sem rede" })))?.erro) falhas.push(l);
    if (falhas.length) save(noNavegador("lembretes"), falhas);
  }
  const r = await listarLembretesAcao().catch(() => ({ dados: undefined }));
  if (r.dados) por(LEMBRETES, r.dados);
}

export async function criarLembrete(d: { titulo: string; descricao: string; quando: string; antes: number; para: string; anexos: Lembrete["anexos"] }): Promise<string> {
  if (!extrasOk()) {
    const l = lerLembrete({ ...d, id: crypto.randomUUID(), para: meuId(), de: meuId(), criadoEm: new Date().toISOString() });
    if (!l) return "Dê um nome e uma data ao lembrete.";
    guardarLocais([...locais(), l]);
    return "";
  }
  const r = await criarLembreteAcao(d).catch(() => ({ erro: "Não foi possível falar com o servidor." }));
  if (r?.erro) return r.erro;
  await carregarLembretes();
  return "";
}

export function alterarLembrete(id: string, m: Partial<Lembrete>): void {
  if (!extrasOk()) return guardarLocais(locais().map((l) => (l.id === id ? mudarLembrete(l, m) : l)));
  por(LEMBRETES, lembretes().map((l) => (l.id === id ? mudarLembrete(l, m) : l)));
  void gravar("Lembrete", () => alterarLembreteAcao(id, m));
}

export function excluirLembrete(id: string): void {
  if (!extrasOk()) return guardarLocais(locais().filter((l) => l.id !== id));
  por(LEMBRETES, lembretes().filter((l) => l.id !== id));
  void gravar("Exclusão do lembrete", () => excluirLembreteAcao(id));
}

let disparando = false;
/** Põe no sino os que chegaram na hora. */
export async function disparar(): Promise<void> {
  if (disparando || !extrasOk() || !lembretes().some((l) => !l.feitoEm && !l.avisadoEm && horaDoAviso(l) <= Date.now())) return;
  disparando = true;
  try { await dispararLembretesAcao(); await carregarLembretes(); } catch (e) { console.error(e); } finally { disparando = false; }
}

/* ---------- Bloco de notas ---------- */
export async function carregarNotas(): Promise<void> {
  if (notas() !== null) return;
  const daqui = lerNotas(load(noNavegador("notas"), []));
  if (!extrasOk()) return por(NOTAS, daqui);
  const r = await lerNotasAcao().catch(() => ({ dados: undefined, erro: "sem rede" }));
  if (!r.dados) return avisar(`Bloco de notas: ${r.erro ?? "não foi possível carregar."}`);
  if (notas() !== null) return;
  const juntas = daqui.length ? [...daqui.filter((n) => !r.dados!.some((x) => x.id === n.id)), ...r.dados] : r.dados;
  por(NOTAS, juntas);
  if (daqui.length) { save(noNavegador("notas"), []); void gravar("Notas", () => gravarNotasAcao(juntas)); }
}

export function salvarNotas(proximas: Nota[]): void {
  por(NOTAS, proximas);
  if (!extrasOk()) return save(noNavegador("notas"), proximas);
  adiar(NOTAS, 900, () => void gravar("Bloco de notas", () => gravarNotasAcao(notas() ?? [])));
}

/* ---------- Foto ---------- */
export function porMinhaFoto(foto: string): void {
  const eu = { ...myProfile(), photo: foto };
  definirEu(eu);
  definir("meuPerfil", eu);
  touch();
}
let fotoPedida = false;
export function carregarMinhaFoto(): void {
  if (fotoPedida) return;
  fotoPedida = true;
  void lerPerfisAcao().then((r) => { const f = r.dados?.pessoas.find((p) => p.id === meuId())?.foto; if (f) porMinhaFoto(f); }).catch(() => { fotoPedida = false; });
}
