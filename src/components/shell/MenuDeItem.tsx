"use client";

/**
 * Menu de espaço, pasta e lista da barra lateral (botão direito ou "…") e as janelas que ele abre.
 * Tudo aqui usa o que a plataforma já tem.
 */
import {
  Archive, ArrowDown, ArrowLeft, ArrowUp, Bot, ChevronRight, Columns3, Copy, Download, EyeOff, FileText, FolderInput, FolderPlus, LayoutTemplate,
  Link2, ListPlus, MoreHorizontal, Palette, Pencil, Plus, SquareCheck, Star, StarOff, Tags, Trash2, Users, CircleDot, type LucideIcon,
} from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { acessoDoEspacoAcao, criarEtiquetaDoEspacoAcao, duplicarEspacoAcao, duplicarPastaAcao, mudarVisualAcao, type AcessoDoEspaco } from "@/acoes/barra";
import { moverEspaco } from "@/acoes/config/espacos";
import { duplicarListaNavegacao, excluirItemNavegacao, moverItemNavegacao } from "@/acoes/navegacao";
import { Toaster } from "@/componentes/ui/sonner";
import { foiEscolhido, ICONE_PADRAO, type Aparencia } from "@/dominio/aparencia";
import { aparenciaDe } from "@/lib/aparencia";
import { alternarNaBarra, type Barra } from "@/lib/barra-lateral";
import { aposGravar, etiquetaCriada, etiquetasDoEspaco, mudarEtiquetaDoEspaco, prepararSemPasta, real, refDeExemplo, refDoAlvo, salvarAparencia, subEspacos, type Alvo } from "@/lib/dados-reais";
import { touch, useVersion } from "@/lib/store";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Field, Input, Select } from "../ui/field";
import { Flutuante } from "../ui/flutuante";
import { MenuItem } from "../ui/menu";
import { BotaoCor } from "../ui/seletor-cor";
import { SeletorVisual, type Visual } from "../ui/seletor-icone";
import { useToast } from "../ui/toast";
import { useApp } from "./app-context";
import { chaveDoItem, COR_DO_ITEM } from "./marca";

// Carregados só quando abertos (e sem ciclo entre a barra lateral e as telas).
const ImportCsv = lazy(() => import("@/screens/lista").then((m) => ({ default: m.ImportCsv })));
const AutomacoesReais = lazy(() => import("@/screens/automacoes").then((m) => ({ default: m.AutomacoesReais })));
const ViewTemplates = lazy(() => import("@/screens/visualizacoes").then((m) => ({ default: m.ViewTemplates })));
const MembrosEspaco = lazy(() => import("@/app/(interface)/(app)/config/espacos/Espacos").then((m) => ({ default: m.MembrosEspaco })));

export type Pedido = { alvo: Alvo; x: number; y: number; n: number };
type Vista = "raiz" | "criar" | "mais" | "importar" | "modelos" | { escolher: string; fazer: (lista: string) => void };
type Tela = "menu" | "renomear" | "nova-pasta" | "nova-lista" | "visual" | "etiquetas" | "mover" | "duplicar" | "arquivar" | "excluir" | "acesso"
  | { automacoes: string } | { csv: string } | { modelos: string };

const TIPO = { espaco: "espaço", pasta: "pasta", lista: "lista" } as const;
const NO_BANCO = { espaco: "space", pasta: "folder", lista: "list" } as const;
const igual = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "accent" }) === 0;
const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function MenuDeItem({ pedido, prefs, icone, fechar, onGo }: { pedido: Pedido; prefs: Barra; icone: LucideIcon; fechar: () => void; onGo?: () => void }) {
  const app = useApp();
  const toast = useToast();
  const ancora = useRef<HTMLSpanElement>(null);
  const corpo = useRef<HTMLDivElement>(null);
  const [tela, setTela] = useState<Tela>("menu");
  const [vista, setVista] = useState<Vista>("raiz");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  const { alvo } = pedido;
  const { tipo, espaco } = alvo;
  const nome = alvo.lista ?? alvo.pasta ?? espaco;
  const id = refDoAlvo(alvo)?.id;
  const chave = chaveDoItem(alvo);
  const no = app.spaces.find((s) => s.name === espaco);
  const pasta = no?.folders.find((f) => f.name === alvo.pasta);
  const listasDentro = tipo === "lista" ? [alvo.lista!] : tipo === "pasta" ? pasta?.lists ?? [] : no?.folders.flatMap((f) => f.lists) ?? [];
  const admin = app.role === "Administrador";
  const favorito = tipo === "lista" ? app.setupOf(alvo.lista!).favorite : prefs.favoritos.includes(chave);
  const oArtigo = tipo === "espaco" ? "o" : "a";

  useEffect(() => {
    if (vista !== "raiz") corpo.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
  }, [vista]);

  const sair = () => { onGo?.(); fechar(); };
  const abrir = (t: Tela) => { setErro(""); setTela(t); };
  /** Numa lista age direto; em espaço e pasta pergunta em qual lista. */
  const emUmaLista = (titulo: string, fazer: (lista: string) => void) => (tipo === "lista" ? fazer(alvo.lista!) : setVista({ escolher: titulo, fazer }));
  const noAtual = () => {
    const p = app.param.split("|")[0];
    return tipo === "lista" ? app.screen === "lista" && p === nome
      : tipo === "pasta" ? (app.screen === "pasta" && app.param === `${espaco}|${nome}`) || (app.screen === "lista" && listasDentro.includes(p))
      : ((app.screen === "espaco" || app.screen === "pasta") && p === espaco) || (app.screen === "lista" && listasDentro.includes(p));
  };

  /** Ação no banco: espera o que está na fila, mostra o erro na própria janela. */
  const executar = async (acao: (id: string) => Promise<{ ok?: string; erro?: string } | null>, depois: () => void) => {
    if (!real()) { setErro("Disponível com o banco ligado."); return; }
    setOcupado(true);
    setErro("");
    await aposGravar();
    const alvoId = refDoAlvo(alvo)?.id;
    const r = alvoId ? await acao(alvoId).catch(() => ({ erro: "Não foi possível concluir. Tente de novo." })) : { erro: "Este item ainda não está gravado. Tente de novo em instantes." };
    setOcupado(false);
    if (r?.erro) { setErro(r.erro); toast(r.erro); return; }
    depois();
  };
  /** A estrutura mudou no banco: a página é buscada de novo. */
  const recarregar = (saiuDaTela = false) => { if (saiuDaTela && noAtual()) window.location.assign("/"); else window.location.reload(); };

  const copiarLink = async () => {
    const param = id ?? (tipo === "pasta" ? `${espaco}|${nome}` : nome);
    const url = `${window.location.origin}/${tipo}~${encodeURIComponent(param)}`;
    try { await navigator.clipboard.writeText(url); toast("Link copiado."); } catch { window.prompt("Copie o link:", url); }
    fechar();
  };
  const favoritar = () => {
    if (tipo === "lista") app.setSetup(alvo.lista!, { favorite: !favorito }); else alternarNaBarra("favoritos", chave);
    toast(favorito ? `${nome} saiu dos favoritos.` : `${nome} está nos favoritos.`);
    fechar();
  };
  const ocultar = () => {
    alternarNaBarra("ocultos", chave);
    toast(`${nome} saiu da barra lateral. Para trazer de volta, use “Ocultos” no fim da lista de espaços.`);
    fechar();
  };

  /* ---------- Menu ---------- */
  const item = (icon: LucideIcon, texto: string, onSelect: () => void, mais?: boolean) => (
    <MenuItem icon={icon} onSelect={onSelect} hint={mais ? <ChevronRight size={14} aria-hidden /> : undefined}>{texto}</MenuItem>
  );
  const linha = <div role="separator" className="my-1 border-t border-line" />;
  const voltar = (titulo: string) => <><MenuItem icon={ArrowLeft} onSelect={() => setVista("raiz")}>{titulo}</MenuItem>{linha}</>;
  let menu: ReactNode;
  if (vista === "raiz") {
    menu = (
      <>
        {item(favorito ? StarOff : Star, favorito ? "Tirar dos favoritos" : "Favorito", favoritar)}
        {item(Pencil, "Renomear", () => abrir("renomear"))}
        {item(Link2, "Copiar link", () => void copiarLink())}
        {linha}
        {item(Plus, "Criar novo", () => setVista("criar"), true)}
        {item(Palette, "Cor e ícone", () => abrir("visual"))}
        {item(Bot, "Automações", () => emUmaLista("Automações de qual lista?", (l) => abrir({ automacoes: l })), tipo !== "lista")}
        {item(Columns3, "Campos personalizados", () => { app.navigate("campos-personalizados"); sair(); })}
        {item(CircleDot, "Status de tarefas", () => emUmaLista("Status de qual lista?", (l) => { app.openStatuses(l); sair(); }), tipo !== "lista")}
        {item(Tags, "Etiquetas", () => abrir("etiquetas"))}
        {item(MoreHorizontal, "Mais", () => setVista("mais"), true)}
        {linha}
        {item(Download, "Importações", () => setVista("importar"), true)}
        {item(LayoutTemplate, "Modelos", () => setVista("modelos"), true)}
        {linha}
        <MenuItem icon={EyeOff} onSelect={ocultar}><span className="block">Ocultar {TIPO[tipo]}</span><span className="block whitespace-normal text-xs text-faint">Você continua com acesso; só some da sua barra lateral.</span></MenuItem>
        {linha}
        {tipo === "espaco" && !admin ? <p className="px-2 py-1 text-xs text-faint">Duplicar, arquivar e excluir um espaço: só administrador.</p> : (
          <>
            {item(Copy, "Duplicar", () => abrir("duplicar"))}
            {item(Archive, "Arquivar", () => abrir("arquivar"))}
            <MenuItem icon={Trash2} onSelect={() => abrir("excluir")}><span className="text-bad">Excluir</span></MenuItem>
          </>
        )}
        <button type="button" role="menuitem" onClick={() => abrir("acesso")} className="mt-1.5 flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#d6246e] px-3 font-medium text-white hover:bg-[#bd1d60] max-md:min-h-11">
          <Users size={15} aria-hidden />Compartilhamento e permissões
        </button>
      </>
    );
  } else if (vista === "criar") {
    menu = (
      <>
        {voltar("Criar novo")}
        {tipo === "espaco" ? <>{item(FolderPlus, "Pasta", () => abrir("nova-pasta"))}{item(ListPlus, "Lista", () => abrir("nova-lista"))}</> : null}
        {tipo === "pasta" ? item(ListPlus, "Lista", () => { app.newList(espaco, alvo.pasta!); sair(); }) : null}
        {tipo === "lista" ? item(SquareCheck, "Tarefa", () => { app.openCreate(alvo.lista); sair(); }) : null}
        {tipo === "lista" ? item(FileText, "Documento", () => { app.navigate("editor-de-documento", `novo|${alvo.lista}`); sair(); }) : null}
      </>
    );
  } else if (vista === "mais") {
    const mover = (direcao: -1 | 1) => void executar((x) => moverEspaco(x, direcao), () => recarregar());
    menu = (
      <>
        {voltar("Mais")}
        {tipo !== "espaco" ? item(FolderInput, "Mover para…", () => abrir("mover"))
          : admin ? <>{item(ArrowUp, "Subir espaço", () => mover(-1))}{item(ArrowDown, "Descer espaço", () => mover(1))}</>
          : <p className="px-2 py-1 text-xs text-faint">Só o administrador muda a ordem dos espaços.</p>}
      </>
    );
  } else if (vista === "importar") {
    menu = <>{voltar("Importações")}{item(Download, "Importar tarefas de CSV", () => emUmaLista("Importar para qual lista?", (l) => abrir({ csv: l })), tipo !== "lista")}</>;
  } else if (vista === "modelos") {
    menu = (
      <>
        {voltar("Modelos")}
        {item(LayoutTemplate, "Modelos de visualização", () => emUmaLista("Aplicar em qual lista?", (l) => abrir({ modelos: l })), tipo !== "lista")}
        {item(SquareCheck, "Nova tarefa de um modelo", () => emUmaLista("Criar em qual lista?", (l) => { app.openCreate(l); sair(); }), tipo !== "lista")}
      </>
    );
  } else {
    menu = (
      <>
        {voltar(vista.escolher)}
        {listasDentro.length ? listasDentro.map((l) => <MenuItem key={l} onSelect={() => vista.fazer(l)}>{l}</MenuItem>) : <p className="px-2 py-1 text-xs text-faint">Não há nenhuma lista aqui. Crie uma primeiro.</p>}
      </>
    );
  }

  const janela = typeof tela === "string" ? tela : null;
  return (
    <>
      <span ref={ancora} aria-hidden style={{ position: "fixed", left: pedido.x, top: pedido.y, width: 0, height: 0 }} />
      <Flutuante ancora={ancora} aberto={tela === "menu"} fechar={fechar} role="menu" label={`Opções de ${nome}`} className="!max-h-[85vh] w-72">
        <div ref={corpo}>
          {menu}
          {erro ? <p role="alert" className="px-2 py-1 text-xs text-bad">{erro}</p> : null}
        </div>
      </Flutuante>

      {janela === "renomear" || janela === "nova-pasta" || janela === "nova-lista" ? <JanelaDeNome modo={janela} alvo={alvo} fechar={fechar} onGo={onGo} /> : null}
      {janela === "visual" ? <JanelaVisual alvo={alvo} icone={icone} fechar={fechar} executar={executar} ocupado={ocupado} erro={erro} /> : null}
      {janela === "etiquetas" ? <JanelaEtiquetas espaco={espaco} fechar={fechar} /> : null}
      {janela === "mover" ? <JanelaMover alvo={alvo} fechar={fechar} executar={executar} ocupado={ocupado} erro={erro} recarregar={() => recarregar()} /> : null}
      {janela === "acesso" ? <JanelaAcesso alvo={alvo} fechar={fechar} copiarLink={() => void copiarLink()} /> : null}

      {janela === "duplicar" || janela === "arquivar" || janela === "excluir" ? (() => {
        const pastas = no?.folders.filter((f) => f.name !== "Sem pasta").length ?? 0;
        const filhos = tipo === "espaco" ? subEspacos(espaco) : [];
        const listas = [...listasDentro, ...filhos.flatMap((n) => app.spaces.find((s) => s.name === n)?.folders.flatMap((f) => f.lists) ?? [])];
        const tarefas = app.allTasks.filter((t) => listas.includes(t.list)).length;
        const vai = [filhos.length ? contar(filhos.length, "sub-espaço", "sub-espaços") : "", tipo === "espaco" && pastas ? contar(pastas, "pasta", "pastas") : "",
          tipo !== "lista" ? contar(listas.length, "lista", "listas") : "", contar(tarefas, "tarefa", "tarefas")].filter(Boolean).join(", ");
        const confirmar = () => {
          if (janela === "duplicar") {
            void executar((x) => (tipo === "lista" ? duplicarListaNavegacao(x) : tipo === "pasta" ? duplicarPastaAcao(x) : duplicarEspacoAcao(x)), () => recarregar());
          } else void executar((x) => excluirItemNavegacao({ tipo: NO_BANCO[tipo], id: x }), () => recarregar(true));
        };
        const titulo = janela === "duplicar" ? "Duplicar" : janela === "arquivar" ? "Arquivar" : "Excluir";
        return (
          <Dialog open onClose={fechar} title={`${titulo} “${nome}”?`} footer={<><Button onClick={fechar}>Cancelar</Button><Button variant={janela === "duplicar" ? "primary" : "danger"} loading={ocupado} onClick={confirmar}>{titulo}</Button></>}>
            {janela === "duplicar" ? (
              <p>Cria uma cópia com a mesma estrutura ({tipo === "lista" ? "status e campos" : tipo === "pasta" ? "listas, status e campos" : "pessoas, etiquetas, campos, pastas, listas e status"}). <strong>As tarefas não são copiadas.</strong>{filhos.length ? " Os sub-espaços também não." : ""}</p>
            ) : (
              <>
                <p>{janela === "excluir" ? "Vão junto" : "Saem das telas junto"}: <strong>{vai}</strong>.</p>
                <p className="mt-2 text-muted">A plataforma não apaga nada em definitivo: {oArtigo} {TIPO[tipo]} e o que está dentro somem das telas e continuam guardados no banco. Por isso “Excluir” e “Arquivar” têm o mesmo efeito, e ainda não há tela para restaurar.</p>
              </>
            )}
            {erro ? <p role="alert" className="mt-2 text-bad">{erro}</p> : null}
          </Dialog>
        );
      })() : null}

      <Suspense fallback={null}>
        {typeof tela === "object" && "automacoes" in tela ? (real() ? <AutomacoesReais open onClose={fechar} list={tela.automacoes} /> : <Dialog open onClose={fechar} title="Automações"><p>Disponível com o banco ligado.</p></Dialog>) : null}
        {typeof tela === "object" && "csv" in tela ? <ImportCsv open onClose={fechar} list={tela.csv} /> : null}
        {typeof tela === "object" && "modelos" in tela ? (
          <ViewTemplates open onClose={fechar} views={app.setupOf(tela.modelos).views}
            onApply={(ids) => app.setSetup(tela.modelos, { views: [...new Set([...app.setupOf(tela.modelos).views, ...ids])] })} />
        ) : null}
      </Suspense>
    </>
  );
}

/* ---------- Renomear, pasta nova e lista nova ---------- */
function JanelaDeNome({ modo, alvo, fechar, onGo }: { modo: "renomear" | "nova-pasta" | "nova-lista"; alvo: Alvo; fechar: () => void; onGo?: () => void }) {
  const app = useApp();
  const toast = useToast();
  const atual = alvo.lista ?? alvo.pasta ?? alvo.espaco;
  const [nome, setNome] = useState(modo === "renomear" ? atual : "");
  const [erro, setErro] = useState("");
  const salvar = () => {
    const n = nome.trim();
    if (!n) return setErro("Escreva um nome.");
    if (modo === "renomear" && n === atual) return fechar();
    const todasAsListas = app.spaces.flatMap((s) => s.folders.flatMap((f) => f.lists));
    const espaco = app.spaces.find((s) => s.name === alvo.espaco)!;
    const usados = modo === "nova-pasta" || (modo === "renomear" && alvo.tipo === "pasta") ? espaco.folders.map((f) => f.name)
      : modo === "renomear" && alvo.tipo === "espaco" ? app.spaces.map((s) => s.name) : todasAsListas;
    if (usados.some((x) => x !== (modo === "renomear" ? atual : undefined) && igual(x, n))) return setErro("Já existe um item com esse nome.");
    if (n.includes("|") || n.includes("~")) return setErro("Não use os caracteres | e ~ no nome.");
    const [antes, resto] = [app.param.split("|")[0], app.param.split("|").slice(1)];
    if (modo === "nova-pasta") {
      app.setSpaces(app.spaces.map((s) => (s === espaco ? { ...s, folders: [...s.folders, { name: n, lists: [] }] } : s)));
      toast(`Pasta criada: ${n}.`);
    } else if (modo === "nova-lista") {
      prepararSemPasta(alvo.espaco);
      const soltas = espaco.folders.some((f) => f.name === "Sem pasta") ? espaco.folders : [...espaco.folders, { name: "Sem pasta", lists: [] }];
      app.setSpaces(app.spaces.map((s) => (s === espaco ? { ...s, folders: soltas.map((f) => (f.name === "Sem pasta" ? { ...f, lists: [...f.lists, n] } : f)) } : s)));
      app.navigate("lista", n);
      onGo?.();
      toast(`Lista criada: ${n}.`);
    } else if (alvo.tipo === "lista") {
      app.renameList(atual, n);
      if (app.screen === "lista" && antes === atual) app.navigate("lista", [n, ...resto].join("|"));
    } else if (alvo.tipo === "pasta") {
      app.setSpaces(app.spaces.map((s) => (s === espaco ? { ...s, folders: s.folders.map((f) => (f.name === atual ? { ...f, name: n } : f)) } : s)));
      if (app.screen === "pasta" && app.param === `${alvo.espaco}|${atual}`) app.navigate("pasta", `${alvo.espaco}|${n}`);
    } else {
      app.setSpaces(app.spaces.map((s) => (s === espaco ? { ...s, name: n } : s)));
      if ((app.screen === "espaco" || app.screen === "pasta") && antes === atual) app.navigate(app.screen, [n, ...resto].join("|"));
    }
    fechar();
  };
  const titulo = modo === "renomear" ? `Renomear ${TIPO[alvo.tipo]}` : modo === "nova-pasta" ? `Nova pasta em ${alvo.espaco}` : `Nova lista em ${alvo.espaco}`;
  return (
    <Dialog open onClose={fechar} title={titulo} footer={<><Button onClick={fechar}>Cancelar</Button><Button variant="primary" onClick={salvar}>{modo === "renomear" ? "Salvar" : "Criar"}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); salvar(); }}>
        <Field label="Nome" error={erro || undefined}>{(p) => <Input {...p} autoFocus maxLength={120} value={nome} onChange={(e) => { setNome(e.target.value); setErro(""); }} />}</Field>
      </form>
    </Dialog>
  );
}

type Executar = (acao: (id: string) => Promise<{ ok?: string; erro?: string } | null>, depois: () => void) => Promise<void>;

/* ---------- Cor e ícone ---------- */
function JanelaVisual({ alvo, icone, fechar, executar, ocupado, erro }: { alvo: Alvo; icone: LucideIcon; fechar: () => void; executar: Executar; ocupado: boolean; erro: string }) {
  const ref = refDoAlvo(alvo);
  const chave = chaveDoItem(alvo);
  const [valor, setValor] = useState<Visual>(() => ({
    cor: foiEscolhido(ref?.icone) && ref?.cor ? ref.cor : COR_DO_ITEM[alvo.tipo],
    icone: ref?.icone ?? "",
    aparencia: (aparenciaDe(chave) ?? null) as Aparencia | null,
  }));
  const salvar = () => {
    const novo = foiEscolhido(valor.icone) || valor.icone === "nenhum" ? valor.icone : ICONE_PADRAO;
    const aplicar = () => {
      Object.assign(real() ? refDoAlvo(alvo)! : refDeExemplo(alvo), { cor: valor.cor, icone: novo });
      salvarAparencia(chave, valor.aparencia);
      touch();
      fechar();
    };
    if (!real()) return aplicar();
    void executar((id) => mudarVisualAcao(alvo.tipo, id, valor.cor, novo), aplicar);
  };
  return (
    <Dialog open onClose={fechar} title={`Cor e ícone de ${alvo.lista ?? alvo.pasta ?? alvo.espaco}`} footer={<><Button onClick={fechar}>Cancelar</Button><Button variant="primary" loading={ocupado} onClick={salvar}>Salvar</Button></>}>
      <SeletorVisual valor={valor} aoMudar={setValor} padrao={icone} />
      {erro ? <p role="alert" className="mt-2 text-bad">{erro}</p> : null}
    </Dialog>
  );
}

/* ---------- Etiquetas do espaço ---------- */
function LinhaEtiqueta({ etiqueta, usados, listas }: { etiqueta: { espacoId: string; nome: string; cor: string; chave: string }; usados: string[]; listas: string[] }) {
  const app = useApp();
  const toast = useToast();
  const [nome, setNome] = useState(etiqueta.nome);
  const gravarNome = () => {
    const n = nome.trim();
    if (!n || n === etiqueta.nome) return setNome(etiqueta.nome);
    if (usados.some((x) => x !== etiqueta.nome && igual(x, n))) { toast("Já existe uma etiqueta com esse nome."); return setNome(etiqueta.nome); }
    mudarEtiquetaDoEspaco(etiqueta.espacoId, etiqueta.nome, n, etiqueta.cor, aparenciaDe(etiqueta.chave) ?? null);
    listas.forEach((l) => app.renameTag(l, etiqueta.nome, n));
  };
  return (
    <li className="flex items-center gap-2">
      <BotaoCor rotulo={`Cor da etiqueta ${etiqueta.nome}`} cor={etiqueta.cor} aparencia={aparenciaDe(etiqueta.chave)} aoConcluir={(cor, a) => mudarEtiquetaDoEspaco(etiqueta.espacoId, etiqueta.nome, etiqueta.nome, cor, a)} />
      <Input aria-label={`Nome da etiqueta ${etiqueta.nome}`} value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)} onBlur={gravarNome} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
    </li>
  );
}

function JanelaEtiquetas({ espaco, fechar }: { espaco: string; fechar: () => void }) {
  useVersion();
  const app = useApp();
  const id = refDoAlvo({ tipo: "espaco", espaco })?.id;
  const etiquetas = id ? etiquetasDoEspaco(id) : [];
  const listas = app.spaces.find((s) => s.name === espaco)?.folders.flatMap((f) => f.lists) ?? [];
  const [nova, setNova] = useState<{ nome: string; cor: string; aparencia: Aparencia | null }>({ nome: "", cor: "#6e56cf", aparencia: null });
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const criar = async () => {
    const n = nova.nome.trim();
    if (!n || !id) return;
    if (etiquetas.some((e) => igual(e.nome, n))) return setErro("Já existe uma etiqueta com esse nome.");
    setOcupado(true);
    const r = await criarEtiquetaDoEspacoAcao(id, n, nova.cor).catch(() => ({ erro: "Não foi possível criar." }));
    setOcupado(false);
    if (r?.erro) return setErro(r.erro);
    etiquetaCriada(id, n, nova.cor, nova.aparencia);
    setNova({ ...nova, nome: "" });
  };
  return (
    <Dialog open onClose={fechar} title={`Etiquetas de ${espaco}`} footer={<Button onClick={fechar}>Fechar</Button>}>
      {!id ? <p>{real() ? "Este item não está num espaço gravado, por isso não tem etiquetas." : "Disponível com o banco ligado."}</p> : (
        <>
          <p className="mb-3 text-muted">As etiquetas são do espaço e valem para todas as listas dele.</p>
          <ul className="flex flex-col gap-2">{etiquetas.map((e) => <LinhaEtiqueta key={e.chave} etiqueta={e} usados={etiquetas.map((x) => x.nome)} listas={listas} />)}</ul>
          {etiquetas.length ? null : <p className="text-faint">Nenhuma etiqueta ainda.</p>}
          <form onSubmit={(e) => { e.preventDefault(); void criar(); }} className="mt-3 flex items-center gap-2 border-t border-line pt-3">
            <BotaoCor rotulo="Cor da etiqueta nova" cor={nova.cor} aparencia={nova.aparencia} aoMudar={(cor, aparencia) => setNova((v) => ({ ...v, cor, aparencia }))} />
            <Input aria-label="Nome da etiqueta nova" placeholder="Etiqueta nova" maxLength={40} value={nova.nome} onChange={(e) => { setNova({ ...nova, nome: e.target.value }); setErro(""); }} />
            <Button type="submit" variant="primary" loading={ocupado} disabled={!nova.nome.trim()}>Criar</Button>
          </form>
          {erro ? <p role="alert" className="mt-2 text-bad">{erro}</p> : null}
        </>
      )}
    </Dialog>
  );
}

/* ---------- Mover pasta ou lista ---------- */
function JanelaMover({ alvo, fechar, executar, ocupado, erro, recarregar }: { alvo: Alvo; fechar: () => void; executar: Executar; ocupado: boolean; erro: string; recarregar: () => void }) {
  const app = useApp();
  const destinos = app.spaces.flatMap((s) => {
    const espacoId = refDoAlvo({ tipo: "espaco", espaco: s.name })?.id;
    if (!espacoId) return [];
    const noEspaco = { valor: `space:${espacoId}`, texto: alvo.tipo === "pasta" ? s.name : `${s.name} (fora de pastas)` };
    if (alvo.tipo === "pasta") return s.name === alvo.espaco ? [] : [noEspaco];
    return [noEspaco, ...s.folders.flatMap((f) => {
      const pastaId = refDoAlvo({ tipo: "pasta", espaco: s.name, pasta: f.name })?.id;
      return pastaId && !(s.name === alvo.espaco && f.name === alvo.pasta) ? [{ valor: `folder:${pastaId}`, texto: `${s.name} / ${f.name}` }] : [];
    })];
  });
  const [destino, setDestino] = useState("");
  const mover = () => {
    const [tipo, id] = destino.split(":") as ["space" | "folder", string];
    void executar((x) => moverItemNavegacao({ tipo: alvo.tipo === "pasta" ? "folder" : "list", id: x, alvo: { tipo, id } }), recarregar);
  };
  return (
    <Dialog open onClose={fechar} title={`Mover ${alvo.lista ?? alvo.pasta}`} footer={<><Button onClick={fechar}>Cancelar</Button><Button variant="primary" loading={ocupado} disabled={!destino} onClick={mover}>Mover</Button></>}>
      {destinos.length ? <Field label="Para onde">{(p) => <Select {...p} value={destino} onChange={(e) => setDestino(e.target.value)}><option value="">Escolha o destino…</option>{destinos.map((d) => <option key={d.valor} value={d.valor}>{d.texto}</option>)}</Select>}</Field> : <p>Não há outro lugar para onde mover.</p>}
      {erro ? <p role="alert" className="mt-2 text-bad">{erro}</p> : null}
    </Dialog>
  );
}

/* ---------- Compartilhamento e permissões ---------- */
function JanelaAcesso({ alvo, fechar, copiarLink }: { alvo: Alvo; fechar: () => void; copiarLink: () => void }) {
  const [dados, setDados] = useState<AcessoDoEspaco | null>(null);
  const [erro, setErro] = useState("");
  const id = refDoAlvo({ tipo: "espaco", espaco: alvo.espaco })?.id;
  const buscar = () => {
    if (!id) return setErro(real() ? "Este item não está num espaço gravado." : "Disponível com o banco ligado.");
    acessoDoEspacoAcao(id).then((r) => (r ? setDados(r) : setErro("Você não tem acesso a este espaço.")), () => setErro("Não foi possível carregar os membros."));
  };
  useEffect(buscar, [id]);
  return (
    <Dialog open onClose={fechar} title={`Compartilhamento de ${alvo.lista ?? alvo.pasta ?? alvo.espaco}`} footer={<><Button icon={Link2} onClick={copiarLink}>Copiar link</Button><Button onClick={fechar}>Fechar</Button></>}>
      <p className="text-muted">O acesso é definido no espaço: quem é membro de <strong>{alvo.espaco}</strong> vê as pastas e listas dele. O link só abre para quem já tem acesso.</p>
      {erro ? <p role="alert" className="mt-2 text-bad">{erro}</p> : null}
      {!dados && !erro ? <p className="mt-2 text-faint">Carregando…</p> : null}
      {dados ? (
        dados.podeGerir ? (
          <Suspense fallback={null}><MembrosEspaco key={dados.espaco.membros.length} espaco={dados.espaco} equipe={dados.equipe} podePromover={dados.admin} aoMudar={buscar} /></Suspense>
        ) : (
          <>
            <ul className="mt-2 flex flex-col gap-1">{dados.espaco.membros.map((m) => <li key={m.id}>{m.nome}{m.papel === "gestor" ? <span className="text-faint"> · gestor</span> : null}</li>)}</ul>
            <p className="mt-2 text-xs text-faint">Só o gestor do espaço ou um administrador muda os membros.</p>
          </>
        )
      ) : null}
      <Toaster position="bottom-right" />
    </Dialog>
  );
}
