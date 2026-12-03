"use client";

import Link from "next/link";
import { useState } from "react";
import { askLia } from "@/components/agent/ask-button";

/*
 * "O que eu posso fazer?": transforma a informação em ação. Quem cobrar (representantes da esfera responsável),
 * receber alertas sobre o assunto, compartilhar e pedir à Lia caminhos práticos de participação.
 */

type Level = "municipal" | "estadual" | "federal";
const WHO: Record<Level, string> = { municipal: "Prefeito(a) e vereadores", estadual: "Governador(a) e deputados estaduais", federal: "Deputados federais e senadores" };

/** Esferas responsáveis a partir de um texto como "Prefeitura: … · Estado: … · União: …". */
export function levelsFrom(who: string): Level[] {
  const out: Level[] = [];
  if (/prefeitura/i.test(who)) out.push("municipal");
  if (/estado/i.test(who)) out.push("estadual");
  if (/uni[ãa]o|banco central/i.test(who)) out.push("federal");
  return out.length ? out : ["municipal", "estadual", "federal"];
}

export function CitizenActions({ topic, levels, share, question, keyword }: { topic: string; levels: Level[]; share: string; question: string; keyword?: string }) {
  const [copied, setCopied] = useState(false);
  const doShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = `${share}\n${url}`;
    try {
      if (navigator.share) { await navigator.share({ title: topic, text: share, url }); return; }
    } catch { /* cancelado */ }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };
  return (
    <details className="group rounded-xl border border-brand/20 bg-brand-soft/30 px-3.5 py-2 text-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-brand [&::-webkit-details-marker]:hidden">
        O que eu posso fazer?
        <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
        {levels.map((l) => (
          <Link key={l} href={`/representantes?esfera=${l}`} className="flex items-start gap-2.5 rounded-lg bg-surface p-2.5 hover:shadow-card">
            <span aria-hidden className="text-base">📣</span>
            <span><b className="block text-[13px] text-ink">Cobrar quem cuida</b><span className="text-xs text-muted">{WHO[l]}: veja quem são e como falar com eles</span></span>
          </Link>
        ))}
        <Link href={`/alertas?palavra=${encodeURIComponent(keyword ?? topic)}`} className="flex items-start gap-2.5 rounded-lg bg-surface p-2.5 hover:shadow-card">
          <span aria-hidden className="text-base">🔔</span>
          <span><b className="block text-[13px] text-ink">Receber alertas</b><span className="text-xs text-muted">Um e-mail quando sair notícia sobre {(keyword ?? topic).toLowerCase()}</span></span>
        </Link>
        <button type="button" onClick={doShare} className="flex items-start gap-2.5 rounded-lg bg-surface p-2.5 text-left hover:shadow-card">
          <span aria-hidden className="text-base">💬</span>
          <span><b className="block text-[13px] text-ink">{copied ? "Texto copiado ✓" : "Compartilhar"}</b><span className="text-xs text-muted">Mande no WhatsApp para quem também se importa</span></span>
        </button>
        <button type="button" onClick={() => askLia(question)} className="flex items-start gap-2.5 rounded-lg bg-surface p-2.5 text-left hover:shadow-card">
          <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full text-[10px] font-semibold text-white" style={{ background: "linear-gradient(135deg, var(--brand), #3b6fd1)" }} aria-hidden>L</span>
          <span><b className="block text-[13px] text-ink">Perguntar à Lia</b><span className="text-xs text-muted">Caminhos práticos: audiências, conselhos, ouvidoria, pedido de informação</span></span>
        </button>
      </div>
    </details>
  );
}
