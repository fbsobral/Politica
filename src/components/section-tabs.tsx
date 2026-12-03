"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { NUMBERS_LABEL, NUMBERS_SECTIONS, SCOPED } from "@/lib/menu";

/**
 * Abas do grupo no topo de cada tela de Números: as 12 telas viram 3 lugares (Resultados, Dinheiro público,
 * Economia). A escolha de cidade/estado/Brasil acompanha a troca de aba.
 */
export function SectionTabs() {
  const path = usePathname();
  const sp = useSearchParams();
  const sec = NUMBERS_SECTIONS.find((s) => s.hrefs.some((h) => path === h || path.startsWith(`${h}/`)));
  if (!sec) return null;
  const esfera = sp.get("esfera");
  return (
    <nav aria-label={sec.title} className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0 [scrollbar-width:none]">
      <div className="flex items-center gap-1.5 whitespace-nowrap">
        <span className="mr-1 text-[11px] font-bold uppercase tracking-wide text-faint">{sec.title}</span>
        {sec.hrefs.map((h) => {
          const on = path === h || path.startsWith(`${h}/`);
          const href = esfera && SCOPED.has(h) && esfera !== "todas" ? `${h}?esfera=${esfera}` : h;
          return (
            <Link key={h} href={href} aria-current={on ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${on ? "bg-brand text-white" : "border border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"}`}>
              {NUMBERS_LABEL[h]}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
