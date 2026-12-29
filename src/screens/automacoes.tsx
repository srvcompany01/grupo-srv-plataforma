"use client";

/** Automações da lista com os dados reais: quem executa é o banco, então valem mesmo com a tela fechada. */
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { gravarAutomacoesAcao, type Regra } from "@/acoes/interface-extras";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch } from "@/components/ui/field";
import { useApp } from "@/components/shell/app-context";
import { extrasOk, gravar, listas, pessoas, statusNoBanco } from "@/lib/dados-reais";
import { useStored } from "@/lib/store";

const QUANDO: [string, string][] = [["criada", "Uma tarefa for criada"], ["status", "O status mudar para…"], ["aprovada", "O cliente aprovar o post"], ["vence_hoje", "O vencimento for hoje"], ["concluida", "A tarefa for concluída"]];
const ENTAO: [string, string][] = [["avisar", "avisar o responsável"], ["status", "mudar o status"], ["atribuir", "atribuir a uma pessoa"], ["subtarefa", "criar uma subtarefa"], ["canal", "enviar mensagem no canal da lista"]];
const minusculo = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function AutomacoesReais({ open, onClose, list }: { open: boolean; onClose: () => void; list: string }) {
  const app = useApp();
  const [regras, setRegras] = useStored<Regra[]>(`automacoes:${list}`, []);
  const [quando, setQuando] = useState("criada");
  const [entao, setEntao] = useState("avisar");
  const [statusId, setStatusId] = useState("");
  const [paraStatusId, setParaStatusId] = useState("");
  const [pessoaId, setPessoaId] = useState("");
  const [texto, setTexto] = useState("");
  const status = statusNoBanco(list, app.setupOf(list).statuses ?? app.statuses);
  const gente = [...pessoas].map(([nome, id]) => ({ nome, id }));
  const nomeStatus = (id?: string) => status.find((s) => s.id === id)?.name ?? "status excluído";

  const gravarRegras = (novas: Regra[]) => {
    setRegras(novas);
    void gravar("Automação", async () => { const id = listas.get(list)?.id; return id ? gravarAutomacoesAcao(id, novas) : { erro: "a lista não está gravada." }; });
  };
  const criar = () => {
    const se = statusId || status[0]?.id, para = paraStatusId || status[0]?.id, quem = pessoaId || gente[0]?.id;
    const condicao = quando === "status" ? `o status mudar para ${nomeStatus(se)}` : minusculo(QUANDO.find(([v]) => v === quando)![1]);
    const acao = entao === "status" ? `mudar o status para ${nomeStatus(para)}` : entao === "atribuir" ? `atribuir a ${gente.find((p) => p.id === quem)?.nome}` : ENTAO.find(([v]) => v === entao)![1];
    gravarRegras([...regras, {
      id: crypto.randomUUID(), ligada: true, quando, entao, nome: `Quando ${condicao}, ${acao}`,
      ...(quando === "status" ? { statusId: se } : {}), ...(entao === "status" ? { paraStatusId: para } : {}),
      ...(entao === "atribuir" ? { pessoaId: quem } : {}), ...(["avisar", "subtarefa", "canal"].includes(entao) && texto.trim() ? { texto: texto.trim().slice(0, 200) } : {}),
    }]);
    setTexto("");
  };

  return (
    <Dialog open={open} onClose={onClose} title="Automatizar" footer={<Button variant="primary" onClick={onClose}>Concluir</Button>}>
      {!extrasOk() ? <p className="text-muted">As automações passam a funcionar depois da atualização do banco de dados, que ainda não foi aplicada.</p> : <>
        {regras.length ? <ul className="flex flex-col divide-y divide-line">{regras.map((r) => <li key={r.id} className="flex items-center gap-2 py-1.5"><Switch label={r.texto ? `${r.nome}: “${r.texto}”` : r.nome} checked={r.ligada} onChange={(on) => gravarRegras(regras.map((x) => (x.id === r.id ? { ...x, ligada: on } : x)))} /><IconButton icon={Trash2} label={`Excluir regra ${r.nome}`} size={14} className="ml-auto" onClick={() => gravarRegras(regras.filter((x) => x.id !== r.id))} /></li>)}</ul>
          : <p className="text-muted">Nenhuma regra nesta lista.</p>}
        <form className="mt-3 flex flex-col gap-2 rounded-xl border border-line p-3" onSubmit={(e) => { e.preventDefault(); criar(); }}>
          <p className="font-semibold">Nova regra</p>
          <Field label="Quando">{(p) => <Select {...p} value={quando} onChange={(e) => setQuando(e.target.value)}>{QUANDO.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select>}</Field>
          {quando === "status" ? <Field label="Status que dispara">{(p) => <Select {...p} value={statusId || status[0]?.id} onChange={(e) => setStatusId(e.target.value)}>{status.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field> : null}
          <Field label="Então">{(p) => <Select {...p} value={entao} onChange={(e) => setEntao(e.target.value)}>{ENTAO.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select>}</Field>
          {entao === "status" ? <Field label="Novo status">{(p) => <Select {...p} value={paraStatusId || status[0]?.id} onChange={(e) => setParaStatusId(e.target.value)}>{status.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field> : null}
          {entao === "atribuir" ? <Field label="Pessoa">{(p) => <Select {...p} value={pessoaId || gente[0]?.id} onChange={(e) => setPessoaId(e.target.value)}>{gente.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Select>}</Field> : null}
          {entao === "avisar" || entao === "subtarefa" || entao === "canal" ? <Field label={entao === "subtarefa" ? "Título da subtarefa (opcional)" : "Mensagem (opcional)"}>{(p) => <Input {...p} maxLength={200} value={texto} onChange={(e) => setTexto(e.target.value)} />}</Field> : null}
          <Button type="submit" icon={Plus}>Criar regra</Button>
        </form>
      </>}
    </Dialog>
  );
}
