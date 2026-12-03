"use client";

import { useState } from "react";
import { askLia } from "@/components/agent/ask-button";

const LiaDot = ({ size = 20 }: { size?: number }) => (
  <span className="flex flex-none items-center justify-center rounded-full font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.45, background: "linear-gradient(135deg, var(--brand) 0%, #3b6fd1 55%, var(--gold) 120%)" }} aria-hidden>L</span>
);

/** Barra "Pergunte qualquer coisa" da página inicial: a Lia como porta de entrada (texto ou voz). */
export function LiaAskBar({ city }: { city: string }) {
  const [q, setQ] = useState("");
  const examples = [`O que mudou em ${city}?`, "Como está a inflação?", "Quem são meus vereadores?"];
  const go = (text: string) => { if (text.trim().length > 1) { askLia(text.trim()); setQ(""); } };
  return (
    <div className="rounded-2xl border border-line bg-surface p-2 shadow-card">
      <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="flex items-center gap-2">
        <span className="pl-1.5"><LiaDot size={30} /></span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pergunte à Lia qualquer coisa…" aria-label="Pergunte à Lia" className="min-w-0 flex-1 border-0 bg-transparent px-1 py-2 text-[0.9375rem] shadow-none outline-none ring-0 placeholder:text-faint focus:outline-none focus:ring-0" />
        <button type="submit" className="btn btn-primary btn-sm flex-none">Perguntar</button>
      </form>
      <div className="mt-1.5 flex flex-wrap gap-1.5 px-1 pb-0.5">
        {examples.map((e) => <button key={e} type="button" onClick={() => go(e)} className="rounded-full bg-ink/5 px-2.5 py-1 text-xs font-medium text-muted hover:bg-brand-soft hover:text-brand">{e}</button>)}
      </div>
    </div>
  );
}

/** Atalho pequeno "Pergunte à Lia" dentro de um cartão. */
export function LiaChip({ question }: { question: string }) {
  return (
    <button type="button" onClick={() => askLia(question)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand/40 hover:text-brand">
      <LiaDot size={16} /> Pergunte à Lia
    </button>
  );
}
