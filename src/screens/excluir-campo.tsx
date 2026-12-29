"use client";

/** A confirmação de excluir um campo de vez: apaga o campo e os valores em todas as listas. */
import { useStored } from "@/lib/store";
import { STANDARD_OPTIONS } from "@/lib/lists";
import { useToast } from "@/components/ui/toast";
import { useApp } from "@/components/shell/app-context";
import { Confirm } from "@/components/blocks";

const AVISO = "O campo e todos os valores preenchidos nele são apagados em todas as listas. Não dá para desfazer.";

export function ExcluirCampo({ campo, fechar }: { campo: { id: string; name: string } | null; fechar: () => void }) {
  const app = useApp();
  const toast = useToast();
  return (
    <Confirm open={!!campo} title="Excluir campo de vez" action="Excluir de vez" onClose={fechar}
      text={`Excluir “${campo?.name ?? ""}” de vez? ${AVISO} Para só tirar de uma lista e guardar os valores, use “Remover desta lista”.`}
      onConfirm={() => { const c = campo!; void app.deleteField(c.id).then((ok) => { if (ok) toast(`Campo “${c.name}” excluído.`); }); }} />
  );
}

/** Formato e Departamento: saem de toda a plataforma e os valores são apagados. */
export function ExcluirCampoPadrao({ campo, fechar }: { campo: "format" | "department" | null; fechar: () => void }) {
  const app = useApp();
  const toast = useToast();
  const [padrao, setPadrao] = useStored("opcoesPadrao", STANDARD_OPTIONS);
  const nome = campo ? padrao[campo].name : "";
  const excluir = () => {
    if (!campo) return;
    if (app.role !== "Administrador") { toast("Só o administrador pode excluir um campo de vez."); return; }
    setPadrao({ ...padrao, [campo]: { ...padrao[campo], excluido: true } });
    app.allTasks.filter((t) => t[campo]).forEach((t) => app.patchTask(t.id, { [campo]: "" }));
    toast(`Campo “${nome}” excluído.`);
  };
  return <Confirm open={!!campo} title="Excluir campo de vez" action="Excluir de vez" onClose={fechar} text={`Excluir “${nome}” de vez? ${AVISO}`} onConfirm={excluir} />;
}
