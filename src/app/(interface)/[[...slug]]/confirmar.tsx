"use client";

import type { EmailOtpType } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingRows, NoPermission } from "@/components/ui/states";
import { destinoAposConfirmar } from "@/dominio/convite";
import { criarClienteNavegador } from "@/infra/supabase/navegador";

/**
 * Recebe os três formatos de link que chegam por e-mail:
 * ?token_hash=&type= (modelos próprios), #access_token=&refresh_token= (funciona em qualquer aparelho) e ?code= (só no navegador que pediu).
 */
async function confirmar(): Promise<string> {
  const sb = criarClienteNavegador();
  const busca = new URLSearchParams(window.location.search);
  const fragmento = new URLSearchParams(window.location.hash.slice(1));
  if (fragmento.get("error_description") || busca.get("error_description")) throw new Error("expirado");
  const hash = busca.get("token_hash"), tipo = busca.get("type") as EmailOtpType | null, acesso = fragmento.get("access_token"), renovacao = fragmento.get("refresh_token"), codigo = busca.get("code");
  const r = hash && tipo ? await sb.auth.verifyOtp({ token_hash: hash, type: tipo })
    : acesso && renovacao ? await sb.auth.setSession({ access_token: acesso, refresh_token: renovacao })
      : codigo ? await sb.auth.exchangeCodeForSession(codigo) : null;
  if (!r) throw new Error("sem dados");
  if (r.error) throw r.error;
  return destinoAposConfirmar(tipo ?? fragmento.get("type"));
}

// O link só vale uma vez: a mesma tentativa serve para todas as montagens da tela.
let tentativa: Promise<string> | null = null;

export function Confirmar() {
  const [erro, setErro] = useState(false);
  useEffect(() => { (tentativa ??= confirmar()).then((destino) => window.location.replace(destino), (e) => { console.error(e); setErro(true); }); }, []);
  if (!erro) return <LoadingRows rows={3} />;
  return <NoPermission text="Este link expirou ou já foi usado. Peça um novo na tela de login." action={<Button variant="primary" onClick={() => window.location.replace("/entrar")}>Ir para o login</Button>} />;
}
