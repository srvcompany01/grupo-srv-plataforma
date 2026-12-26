"use client";

/** Formulários, respostas e visitas: o mesmo conteúdo para o construtor, o Biolytics e o link público. */
import { exampleSubmissions, seedForms, type Events, type FormDoc, type Origin, type Submission } from "@/lib/forms";
import { useStored } from "@/lib/store";

export const useForms = () => useStored<FormDoc[]>("formularios", seedForms);
export const useSubmissions = (form: FormDoc) => useStored<Submission[]>(`respostas:${form.id}`, () => exampleSubmissions(form));
export const useEvents = (id: string) => useStored<Events>(`eventos:${id}`, { views: {}, reach: {} });
export const liveOnly = (list: Submission[]) => list.filter((s) => !s.id.includes("-ex"));
export const linkOf = (f: FormDoc, origin: Origin = "Link comum") =>
  origin === "Biolytics" ? `https://exemplo.com.br/bio/${f.client}/${f.id}` : `https://exemplo.com.br/f/${f.id}${origin === "Anúncios" ? "?utm_source=anuncios" : ""}`;
export const routeOf = (f: FormDoc, origin: Origin = "Link comum") => (origin === "Link comum" ? f.id : `${f.id}|${origin === "Biolytics" ? "bio" : "anuncio"}`);
