"use client";

import { useState } from "react";
import { BotaoCor } from "./seletor-cor";

/** O seletor de cor dentro de um `<form>`: o valor vai num campo escondido. */
export function CorDoFormulario({ name, padrao, rotulo }: { name: string; padrao: string; rotulo: string }) {
  const [cor, setCor] = useState(padrao);
  return (
    <span className="block">
      <input type="hidden" name={name} value={cor} />
      <BotaoCor semEfeito rotulo={rotulo} cor={cor} aoMudar={setCor} />
    </span>
  );
}
