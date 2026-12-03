"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { askLia } from "@/components/agent/ask-button";
import { GLOSSARY, type GlossaryEntry } from "@/lib/glossary";

/** Um termo sublinhado: tocar (ou passar o mouse) mostra a explicação em uma frase e o atalho para a Lia. */
export function Term({ entry, children }: { entry: GlossaryEntry; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  return (
    <span ref={ref} className="relative inline">
      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((o) => !o); }} aria-expanded={open} className="cursor-help underline decoration-brand/40 decoration-dotted decoration-2 underline-offset-[3px] hover:decoration-brand">
        {children}
      </button>
      {open && (
        <span role="tooltip" className="absolute left-0 top-full z-50 mt-1.5 block w-72 max-w-[80vw] rounded-xl border border-line bg-surface p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-ink shadow-pop">
          <b className="block text-[13px]">{entry.term}</b>
          <span className="mt-0.5 block text-muted">{entry.plain}</span>
          <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(false); askLia(`O que é ${entry.term}? Explique com um exemplo do dia a dia e o que isso significa para mim.`); }} className="mt-2 font-semibold text-brand hover:underline">Lia, me explica com um exemplo →</button>
        </span>
      )}
    </span>
  );
}

/**
 * Texto com os termos do glossário sublinhados (só a primeira vez que cada um aparece, para não poluir).
 * `skip`: termos para não marcar (ex.: o próprio título da tela).
 */
export function Glossed({ text, skip = [] }: { text: string; skip?: string[] }) {
  const used = new Set(skip.map((s) => s.toLowerCase()));
  const parts: React.ReactNode[] = [];
  let rest = text;
  let key = 0;
  // procura, a cada passo, o termo que aparece primeiro no que falta do texto
  for (let guard = 0; guard < 12 && rest; guard++) {
    let best: { entry: GlossaryEntry; index: number; match: string } | null = null;
    for (const entry of GLOSSARY) {
      if (used.has(entry.term.toLowerCase())) continue;
      const m = entry.match.exec(rest);
      if (m && (best === null || m.index < best.index || (m.index === best.index && m[0].length > best.match.length))) best = { entry, index: m.index, match: m[0] };
    }
    if (!best) break;
    parts.push(<Fragment key={key++}>{rest.slice(0, best.index)}</Fragment>);
    parts.push(<Term key={key++} entry={best.entry}>{best.match}</Term>);
    used.add(best.entry.term.toLowerCase());
    rest = rest.slice(best.index + best.match.length);
  }
  parts.push(<Fragment key={key++}>{rest}</Fragment>);
  return <>{parts}</>;
}
