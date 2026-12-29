"use client";

/** Pixel da Meta e tag do Google dos formulários públicos. Não desenha nada. IDs já validados no schema (só letras, números e hífen). */
import Script from "next/script";
import type { ConfigFormulario } from "@/dominio/formularios";

type Janela = Window & { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void; dataLayer?: unknown[] };

export function Rastreamento({ config }: { config: ConfigFormulario }) {
  return (
    <>
      {config.metaPixelId ? <Script id="pixel-meta" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(config.metaPixelId)});fbq('track','PageView');`}</Script> : null}
      {config.googleTagId ? <><Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.googleTagId)}`} strategy="afterInteractive" /><Script id="tag-google" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(config.googleTagId)});`}</Script></> : null}
    </>
  );
}

const ORIGENS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"];
export function utmDaUrl(): Record<string, string> {
  const p = new URLSearchParams(window.location.search);
  return Object.fromEntries(ORIGENS.map((k) => [k, (p.get(k) ?? "").slice(0, 500)] as const).filter(([, v]) => v));
}

const EVENTOS = { primeiro_campo: { meta: "FormStart", google: "form_start" }, qualificado: { meta: "QualifiedLead", google: "qualified_lead" } } as const;
/** Eventos de funil opcionais: Pixel (evento personalizado), Google e dataLayer. */
export function eventoFunil(config: ConfigFormulario, nome: string, evento: keyof typeof EVENTOS, eventId?: string) {
  const w = window as Janela;
  try {
    if (config.metaPixelId) w.fbq?.("trackCustom", EVENTOS[evento].meta, { content_name: nome }, eventId ? { eventID: eventId } : undefined);
    if (config.googleTagId) w.gtag?.("event", EVENTOS[evento].google, { form_name: nome });
    (w.dataLayer ??= []).push({ event: EVENTOS[evento].google, form_name: nome });
  } catch { /* rastreamento nunca impede o envio */ }
}
export function registrarConversao(config: ConfigFormulario, nome: string, eventId: string, qualificado: boolean) {
  const w = window as Janela;
  if (qualificado) eventoFunil(config, nome, "qualificado", `${eventId}-qualificado`);
  try {
    if (config.metaPixelId) w.fbq?.("track", "Lead", { content_name: nome }, { eventID: eventId });
    if (config.googleTagId) {
      w.gtag?.("event", "generate_lead", { form_name: nome });
      if (config.googleRotuloConversao) w.gtag?.("event", "conversion", { send_to: `${config.googleTagId}/${config.googleRotuloConversao}`, transaction_id: eventId });
    }
  } catch { /* rastreamento nunca impede o envio */ }
}
