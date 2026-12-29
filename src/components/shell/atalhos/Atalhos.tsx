"use client";

/** Os atalhos do topo, ao lado da foto: nova tarefa, central do usuário, notas, gravar tela e voz, lembrete e documento. */
import { AlarmClock, Briefcase, CircleCheckBig, ClipboardList, FileText, LayoutGrid, Mic, PlaySquare, Video } from "lucide-react";
import { useEffect, useState } from "react";
import { carregarMinhaFoto } from "@/lib/atalhos";
import { real } from "@/lib/dados-reais";
import { IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { MenuItem, Popover } from "@/components/ui/menu";
import { useApp } from "../app-context";
import { BlocoDeNotas } from "./BlocoDeNotas";
import { Central, type AbaCentral } from "./Central";
import { EmAndamento, JanelaClipes, PainelTela, PainelVoz } from "./Gravacao";
import { JanelaCriar, type AbaCriar } from "./JanelaCriar";
import { AvisadorDeLembretes } from "./Lembretes";

export function Atalhos({ central, setCentral }: { central: AbaCentral | null; setCentral: (a: AbaCentral | null) => void }) {
  const app = useApp();
  const [criar, setCriar] = useState<AbaCriar | null>(null);
  const [notas, setNotas] = useState(false);
  const [clipes, setClipes] = useState(false);
  // No celular e em telas estreitas as caixas de gravar abrem como janela.
  const [gravar, setGravar] = useState<"voz" | "tela" | null>(null);
  useEffect(() => { if (real()) carregarMinhaFoto(); }, []);
  const verClipes = () => { setGravar(null); setClipes(true); };
  return (
    <>
      <EmAndamento />
      <div className="flex items-center max-xl:hidden" role="group" aria-label="Atalhos">
        <IconButton icon={CircleCheckBig} label="Nova tarefa" onClick={() => setCriar("tarefa")} />
        <IconButton icon={Briefcase} label="Central do usuário" active={!!central} onClick={() => setCentral(central ? null : "tarefas")} />
        <IconButton icon={ClipboardList} label="Bloco de notas" active={notas} aria-pressed={notas} onClick={() => setNotas(!notas)} />
        <Popover label="Gravar tela" align="end" className="w-80 max-md:w-auto" trigger={(p) => <IconButton {...p} icon={Video} label="Gravar tela" />}>
          {(close) => <PainelTela fechar={close} verClipes={verClipes} />}
        </Popover>
        <Popover label="Gravar voz" align="end" className="w-72 max-md:w-auto" trigger={(p) => <IconButton {...p} icon={Mic} label="Gravar voz" />}>
          {(close) => <PainelVoz fechar={close} verClipes={verClipes} />}
        </Popover>
        <IconButton icon={AlarmClock} label="Lembrete" onClick={() => setCriar("lembrete")} />
        <IconButton icon={FileText} label="Novo documento" onClick={() => setCriar("documento")} />
      </div>
      <div className="xl:hidden">
        <Popover label="Atalhos" align="end" role="menu" trigger={(p) => <IconButton {...p} icon={LayoutGrid} label="Atalhos" />}>
          {(close) => {
            const ir = (fn: () => void) => () => { close(); fn(); };
            return (
              <>
                <MenuItem icon={CircleCheckBig} onSelect={ir(() => setCriar("tarefa"))}>Nova tarefa</MenuItem>
                <MenuItem icon={Briefcase} onSelect={ir(() => setCentral("tarefas"))}>Central do usuário</MenuItem>
                <MenuItem icon={ClipboardList} onSelect={ir(() => setNotas(true))}>Bloco de notas</MenuItem>
                <MenuItem icon={Video} onSelect={ir(() => setGravar("tela"))}>Gravar tela</MenuItem>
                <MenuItem icon={Mic} onSelect={ir(() => setGravar("voz"))}>Gravar voz</MenuItem>
                <MenuItem icon={PlaySquare} onSelect={ir(() => setClipes(true))}>Clipes</MenuItem>
                <MenuItem icon={AlarmClock} onSelect={ir(() => setCriar("lembrete"))}>Lembrete</MenuItem>
                <MenuItem icon={FileText} onSelect={ir(() => setCriar("documento"))}>Novo documento</MenuItem>
              </>
            );
          }}
        </Popover>
      </div>
      <Dialog open={!!gravar} onClose={() => setGravar(null)} title={gravar === "voz" ? "Gravar voz" : "Gravar tela"}>
        {gravar === "voz" ? <PainelVoz fechar={() => setGravar(null)} verClipes={verClipes} /> : gravar === "tela" ? <PainelTela fechar={() => setGravar(null)} verClipes={verClipes} /> : null}
      </Dialog>
      <JanelaCriar aba={criar} mudarAba={setCriar} fechar={() => setCriar(null)} verLembretes={() => setCentral("tarefas")} />
      <Central aba={central} mudarAba={setCentral} fechar={() => setCentral(null)} />
      <JanelaClipes aberta={clipes} fechar={() => setClipes(false)} />
      {notas ? <BlocoDeNotas fechar={() => setNotas(false)} /> : null}
      {real() ? <AvisadorDeLembretes /> : null}
    </>
  );
}
