import { redirect } from "next/navigation";
import { destinoPorPapel, rotaPublica } from "@/dominio/acesso";
import { usuarioAtual } from "@/infra/supabase/sessao";

/** As telas são desenhadas pelo layout raiz. Aqui o servidor só confere quem pode abrir o endereço. */
export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const caminho = `/${((await params).slug ?? []).map(decodeURIComponent).join("/")}`;
  if (rotaPublica(caminho)) return null;
  const eu = await usuarioAtual();
  const destino = destinoPorPapel(caminho, eu?.papel ?? null, eu?.ativo ?? false);
  if (destino) redirect(destino);
  return null;
}
