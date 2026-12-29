"use client";

import { CircleCheck, X } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

const Ctx = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; message: string }[]>([]);
  const next = useRef(0);
  const push = useCallback((message: string) => {
    const id = ++next.current;
    setItems((list) => [...list.slice(-2), { id, message }]);
    window.setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-2 bottom-16 z-50 flex flex-col items-center gap-2 md:inset-x-auto md:bottom-4 md:right-4 md:items-end">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex max-w-sm items-center gap-2 rounded-xl border border-line bg-raised py-2 pl-3 pr-2 shadow-pop">
            <CircleCheck size={16} aria-hidden className="shrink-0 text-ok" />
            <span>{t.message}</span>
            <button type="button" aria-label="Fechar aviso" onClick={() => setItems((l) => l.filter((x) => x.id !== t.id))} className="rounded p-1 text-faint hover:bg-hover"><X size={14} aria-hidden /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
