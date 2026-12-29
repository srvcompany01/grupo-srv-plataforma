"use client";

/** "Criar novo" e "Editar campo" do gerenciador. */
import { useState, type ReactNode } from "react";
import { criarCampoNosLocaisAcao, definirLocaisAcao, editarCampoAcao } from "@/acoes/campos-alcance";
import { useApp } from "@/components/shell/app-context";
import { Button } from "@/components/ui/button";
import { Field, Input, SearchInput } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { BotaoCorEmJanela } from "@/components/ui/seletor-cor-janela";
import { SeletorDeIcone } from "@/components/ui/seletor-icone";
import { Catalogo, ConfiguracaoCampo } from "@/componentes/tarefas/GerenciarCampos";
import { Layers3 } from "lucide-react";
import { ICONE_PADRAO, type Aparencia } from "@/dominio/aparencia";
import { aparenciaDe } from "@/lib/aparencia";
// Janela em Radix: o seletor de cor das opções abre por portal e ficaria atrás de um <dialog> nativo.
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/componentes/ui/dialog";
import type { Alcance } from "@/dominio/alcance";
import { CATALOGO_CAMPOS, configuracaoPadrao, type ConfigCampo, type TipoCampoPersonalizado } from "@/dominio/personalizacao";
import { idDaLista } from "@/lib/dados-reais";
import { ambienteDaTarefa } from "@/lib/formula-tarefa";
import type { CampoGestao, DadosGestaoCampos } from "@/servicos/campos-gestao";
import { EditorFormula, erroDaFormula, type ContaDoCampo } from "./EditorFormula";
import { SeletorDeLocais, type Arvore } from "./SeletorDeLocais";

export type Alvo = { tipo: "novo"; locais: Alcance } | { tipo: "editar"; campo: CampoGestao } | { tipo: "locais"; campo: CampoGestao; locais: Alcance };

function Janela({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(aberta) => !aberta && fechar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{titulo}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function DialogoDoCampo({ alvo, arvore, campos, listasDoCampo, fechar, salvo }:
  { alvo: Alvo; arvore: Arvore; campos: DadosGestaoCampos["campos"]; listasDoCampo: Set<string>; fechar: () => void; salvo: () => void }) {
  const app = useApp();
  const toast = useToast();
  const editando = alvo.tipo === "novo" ? null : alvo.campo;
  const [tipo, setTipo] = useState<TipoCampoPersonalizado>(editando?.tipo ?? "text");
  const item = CATALOGO_CAMPOS.find((i) => i.tipo === tipo)!;
  const [nome, setNome] = useState(editando?.nome ?? "");
  const [cor, setCor] = useState(editando?.cor ?? item.cor);
  const [icone, setIcone] = useState(editando?.icone ?? "");
  const efeitoAntes = editando ? aparenciaDe(`campo:${editando.id}`) ?? null : null;
  const [aparencia, setAparencia] = useState<Aparencia | null>(efeitoAntes);
  const efeitoMudou = JSON.stringify(aparencia) !== JSON.stringify(efeitoAntes);
  const [config, setConfig] = useState<ConfigCampo>(editando?.configuracao ?? configuracaoPadrao("text"));
  const [locais, setLocais] = useState<Alcance>(alvo.tipo === "editar" ? {} : alvo.locais);
  const [gravando, setGravando] = useState(false);
  // "Criar novo" começa pela escolha do tipo, com busca.
  const [escolhendo, setEscolhendo] = useState(alvo.tipo === "novo");
  const [buscaTipo, setBuscaTipo] = useState("");

  const conta: ContaDoCampo = { formula: config.formula ?? "", formato: config.formato ?? "auto", decimals: config.decimals };
  const paraConta = campos.filter((c) => c.id !== editando?.id).map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, formula: c.configuracao.formula }));
  // Campo novo exige a fórmula; o antigo, sem texto, continua como era.
  const erroConta = tipo === "formula" && alvo.tipo !== "locais" && (conta.formula || !editando) ? erroDaFormula(conta.formula, paraConta) : null;
  const previas = tipo === "formula" ? app.tasks.filter((t) => !listasDoCampo.size || listasDoCampo.has(idDaLista(t.list) ?? "")).slice(0, 3).map((t) => ({ titulo: t.title, ambiente: ambienteDaTarefa(t, app) })) : [];

  const salvar = async () => {
    if (alvo.tipo !== "locais" && (!nome.trim() || erroConta)) return;
    setGravando(true);
    const icon = icone || item.icone;
    const r = alvo.tipo === "locais" ? await definirLocaisAcao(alvo.campo.id, locais)
      : alvo.tipo === "editar" ? await editarCampoAcao(alvo.campo.id, { nome, cor, icone: icon, configuracao: config, ...(efeitoMudou ? { aparencia } : {}) })
        : await criarCampoNosLocaisAcao({ tipo, nome, cor, icone: icon, configuracao: config, locais, ...(efeitoMudou ? { aparencia } : {}) });
    setGravando(false);
    toast(r?.erro ?? r?.ok ?? "Salvo.");
    if (!r?.erro) { salvo(); fechar(); }
  };
  const titulo = alvo.tipo === "novo" ? "Criar novo campo" : alvo.tipo === "editar" ? "Editar campo" : `Localizações de “${alvo.campo.nome}”`;

  if (escolhendo) {
    return (
      <Janela titulo={titulo} fechar={fechar}>
        <div className="flex flex-col gap-3">
          <SearchInput aria-label="Pesquisar tipos de campo" placeholder="Pesquisar tipos de campo" value={buscaTipo} onChange={(e) => setBuscaTipo(e.target.value)} />
          <Catalogo busca={buscaTipo} onSelect={(i) => { setTipo(i.tipo); setConfig(configuracaoPadrao(i.tipo)); setCor(i.cor); setIcone(""); setEscolhendo(false); }} />
        </div>
      </Janela>
    );
  }

  return (
    <Janela titulo={titulo} fechar={fechar}>
      <form onSubmit={(e) => { e.preventDefault(); void salvar(); }} className="flex flex-col gap-3">
        {alvo.tipo === "novo" ? <p className="flex flex-wrap items-center gap-2 text-xs text-muted"><Button size="sm" onClick={() => setEscolhendo(true)}>← Voltar aos tipos</Button><strong>{item.nome}</strong>{item.descricao}</p> : null}
        {alvo.tipo !== "locais" ? (
          <>
            <Field label="Nome do campo">{(p) => <Input {...p} autoFocus maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />}</Field>
            {tipo === "formula"
              ? <EditorFormula key={editando?.id ?? "novo"} conta={conta} mudar={(c) => setConfig({ ...config, formula: c.formula, formato: c.formato, decimals: c.decimals })} campos={paraConta} previas={previas} />
              : <ConfiguracaoCampo item={item} config={config} onChange={setConfig} campos={campos.filter((c) => c.id !== editando?.id)} />}
            <div className="flex items-center gap-2"><span className="font-medium">Cor e efeito</span><BotaoCorEmJanela rotulo="Cor do campo" cor={cor} aparencia={aparencia} aoMudar={(c, a) => { setCor(c); setAparencia(a); }} /></div>
            <div className="flex flex-col gap-1"><span className="font-medium">Ícone</span><SeletorDeIcone icone={icone || item.icone} padrao={Layers3} aoMudar={(i) => setIcone(i === ICONE_PADRAO ? item.icone : i)} /></div>
          </>
        ) : null}
        {alvo.tipo !== "editar" ? <SeletorDeLocais valor={locais} mudar={setLocais} arvore={arvore} /> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={fechar}>Cancelar</Button>
          <Button type="submit" variant="primary" disabled={gravando || (alvo.tipo !== "locais" && (!nome.trim() || !!erroConta))}>{gravando ? "Salvando…" : alvo.tipo === "novo" ? "Criar campo" : "Salvar"}</Button>
        </div>
      </form>
    </Janela>
  );
}
