"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ASK_EVENT, OPEN_AGENT_EVENT, type AskFocus } from "./ask-button";
import { AGENT_NAME, Chat, LiaAvatar, type ChatHints } from "./chat";


/**
 * A Lia em qualquer tela: botão flutuante, atalho Ctrl/⌘+K e o botão "Perguntar" de gráficos e cartões.
 * No celular abre como folha de baixo; no computador, um painel no canto que pode ir para a tela cheia.
 */
export function AgentLauncher({ hints }: { hints: ChatHints }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<AskFocus | null>(null);
  const [initial, setInitial] = useState<{ text: string; n: number } | null>(null);
  const path = usePathname();
  useEffect(() => {
    const onAsk = (e: Event) => {
      setFocus((e as CustomEvent<AskFocus>).detail);
      setOpen(true);
    };
    const onOpen = (e: Event) => {
      const m = (e as CustomEvent<{ message?: string } | undefined>).detail?.message;
      if (m) setInitial({ text: m, n: Date.now() });
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener(ASK_EVENT, onAsk);
    window.addEventListener(OPEN_AGENT_EVENT, onOpen);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(ASK_EVENT, onAsk);
      window.removeEventListener(OPEN_AGENT_EVENT, onOpen);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  useEffect(() => {
    setOpen(false);
    setFocus(null);
  }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  if (path.startsWith("/conversar") || path.startsWith("/admin")) return null;
  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Conversar com a ${AGENT_NAME}`} title={`Conversar com a ${AGENT_NAME} (Ctrl/⌘ + K)`} className="group fixed bottom-24 right-4 z-30 flex items-center gap-2.5 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-4 text-sm font-semibold text-ink shadow-pop transition-transform hover:-translate-y-0.5 lg:bottom-6 lg:right-6">
          <LiaAvatar size={34} />
          <span className="flex flex-col items-start leading-tight">
            <span>Pergunte à {AGENT_NAME}</span>
            <span className="hidden text-[10px] font-medium text-faint sm:block">por texto ou voz · Ctrl/⌘ K</span>
          </span>
        </button>
      )}
      {open && (
        <>
          <button type="button" aria-label="Fechar" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] sm:hidden" />
          <div role="dialog" aria-label={`Conversa com a ${AGENT_NAME}`} className="fixed inset-x-0 bottom-0 z-40 flex h-[88dvh] flex-col rounded-t-3xl border border-line bg-paper shadow-pop sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(44rem,calc(100dvh-3rem))] sm:w-[28rem] sm:rounded-3xl">
            <div className="flex items-center gap-3 border-b border-line px-4 pb-3 pt-3.5">
              <span className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line-strong sm:hidden" aria-hidden />
              <LiaAvatar size={36} />
              <div className="min-w-0 flex-1 leading-tight">
                <b className="display block text-lg">{AGENT_NAME}</b>
                <span className="flex items-center gap-1.5 text-[11px] text-muted"><span className="h-1.5 w-1.5 rounded-full bg-ok" />Assistente do Política · dados do app</span>
              </div>
              <Link href="/conversar" title="Abrir em tela cheia" aria-label="Abrir em tela cheia" className="hidden rounded-full p-2 text-muted hover:bg-ink/5 hover:text-ink sm:block">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
              </Link>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className="rounded-full p-2 text-muted hover:bg-ink/5 hover:text-ink">✕</button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col px-3 pb-3 pt-1">
              <Suspense fallback={null}>
                <Chat hints={hints} variant="panel" focus={focus} onClearFocus={() => setFocus(null)} autoFocus initial={initial} />
              </Suspense>
            </div>
          </div>
        </>
      )}
    </>
  );
}
