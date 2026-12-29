"use client";

/** Caixa presa a um elemento, desenhada por cima da página: não é cortada pela rolagem da tabela. */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export function Flutuante({ ancora, aberto, fechar, label, role = "dialog", className, children }:
  { ancora: RefObject<HTMLElement | null>; aberto: boolean; fechar: () => void; label: string; role?: "menu" | "dialog"; className?: string; children: ReactNode }) {
  const painel = useRef<HTMLDivElement>(null);
  const [onde, setOnde] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!aberto) { setOnde(null); return; }
    const colocar = () => {
      const a = ancora.current?.getBoundingClientRect(), p = painel.current;
      if (!a || !p) return;
      const h = p.offsetHeight, w = p.offsetWidth;
      const top = a.bottom + 4 + h > window.innerHeight - 8 ? Math.max(8, Math.min(a.top - h - 4, window.innerHeight - h - 8)) : a.bottom + 4;
      setOnde({ top, left: Math.max(8, Math.min(a.left, window.innerWidth - w - 8)) });
    };
    colocar();
    const tamanho = new ResizeObserver(colocar);
    if (painel.current) tamanho.observe(painel.current);
    window.addEventListener("resize", colocar);
    window.addEventListener("scroll", colocar, true);
    return () => { tamanho.disconnect(); window.removeEventListener("resize", colocar); window.removeEventListener("scroll", colocar, true); };
  }, [aberto, ancora]);

  const pronto = !!onde;
  useEffect(() => {
    if (!aberto || !pronto) return;
    painel.current?.querySelector<HTMLElement>('[autofocus], input:not([type="checkbox"]), [aria-checked="true"], [role^="menuitem"], button')?.focus();
  }, [aberto, pronto]);

  const sair = useRef(fechar);
  sair.current = fechar;
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { const t = e.target as Node; if (!painel.current?.contains(t) && !ancora.current?.contains(t)) sair.current(); };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto, ancora]);

  if (!aberto) return null;
  const tecla = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      fechar();
      const a = ancora.current;
      (a?.matches("button") ? a : a?.querySelector("button"))?.focus();
      return;
    }
    if (role !== "menu") return;
    if (e.key === "Tab") return fechar();
    const itens = Array.from(painel.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
    const em = itens.indexOf(document.activeElement as HTMLElement);
    const vai = e.key === "ArrowDown" ? em + 1 : e.key === "ArrowUp" ? em - 1 : e.key === "Home" ? 0 : e.key === "End" ? itens.length - 1 : null;
    if (vai === null) return;
    e.preventDefault();
    itens[(vai + itens.length) % itens.length]?.focus();
  };
  return createPortal(
    <div ref={painel} role={role} aria-label={label} onKeyDown={tecla}
      style={{ top: onde?.top ?? 0, left: onde?.left ?? 0, visibility: onde ? "visible" : "hidden" }}
      className={cn("fixed z-50 max-h-[min(28rem,80vh)] min-w-52 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-line bg-raised p-1.5 text-sm font-normal text-ink shadow-pop", className)}>
      {children}
    </div>,
    ancora.current?.closest("dialog") ?? document.body,
  );
}
