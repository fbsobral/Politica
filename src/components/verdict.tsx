"use client";

import { Glossed } from "@/components/glossed";
import { askLia } from "@/components/agent/ask-button";

export type VerdictTone = "ok" | "warn" | "bad" | "neutral";

const TONE: Record<VerdictTone, { bar: string; dot: string; label: string }> = {
  ok: { bar: "border-ok/30 bg-ok/[0.06]", dot: "bg-ok", label: "Bom sinal" },
  warn: { bar: "border-estadual/30 bg-estadual-soft/60", dot: "bg-estadual", label: "Atenção" },
  bad: { bar: "border-danger/30 bg-danger/[0.06]", dot: "bg-danger", label: "Preocupante" },
  neutral: { bar: "border-line bg-surface", dot: "bg-faint", label: "Em resumo" },
};

/**
 * "Em resumo": a primeira coisa de cada tela de números. Uma frase com o veredito, em linguagem simples,
 * calculada a partir dos dados (sem IA), e o atalho para a Lia explicar mais.
 */
export function Verdict({ tone, text, detail, question }: { tone: VerdictTone; text: string; detail?: string; question?: string }) {
  const t = TONE[tone];
  return (
    <section aria-label="Em resumo" className={`mb-6 rounded-2xl border p-4 sm:p-5 ${t.bar}`}>
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-muted"><span className={`h-2 w-2 rounded-full ${t.dot}`} aria-hidden />Em resumo · {t.label}</p>
      <p className="mt-1.5 text-[1.05rem] font-medium leading-snug text-ink sm:text-lg"><Glossed text={text} /></p>
      {detail && <p className="mt-1 text-sm leading-relaxed text-muted"><Glossed text={detail} /></p>}
      {question && (
        <button type="button" onClick={() => askLia(question)} className="mt-3 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-brand shadow-card hover:bg-brand-soft">
          <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white" style={{ background: "linear-gradient(135deg, var(--brand), #3b6fd1)" }} aria-hidden>L</span>
          Lia, me explica melhor
        </button>
      )}
    </section>
  );
}
