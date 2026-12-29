"use client";

/** As conversas com a Emma, as mesmas no painel lateral e na tela de entrada. */
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/shell/app-context";
import { real } from "@/lib/dados-reais";
import { ME } from "@/lib/profile";
import { read, update, useStored } from "@/lib/store";
import { askEmma, runAction, runServerAction, type Action, type AskOptions, type Source } from "./brain";

export interface Message { from: "emma" | "eu"; text: string; actions?: Action[]; note?: string; sources?: Source[]; busy?: boolean; thinking?: string[] }
export interface Chat { id: string; title: string; when: string; messages: Message[] }

const KEY = "conversasEmma";
/** Na plataforma ligada, a conversa sobrevive a um “Atualizar a tela”. Fica só nesta aba e separada por pessoa. */
const saved = (): Chat[] => {
  if (!real() || typeof window === "undefined") return [];
  try { return JSON.parse(window.sessionStorage.getItem(`emma:${ME}`) ?? "[]") as Chat[]; } catch { return []; }
};
const keep = (chats: Chat[]) => {
  if (!real()) return;
  try { window.sessionStorage.setItem(`emma:${ME}`, JSON.stringify(chats.map((c) => ({ ...c, messages: c.messages.filter((m) => !m.busy) })).slice(0, 20))); } catch { /* sem espaço: a conversa vale só até recarregar */ }
};
let abort: AbortController | null = null;

export function useEmma() {
  const app = useApp();
  const [chats] = useStored<Chat[]>(KEY, saved);
  useEffect(() => keep(chats), [chats]);
  const [currentId, setCurrent] = useStored("conversaAtual", "");
  const [busy, setBusy] = useStored("emmaOcupada", false);
  const chat = chats.find((c) => c.id === currentId);
  const patch = (id: string, fn: (c: Chat) => Chat) => update<Chat[]>(KEY, [], (all) => all.map((c) => (c.id === id ? fn(c) : c)));

  const send = async (text: string, options: AskOptions & { extraNote?: string } = {}) => {
    const value = text.trim();
    if (!value || read("emmaOcupada", false)) return;
    const id = chat?.id ?? `conv${Date.now()}`;
    if (!chat) { update<Chat[]>(KEY, [], (all) => [{ id, title: value.slice(0, 60), when: "agora", messages: [] }, ...all]); setCurrent(id); }
    patch(id, (c) => ({ ...c, when: "agora", messages: [...c.messages, { from: "eu", text: value }, { from: "emma", text: "", busy: true }] }));
    setBusy(true);
    abort = new AbortController();
    const history = read<Chat[]>(KEY, []).find((c) => c.id === id)!.messages.slice(0, -1);
    const last = (fn: (m: Message) => Message) => patch(id, (c) => ({ ...c, messages: c.messages.map((m, i) => (i === c.messages.length - 1 ? fn(m) : m)) }));
    try {
      const reply = await askEmma(app, history, { ...options, signal: abort.signal, onText: (t) => last((m) => ({ ...m, text: t })) });
      last(() => ({ from: "emma", text: reply.text, actions: reply.actions, sources: reply.sources, thinking: reply.thinking, note: [options.extraNote, reply.note].filter(Boolean).join(" ") || undefined }));
    } finally {
      setBusy(false);
    }
    return id;
  };
  const stop = () => abort?.abort();
  const decide = (index: number, actionId: string, yes: boolean) => {
    const action = chat?.messages[index]?.actions?.find((a) => a.id === actionId);
    if (!chat || !action || action.state) return;
    const id = chat.id;
    const set = (change: Partial<Action>) => patch(id, (c) => ({ ...c, messages: c.messages.map((m, i) => (i !== index ? m : { ...m, actions: m.actions!.map((a) => (a.id === actionId ? { ...a, ...change } : a)) })) }));
    if (yes && action.kind === "servidor") {
      set({ state: "gravando" });
      void runServerAction(action).then((r) => set({ state: r.ok ? "feito" : "erro", result: r.text }));
      return;
    }
    set({ state: yes ? "feito" : "cancelado", open: yes ? runAction(app, action) : undefined });
  };
  const remove = (id: string) => { update<Chat[]>(KEY, [], (all) => all.filter((c) => c.id !== id)); if (id === currentId) setCurrent(""); };
  return { chats, chat, busy, send, stop, decide, remove, open: setCurrent, fresh: () => setCurrent("") };
}

interface Dictation {
  start: () => Promise<unknown>; stop: () => Promise<unknown>;
  onFinal: (fn: (e: { text: string }) => void) => () => void;
  onState: (fn: (e: { state: string }) => void) => () => void;
}
/** Ditado pelo microfone, onde a página tiver essa permissão. */
export function useDictation(append: (text: string) => void, unavailable: () => void) {
  const api = useRef<Dictation | null>(null);
  const [listening, setListening] = useState(false);
  const push = useRef(append);
  push.current = append;
  useEffect(() => {
    let offs: (() => void)[] = [];
    const claude = (window as unknown as { claude?: { use: (n: string) => Promise<Dictation | null> } }).claude;
    claude?.use("dictation").then((d) => {
      if (!d) return;
      api.current = d;
      offs = [d.onFinal((e) => push.current(e.text)), d.onState((e) => setListening(e.state === "listening"))];
    }).catch(() => {});
    return () => { offs.forEach((off) => off?.()); api.current?.stop().catch(() => {}); };
  }, []);
  const toggle = () => {
    if (!api.current) { unavailable(); return; }
    if (listening) api.current.stop().catch(() => {});
    else api.current.start().catch(() => unavailable());
  };
  return { listening, toggle };
}
