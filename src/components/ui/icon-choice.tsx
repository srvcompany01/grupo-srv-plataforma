"use client";

import {
  Brain, Clock, Compass, DollarSign, Ear, Eye, Flag, Footprints, Frown, Gem, Heart, HelpCircle, Lightbulb, Map as MapIcon, Megaphone, MessageCircle,
  Rocket, Search, Shield, ShoppingCart, Smile, Sparkles, Star, Target, TrendingUp, Trophy, Users, Zap, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";

export const ICONS: Record<string, [LucideIcon, string]> = {
  pessoas: [Users, "Pessoas"], alvo: [Target, "Alvo"], coracao: [Heart, "Coração"], olho: [Eye, "Olho"], ouvido: [Ear, "Ouvido"], fala: [MessageCircle, "Conversa"], passos: [Footprints, "Passos"],
  triste: [Frown, "Incômodo"], feliz: [Smile, "Satisfação"], estrela: [Star, "Estrela"], ideia: [Lightbulb, "Ideia"], bussola: [Compass, "Bússola"], bandeira: [Flag, "Bandeira"], joia: [Gem, "Joia"],
  megafone: [Megaphone, "Megafone"], carrinho: [ShoppingCart, "Carrinho"], lupa: [Search, "Busca"], raio: [Zap, "Raio"], escudo: [Shield, "Escudo"], dinheiro: [DollarSign, "Dinheiro"],
  alta: [TrendingUp, "Crescimento"], mente: [Brain, "Mente"], mapa: [MapIcon, "Mapa"], duvida: [HelpCircle, "Dúvida"], brilho: [Sparkles, "Brilho"], trofeu: [Trophy, "Troféu"], relogio: [Clock, "Relógio"], foguete: [Rocket, "Foguete"],
};

export function IconGrid({ icon, onChange, none }: { icon: string; onChange: (icon: string) => void; none?: boolean }) {
  const cell = (id: string) => cn("flex size-8 items-center justify-center rounded-lg hover:bg-hover", id === icon && "bg-tint text-tint-ink ring-1 ring-action");
  return (
    <div role="group" aria-label="Ícone" className="grid grid-cols-7 gap-1">
      {none ? <button type="button" aria-pressed={!icon} onClick={() => onChange("")} className="col-span-7 min-h-8 rounded-lg border border-line hover:bg-hover">Sem ícone</button> : null}
      {Object.entries(ICONS).map(([id, [Icon, name]]) => <button key={id} type="button" aria-label={name} title={name} aria-pressed={id === icon} onClick={() => onChange(id)} className={cell(id)}><Icon size={16} aria-hidden /></button>)}
    </div>
  );
}
