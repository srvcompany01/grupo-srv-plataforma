export interface MyProfile { name: string; email: string; phone: string; photo: string }
let perfil: MyProfile = { name: "Ana Exemplo", email: "ana@exemplo.com.br", phone: "(91) 90000-0000", photo: "" };
/** Nome de quem está usando a interface. */
export let ME = perfil.name;
export const definirEu = (p: MyProfile) => { perfil = p; ME = p.name; };
export const myProfile = (): MyProfile => ({ ...perfil });
