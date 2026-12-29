"use client";

/** Banco de ícones (lucide, gratuito). A lista e cada desenho são carregados só quando aparecem. */
import { Ban, type LucideIcon } from "lucide-react";
import { lazy, Suspense, useEffect, useState, type ComponentType, type CSSProperties } from "react";
import { estiloPreenchido, foiEscolhido, ICONE_PADRAO, nomeDoIcone, type Aparencia } from "@/dominio/aparencia";
import { cn } from "@/lib/cn";
import { SeletorDeCor } from "./seletor-cor";

const Dinamico = lazy(() => import("lucide-react/dynamic").then((m) => ({ default: m.DynamicIcon as unknown as ComponentType<{ name: string; size?: number; className?: string; strokeWidth?: number }> })));

/** O ícone escolhido, ou o original do item. */
export function IconeEscolhido({ icone, padrao: Padrao, size = 16, className, strokeWidth }: { icone?: string | null; padrao: LucideIcon; size?: number; className?: string; strokeWidth?: number }) {
  const nome = nomeDoIcone(icone);
  if (!nome) return <Padrao size={size} className={className} strokeWidth={strokeWidth} aria-hidden />;
  return (
    <Suspense fallback={<span aria-hidden className={cn("inline-block shrink-0", className)} style={{ width: size, height: size }} />}>
      <Dinamico name={nome} size={size} className={className} strokeWidth={strokeWidth} />
    </Suspense>
  );
}

/** Proporção do desenho dentro do quadrado, a mesma da janela "Cor e ícone" (16 px em 40 px), com um mínimo legível. */
export const tamanhoDoGlifo = (quadrado: number) => Math.max(10, Math.round(quadrado * 0.4));

/** Quadrado colorido com o ícone em cima, com o efeito escolhido. */
export function MarcaVisual({ cor, aparencia, icone, padrao, size = 24, className }: { cor: string; aparencia?: Aparencia | null; icone?: string | null; padrao: LucideIcon; size?: number; className?: string }) {
  const glifo = tamanhoDoGlifo(size);
  return (
    // O tamanho vai por CSS: a folha antiga fixa todo ícone em 16 px e passaria por cima do atributo do SVG.
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center [&_svg]:!size-[var(--glifo)]", className)} style={{ width: size, height: size, borderRadius: size * 0.28, "--glifo": `${glifo}px`, ...estiloPreenchido(cor, aparencia, false) } as CSSProperties}>
      {icone === "nenhum" ? null : <IconeEscolhido icone={icone} padrao={padrao} size={glifo} strokeWidth={2.3} />}
    </span>
  );
}

/** Termos em português → pedaços dos nomes (que são em inglês). */
const PT: Record<string, string> = {
  pessoa: "user person contact", usuario: "user", equipe: "users handshake", cliente: "user contact handshake", dinheiro: "dollar banknote coin wallet piggy credit", financeiro: "dollar banknote wallet chart landmark",
  venda: "shopping store tag receipt badge-dollar", loja: "store shopping", carrinho: "shopping-cart", grafico: "chart", relatorio: "chart file-text clipboard", meta: "target goal", alvo: "target crosshair",
  foguete: "rocket", ideia: "lightbulb", lampada: "lightbulb lamp", estrela: "star", coracao: "heart", bandeira: "flag", sino: "bell", aviso: "alert triangle bell", calendario: "calendar", data: "calendar",
  relogio: "clock watch alarm timer", tempo: "clock timer hourglass", pasta: "folder", arquivo: "file archive", documento: "file", lista: "list", tarefa: "check clipboard list-todo", feito: "check",
  casa: "house home", predio: "building hotel", empresa: "building briefcase factory", trabalho: "briefcase", maleta: "briefcase luggage", telefone: "phone smartphone", celular: "smartphone",
  email: "mail at-sign inbox", mensagem: "message mail send", conversa: "message", chat: "message", megafone: "megaphone", anuncio: "megaphone", marketing: "megaphone target presentation",
  camera: "camera", foto: "image camera", imagem: "image", video: "video clapperboard film play", musica: "music", microfone: "mic", som: "volume audio", mapa: "map pin", local: "map-pin locate navigation",
  mundo: "globe earth", site: "globe link app-window", internet: "globe wifi", link: "link external", rede: "network share", computador: "monitor laptop computer", codigo: "code terminal braces",
  robo: "bot", ia: "bot sparkles brain", cerebro: "brain", magia: "wand sparkles", cor: "palette paint", pintura: "paint brush palette", lapis: "pencil pen", editar: "pencil pen edit",
  engrenagem: "settings cog", configuracao: "settings sliders cog", ferramenta: "wrench hammer drill", chave: "key", cadeado: "lock", escudo: "shield", seguranca: "shield lock", olho: "eye",
  busca: "search", lupa: "search", filtro: "filter funnel", funil: "funnel filter", presente: "gift", trofeu: "trophy award medal", premio: "award trophy medal", escola: "school graduation book",
  livro: "book", saude: "heart-pulse stethoscope hospital pill activity", comida: "utensils pizza apple sandwich", cafe: "coffee", carro: "car", moto: "bike motorbike", aviao: "plane", caminhao: "truck",
  entrega: "truck package send", caixa: "box package inbox archive", produto: "package box", energia: "zap battery plug sun", sol: "sun", lua: "moon", nuvem: "cloud", agua: "droplet waves",
  fogo: "flame", planta: "leaf sprout tree flower", animal: "dog cat bird fish paw", bebe: "baby", roupa: "shirt", cama: "bed", movel: "sofa armchair bed lamp", ferias: "palmtree tent plane",
  etiqueta: "tag", marcador: "bookmark highlighter", favorito: "star heart bookmark", voto: "thumbs vote", sorriso: "smile", triste: "frown", pergunta: "help circle-question", informacao: "info",
  mais: "plus", menos: "minus", seta: "arrow chevron", jogo: "gamepad dice puzzle", esporte: "dumbbell volleyball trophy", religiao: "church cross", festa: "party cake", porta: "door", bolsa: "shopping-bag handbag",
};
const sem = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
const DESTAQUES = ["folder", "list", "star", "heart", "flag", "target", "rocket", "zap", "lightbulb", "megaphone", "users", "user", "briefcase", "building-2", "store", "shopping-cart", "dollar-sign", "badge-dollar-sign",
  "wallet", "chart-column", "chart-line", "chart-pie", "calendar", "clock", "mail", "message-circle", "phone", "globe", "link", "map-pin", "camera", "image", "video", "music", "mic", "palette", "pen-line",
  "settings", "wrench", "lock", "shield", "eye", "search", "funnel", "gift", "trophy", "book", "graduation-cap", "heart-pulse", "coffee", "car", "truck", "package", "leaf", "flame", "sun", "moon", "cloud",
  "bot", "sparkles", "brain", "code", "monitor", "smartphone", "tag", "bookmark", "bell", "check", "circle-check", "thumbs-up", "hash", "clapperboard", "layers", "network", "handshake", "house", "crown", "gem"];

/** Grade pesquisável. O valor é o que vai para o banco: "lc-<nome>". */
export function SeletorDeIcone({ icone, aoMudar, padrao }: { icone?: string | null; aoMudar: (icone: string) => void; padrao: LucideIcon }) {
  const [nomes, setNomes] = useState<string[] | null>(null);
  const [busca, setBusca] = useState("");
  const [limite, setLimite] = useState(72);
  useEffect(() => { let vivo = true; void import("lucide-react/dynamic").then((m) => { if (vivo) setNomes((m.iconNames as string[]).filter((n) => n.length <= 37)); }); return () => { vivo = false; }; }, []);
  const q = sem(busca);
  const termos = q ? [q.replace(/\s+/g, "-"), ...Object.entries(PT).filter(([k]) => k === q || (q.length > 2 && k.startsWith(q))).flatMap(([, v]) => v.split(" "))] : [];
  const todos = nomes ?? [];
  // Nas traduções o termo vale a partir do começo de uma palavra do nome ("car" não traz "card").
  const achados = q ? todos.filter((n) => n.includes(termos[0]) || termos.slice(1).some((t) => `-${n}-`.includes(`-${t}-`)))
    : [...DESTAQUES.filter((n) => todos.includes(n)), ...todos.filter((n) => !DESTAQUES.includes(n))];
  const atual = nomeDoIcone(icone);
  const celula = (on: boolean) => cn("flex size-8 items-center justify-center rounded-lg text-ink hover:bg-hover max-md:size-10", on && "bg-tint text-tint-ink ring-1 ring-action");
  return (
    <div className="flex w-full min-w-60 flex-col gap-2 p-1">
      <input type="search" aria-label="Pesquisar ícone" placeholder="Pesquisar ícone (ex.: dinheiro, câmera)" value={busca} onChange={(e) => { setBusca(e.target.value); setLimite(72); }} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} className="h-8 w-full rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink max-md:h-10" />
      <div role="group" aria-label="Ícone" className="flex max-h-56 flex-wrap content-start gap-0.5 overflow-y-auto">
        <button type="button" aria-label="Ícone original" title="Ícone original" aria-pressed={foiEscolhido(icone) && !atual} onClick={() => aoMudar(ICONE_PADRAO)} className={celula(!atual)}><IconeEscolhido padrao={padrao} /></button>
        <button type="button" aria-label="Sem ícone" title="Sem ícone" aria-pressed={icone === "nenhum"} onClick={() => aoMudar("nenhum")} className={celula(icone === "nenhum")}><Ban size={16} aria-hidden className="text-faint" /></button>
        {achados.slice(0, limite).map((n) => <button key={n} type="button" aria-label={`Ícone ${n}`} title={n} aria-pressed={n === atual} onClick={() => aoMudar(`lc-${n}`)} className={celula(n === atual)}><IconeEscolhido icone={`lc-${n}`} padrao={padrao} /></button>)}
      </div>
      {nomes === null ? <p className="text-xs text-faint">Carregando ícones…</p> : !achados.length ? <p className="text-xs text-faint">Nenhum ícone com “{busca}”.</p>
        : achados.length > limite ? <button type="button" onClick={() => setLimite(limite + 144)} className="h-8 rounded-lg border border-line text-xs text-muted hover:bg-hover">Mostrar mais ({achados.length - limite})</button> : null}
    </div>
  );
}

export type Visual = { cor: string; icone: string; aparencia: Aparencia | null };

/** Ícone e cor juntos (espaços, pastas, listas e campos). */
export function SeletorVisual({ valor, aoMudar, padrao }: { valor: Visual; aoMudar: (v: Visual) => void; padrao: LucideIcon }) {
  // Escolher só a cor também conta como escolha: sem isso o item continuaria com o desenho original.
  const icone = valor.icone && (foiEscolhido(valor.icone) || valor.icone === "nenhum") ? valor.icone : ICONE_PADRAO;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-3">
        <MarcaVisual cor={valor.cor} aparencia={valor.aparencia} icone={icone} padrao={padrao} size={40} />
        <SeletorDeCor cor={valor.cor} aparencia={valor.aparencia} aoMudar={(cor, aparencia) => aoMudar({ cor, aparencia, icone })} />
      </div>
      <SeletorDeIcone icone={icone} padrao={padrao} aoMudar={(i) => aoMudar({ ...valor, icone: i })} />
    </div>
  );
}
