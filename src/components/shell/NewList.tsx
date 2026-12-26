"use client";

import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Field, Input } from "../ui/field";
import { useToast } from "../ui/toast";
import { useApp } from "./app-context";

export function NewListDialog({ target, onClose }: { target: { space: string; folder: string } | null; onClose: () => void }) {
  const app = useApp();
  const toast = useToast();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setName(""); setError(""); }, [target]);
  const create = () => {
    const n = name.trim();
    const taken = app.spaces.some((s) => s.folders.some((f) => f.lists.some((l) => l.toLowerCase() === n.toLowerCase())));
    if (!n || taken) { setError(n ? "Já existe uma lista com esse nome." : "Dê um nome à lista."); return; }
    app.setSpaces(app.spaces.map((s) => (s.name === target!.space ? { ...s, folders: s.folders.map((f) => (f.name === target!.folder ? { ...f, lists: [...f.lists, n] } : f)) } : s)));
    onClose();
    app.navigate("lista", n);
    toast(`Lista de exemplo criada: ${n}.`);
  };
  return (
    <Dialog open={!!target} onClose={onClose} title={`Nova lista em ${target?.folder ?? ""}`} footer={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={create}>Criar lista</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); create(); }}>
        <Field label="Nome da lista" error={error || undefined} hint="Ela começa só com a visualização Lista. As outras você adiciona quando quiser.">{(p) => <Input {...p} autoFocus value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <button type="submit" className="sr-only" tabIndex={-1}>Criar lista</button>
      </form>
    </Dialog>
  );
}
