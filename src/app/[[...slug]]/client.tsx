"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { AppShell } from "@/components/shell/AppShell";

export function Client() {
  const pathname = usePathname();
  const router = useRouter();
  const path = decodeURIComponent(pathname.replace(/^\//, "")) || "home";
  const go = useCallback((p: string) => router.push(p === "home" ? "/" : `/${p}`), [router]);
  return <AppShell path={path} go={go} />;
}
