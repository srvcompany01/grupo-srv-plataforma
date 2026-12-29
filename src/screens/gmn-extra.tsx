"use client";

import { Copy, Radar } from "lucide-react";
import { useState } from "react";
import { Table } from "@/components/blocks";
import { Chart } from "@/components/blocks/chart";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Select } from "@/components/ui/field";
import { Card } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { clientOf } from "@/lib/example";
import { copyText } from "./cliente";

export function CardDeAvaliacao({ id }: { id: string }) {
  const toast = useToast();
  const link = `https://search.google.com/local/writereview?placeid=exemplo-${id}`;
  return (
    <>
      <Card title="Card de avaliação">
        <div className="flex flex-wrap items-center gap-3">
          <svg role="img" aria-label="QR Code de exemplo para avaliar no Google" viewBox="0 0 11 11" className="size-32 rounded-lg border border-line bg-white p-2">{Array.from({ length: 121 }, (_, i) => ((i * 7 + id.length * 3) % 5 < 2 ? <rect key={i} x={i % 11} y={Math.floor(i / 11)} width="1" height="1" fill="#000" /> : null))}</svg>
          <div className="min-w-40 flex-1"><p className="text-muted">Mande no WhatsApp ou imprima no balcão: o cliente cai direto na tela de dar estrelas.</p><p className="my-1 truncate rounded-lg bg-subtle px-2 py-1 text-xs">{link}</p><div className="flex gap-2"><Button size="sm" icon={Copy} onClick={() => copyText(link, toast)}>Copiar link</Button><Button size="sm" variant="ghost" onClick={() => window.open(`https://api.qrserver.com/v1/create-qr-code/?size=1000x1000&data=${encodeURIComponent(link)}`, "_blank", "noreferrer")}>Baixar QR em alta</Button></div></div>
        </div>
      </Card>
      <Card title="Evolução das avaliações"><Chart title="Número de avaliações" labels={["Jul", "Ago", "Set", "Out", "Nov", "Dez"]} series={[{ name: "Avaliações", values: [142, 158, 171, 186, 199, 214] }]} /></Card>
      <Card title="Você contra os concorrentes">
        <Table label="Comparativo" rows={[{ id: "nota", item: "Nota", eu: "4,8", a: "4,5", b: "4,6", c: "4,2" }, { id: "av", item: "Avaliações", eu: "214", a: "310", b: "98", c: "145" }, { id: "fotos", item: "Fotos", eu: "36", a: "52", b: "20", c: "31" }, { id: "saude", item: "Saúde do perfil", eu: "82", a: "74", b: "69", c: "61" }]}
          columns={[{ id: "i", name: "", label: "Item", render: (r) => r.item }, { id: "eu", name: clientOf(id)?.name ?? "Cliente", render: (r) => <strong>{r.eu}</strong> }, { id: "a", name: "Concorrente A", render: (r) => r.a }, { id: "b", name: "Concorrente B", render: (r) => r.b }, { id: "c", name: "Concorrente C", render: (r) => r.c }]} />
      </Card>
    </>
  );
}

export function NovaVarredura() {
  const toast = useToast();
  const [grade, setGrade] = useState("5");
  const [raio, setRaio] = useState("3");
  const [monitorar, setMonitorar] = useState(false);
  const [feitas, setFeitas] = useState([{ id: "v1", quando: "22/12, 09:00", grade: "5×5", raio: "3 km", media: "4,2º", top3: "44%" }]);
  return (
    <Card title="Nova varredura">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Pontos da grade">{(p) => <Select {...p} value={grade} onChange={(e) => setGrade(e.target.value)} className="!w-28">{["3", "5", "7", "9"].map((g) => <option key={g} value={g}>{g}×{g}</option>)}</Select>}</Field>
        <Field label="Raio">{(p) => <Select {...p} value={raio} onChange={(e) => setRaio(e.target.value)} className="!w-24">{["1", "3", "5", "10"].map((g) => <option key={g} value={g}>{g} km</option>)}</Select>}</Field>
        <Button variant="primary" icon={Radar} onClick={() => { setFeitas((f) => [{ id: `v${Date.now()}`, quando: "agora", grade: `${grade}×${grade}`, raio: `${raio} km`, media: "3,9º", top3: "48%" }, ...f]); toast("Varredura concluída (exemplo)."); }}>Rodar varredura</Button>
        <Checkbox label="Repetir toda semana" checked={monitorar} onChange={setMonitorar} />
      </div>
      <Table label="Varreduras anteriores" rows={feitas} columns={[{ id: "q", name: "Quando", render: (r) => r.quando }, { id: "g", name: "Grade", render: (r) => r.grade }, { id: "r", name: "Raio", render: (r) => r.raio }, { id: "m", name: "Posição média", render: (r) => r.media }, { id: "t", name: "Pontos no top 3", render: (r) => r.top3 }]} />
    </Card>
  );
}
