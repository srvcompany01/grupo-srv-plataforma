export interface MyProfile { name: string; email: string; phone: string; photo: string }
export const myProfile = (): MyProfile => ({ name: "Ana Exemplo", email: "ana@exemplo.com.br", phone: "(91) 90000-0000", photo: "" });
