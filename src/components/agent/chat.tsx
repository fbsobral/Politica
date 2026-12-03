"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { IndicatorChart } from "@/components/indicator-chart";
import type { Unit } from "@/lib/indicators/format";
import type { AskFocus } from "./ask-button";

/*
 * Conversa com a Lia: o centro do app. Respostas com negrito e listas, gráficos e atalhos para telas dentro da conversa,
 * próximas perguntas sugeridas, ditado por voz (reconhecimento de fala do navegador) e leitura em voz alta.
 */

export const AGENT_NAME = "Lia";

type Source = { title: string; url: string; source: string };
type Card = { type: "chart"; title: string; unit: string; decimals: number; series: { name: string; values: Record<number, number> }[]; partial?: { year: number; label: string } | null; source: string } | { type: "link"; href: string; label: string };
type Msg = { role: "user" | "assistant"; content: string; sources?: Source[]; cards?: Card[]; suggestions?: string[]; error?: boolean; at?: number };
export type ChatHints = { city: string; party: string | null; hasQuiz: boolean; name?: string | null };

const STORE = "lia:v1";
const TTL = 7 * 864e5;
const COLORS = ["#17407f", "#d9480f", "#0e8a5f", "#7048e8", "#c2255c"];

/** Avatar da Lia (inicial sobre o gradiente da marca). */
export function LiaAvatar({ size = 32, pulse = false }: { size?: number; pulse?: boolean }) {
  return (
    <span className="relative inline-flex flex-none" style={{ width: size, height: size }} aria-hidden>
      {pulse && <span className="absolute inset-0 animate-ping rounded-full bg-brand/30" />}
      <span className="relative flex h-full w-full items-center justify-center rounded-full font-semibold text-white shadow-card" style={{ background: "linear-gradient(135deg, var(--brand) 0%, #3b6fd1 55%, var(--gold) 120%)", fontSize: size * 0.45 }}>L</span>
    </span>
  );
}

/** Sugestões iniciais conforme a tela em que a pessoa está. */
function suggestionsFor(path: string, h: ChatHints): string[] {
  const at = (p: string) => path.startsWith(p);
  if (at("/pilares")) return [`Onde ${h.city} está mais longe da meta?`, "Qual área melhorou mais nos últimos anos?", "Como estamos frente à média da OCDE?"];
  if (at("/diagnostico")) return ["Qual é o gargalo mais grave aqui?", "Quanto vai para juros comparado à saúde?", "O que dá para fazer sem cortar o social?"];
  if (at("/pib")) return ["Quem puxou o PIB este ano?", "Por que a indústria de transformação está fraca?", "Como está o agro comparado a 2025?"];
  if (at("/inflacao")) return ["A inflação está dentro da meta?", "O que mais pesa no bolso agora?", "O que o mercado espera para os juros?"];
  if (at("/orcamento") || at("/expectativa-fiscal")) return [`Para onde vai o dinheiro de ${h.city}?`, "O orçamento está sendo cumprido este ano?", "Quanto se gasta por habitante em saúde?"];
  if (at("/impostos") || at("/salarios")) return ["Quem paga mais imposto no Brasil?", "O Brasil cobra muito imposto sobre consumo?", "Os salários estão perdendo espaço no PIB?"];
  if (at("/indicadores") || at("/score")) return ["Mostre o desemprego dos últimos 10 anos", "Como a pobreza mudou por governo?", `Compare a mortalidade infantil de ${h.city} com o Brasil`];
  if (at("/ibovespa")) return ["Por que a bolsa caiu no último dia forte?", "Como o dólar afeta o Ibovespa?", "Como foi a bolsa em 12 meses?"];
  if (at("/agenda")) return ["O que o Congresso vota esta semana?", "O que foi aprovado recentemente?", "Explique o projeto mais importante da pauta"];
  if (at("/eleicoes")) return ["Quem são os candidatos a governador?", "Quais partidos têm candidatos ao Senado?", "Como funciona o segundo turno?"];
  return [
    `O que mudou na política de ${h.city} esta semana?`,
    `Onde ${h.city} está pior: saúde, educação ou segurança?`,
    "Mostre a inflação e os juros agora",
    h.hasQuiz ? "Quais partidos estão mais perto do meu perfil?" : "Como descubro meu perfil político?",
  ];
}

const CAPS = [
  { icon: "📰", t: "Notícias e checagens", q: "Quais as principais notícias de hoje?" },
  { icon: "🏛", t: "Quem te representa", q: "Quem são meus representantes e o que fizeram?" },
  { icon: "📊", t: "Números do governo", q: "Como está a economia agora?" },
  { icon: "🎯", t: "Resultados e metas", q: "Em que áreas estamos mais longe das metas?" },
  { icon: "💰", t: "Orçamento e impostos", q: "Para onde vai o dinheiro público?" },
  { icon: "🗳", t: "Eleições e partidos", q: "Como os partidos se posicionam nos principais temas?" },
];

/** Negrito (**x**), listas (- item) e parágrafos, sem HTML do modelo. */
function Rich({ text }: { text: string }) {
  const bold = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <b key={i} className="font-semibold text-ink">{p.slice(2, -2)}</b> : <Fragment key={i}>{p}</Fragment>));
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`l${blocks.length}`} className="my-1.5 space-y-1">{list.map((l, i) => <li key={i} className="flex gap-2"><span className="mt-[0.55em] h-1.5 w-1.5 flex-none rounded-full bg-brand/60" />{<span>{bold(l)}</span>}</li>)}</ul>);
    list = [];
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*[-•*]\s+(.*)$/);
    if (m) { list.push(m[1]); continue; }
    flush();
    if (line.trim()) blocks.push(<p key={`p${blocks.length}`} className="my-1 first:mt-0 last:mb-0">{bold(line.replace(/^#+\s*/, ""))}</p>);
  }
  flush();
  return <>{blocks}</>;
}

function CardView({ c }: { c: Card }) {
  if (c.type === "link") {
    return (
      <Link href={c.href} className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft/60 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand-soft">
        {c.label} <span aria-hidden>→</span>
      </Link>
    );
  }
  const series = c.series.map((s, i) => ({ name: s.name, color: COLORS[i % COLORS.length], values: s.values, partial: c.partial ? { ...c.partial, prev: null } : null }));
  return (
    <figure className="w-full rounded-xl border border-line bg-paper/60 p-2.5">
      <figcaption className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
        <b className="font-semibold">{c.title}</b>
        {series.length > 1 && <span className="flex flex-wrap gap-2">{series.map((s) => <span key={s.name} className="flex items-center gap-1 text-muted"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}</span>)}</span>}
      </figcaption>
      <IndicatorChart series={series} unit={c.unit as Unit} decimals={c.decimals} height={150} />
      <p className="mt-1 text-[10px] text-faint">Fonte: {c.source}</p>
    </figure>
  );
}

type SpeechRec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

/** Ditado pelo reconhecimento de fala do próprio navegador (Chrome, Edge, Safari). */
function useDictation(onText: (t: string, final: boolean) => void) {
  const rec = useRef<SpeechRec | null>(null);
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);
  const start = useCallback(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!C) return;
    const r = new C();
    r.lang = "pt-BR";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      let text = "", final = false;
      for (let i = 0; i < e.results.length; i++) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = true; }
      onText(text, final);
    };
    r.onerror = (e) => { setError(e.error === "not-allowed" ? "Permita o uso do microfone no navegador." : e.error === "no-speech" ? "Não ouvi nada. Tente de novo." : "Não consegui usar o microfone."); setListening(false); };
    r.onend = () => setListening(false);
    rec.current = r;
    setError(null);
    setListening(true);
    r.start();
  }, [onText]);
  const stop = useCallback(() => rec.current?.stop(), []);
  return { supported, listening, error, start, stop };
}

const THINKING = ["Lendo sua pergunta…", "Consultando os dados do app…", "Cruzando os números…", "Escrevendo a resposta…"];

export function Chat({ hints, variant = "page", focus = null, onClearFocus, autoFocus = false, initial = null }: { hints: ChatHints; variant?: "page" | "panel"; onClose?: () => void; focus?: AskFocus | null; onClearFocus?: () => void; autoFocus?: boolean; /** pergunta enviada ao abrir (ex.: "Me explica esta tela") */ initial?: { text: string; n: number } | null }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState(0);
  const [remaining, setRemaining] = useState<number | null | undefined>(undefined);
  const [enabled, setEnabled] = useState(true);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const base = useRef("");
  const dict = useDictation(useCallback((t: string) => setInput(`${base.current}${base.current ? " " : ""}${t}`.slice(0, 1000)), []));

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const d = JSON.parse(raw) as { at: number; msgs: Msg[] };
        if (Date.now() - d.at < TTL) setMsgs(d.msgs);
      }
    } catch { /* sem armazenamento */ }
    fetch("/api/agente").then((r) => r.json()).then((d: { enabled?: boolean; remaining?: number | null }) => {
      setEnabled(d.enabled !== false);
      setRemaining(d.remaining ?? null);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify({ at: Date.now(), msgs: msgs.slice(-40) })); } catch { /* ignore */ }
    bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [msgs, busy]);

  useEffect(() => {
    if (!busy) return;
    setPhase(0);
    const id = setInterval(() => setPhase((p) => Math.min(THINKING.length - 1, p + 1)), 2600);
    return () => clearInterval(id);
  }, [busy]);

  useEffect(() => { if (autoFocus) box.current?.focus(); }, [autoFocus]);
  // a caixa de texto cresce com o conteúdo
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);
  useEffect(() => () => { try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } }, []);

  const send = useCallback(async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    if (dict.listening) dict.stop();
    const history = msgs.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.content }));
    setMsgs((m) => [...m, { role: "user", content: message, at: Date.now() }]);
    setInput("");
    base.current = "";
    setBusy(true);
    try {
      const qs = search.toString();
      const res = await fetch("/api/agente", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, history, page: qs ? `${pathname}?${qs}` : pathname, focus: focus ? `${focus.title}\n${focus.text}`.slice(0, 2800) : undefined }) });
      const d = (await res.json().catch(() => ({}))) as { text?: string; sources?: Source[]; cards?: Card[]; suggestions?: string[]; error?: string; remaining?: number | null };
      if (d.remaining !== undefined) setRemaining(d.remaining);
      if (!res.ok || !d.text) setMsgs((m) => [...m, { role: "assistant", content: d.error ?? "Não consegui responder agora.", error: true, at: Date.now() }]);
      else setMsgs((m) => [...m, { role: "assistant", content: d.text!, sources: d.sources, cards: d.cards, suggestions: d.suggestions, at: Date.now() }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Sem conexão. Tente de novo.", error: true, at: Date.now() }]);
    } finally {
      setBusy(false);
    }
  }, [busy, msgs, pathname, search, focus, dict]);

  // pergunta que chegou de fora (botão "Lia, me explica esta tela", barra da página inicial…)
  const sentInitial = useRef<number | null>(null);
  useEffect(() => {
    if (!initial || sentInitial.current === initial.n || !enabled) return;
    sentInitial.current = initial.n;
    void send(initial.text);
  }, [initial, enabled, send]);

  const speak = (i: number, text: string) => {
    const s = window.speechSynthesis;
    if (!s) return;
    if (speaking === i) { s.cancel(); setSpeaking(null); return; }
    s.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\*\*/g, "").replace(/^\s*-\s+/gm, ""));
    u.lang = "pt-BR";
    u.onend = () => setSpeaking(null);
    setSpeaking(i);
    s.speak(u);
  };
  const copy = async (i: number, text: string) => {
    try { await navigator.clipboard.writeText(text.replace(/\*\*/g, "")); setCopied(i); setTimeout(() => setCopied(null), 1500); } catch { /* ignore */ }
  };

  const empty = msgs.length === 0;
  const out = remaining === 0;
  const lastAssistant = [...msgs].map((m, i) => ({ m, i })).reverse().find((x) => x.m.role === "assistant" && !x.m.error)?.i;
  const firstName = hints.name?.split(" ")[0];

  return (
    <div className={`flex min-h-0 flex-col ${variant === "page" ? "h-[calc(100dvh-12rem)] min-h-[30rem]" : "h-full"}`}>
      <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-1 py-2" aria-live="polite">
        {empty && !focus && (
          <div className="space-y-4 py-1">
            <div className="flex items-start gap-3">
              <LiaAvatar size={40} />
              <div className="rounded-2xl rounded-tl-md border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed">
                <p>Oi{firstName ? `, ${firstName}` : ""}! Eu sou a <b>{AGENT_NAME}</b>. Sei tudo o que está no Política: notícias, quem te representa, o orçamento, os indicadores e os resultados de {hints.city}, do seu estado e do país.</p>
                <p className="mt-1 text-muted">Pergunte do seu jeito, por texto ou pelo microfone. Eu uso dados oficiais, mostro a fonte e não recomendo voto.</p>
              </div>
            </div>
            <div className="flex flex-col gap-2 pl-[52px]">
              {suggestionsFor(pathname, hints).map((s) => (
                <button key={s} type="button" onClick={() => send(s)} disabled={busy || out || !enabled} className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-left text-sm transition-colors hover:border-brand/40 hover:bg-brand-soft/40 disabled:opacity-50">{s}</button>
              ))}
            </div>
            {variant === "page" && (
              <div className="grid grid-cols-2 gap-2 pl-[52px] sm:grid-cols-3">
                {CAPS.map((c) => (
                  <button key={c.t} type="button" onClick={() => send(c.q)} disabled={busy || out || !enabled} className="card-flat flex items-center gap-2 p-3 text-left text-xs font-semibold transition-shadow hover:shadow-card disabled:opacity-50">
                    <span className="text-lg" aria-hidden>{c.icon}</span>{c.t}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {msgs.map((m, i) => (
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-sm leading-relaxed text-white">{m.content}</div>
            </div>
          ) : (
            <div key={i} className="flex items-start gap-2.5">
              <LiaAvatar size={28} />
              <div className="min-w-0 max-w-[92%] flex-1 space-y-2">
                <div className={`rounded-2xl rounded-tl-md px-3.5 py-2.5 text-sm leading-relaxed ${m.error ? "border border-danger/30 bg-danger/5 text-danger" : "border border-line bg-surface text-ink/90"}`}>
                  <Rich text={m.content} />
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line pt-2">
                      {m.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" title={s.title} className="max-w-[14rem] truncate rounded-full bg-ink/5 px-2.5 py-1 text-[11px] font-medium text-muted hover:text-ink">{s.source}: {s.title}</a>)}
                    </div>
                  )}
                </div>
                {m.cards?.filter((c) => c.type === "chart").map((c, k) => <CardView key={`c${k}`} c={c} />)}
                {m.cards?.some((c) => c.type === "link") && <div className="flex flex-wrap gap-2">{m.cards.filter((c) => c.type === "link").map((c, k) => <CardView key={`l${k}`} c={c} />)}</div>}
                {!m.error && (
                  <div className="flex items-center gap-1 text-faint">
                    <button type="button" onClick={() => copy(i, m.content)} className="rounded-md px-1.5 py-0.5 text-[11px] hover:bg-ink/5 hover:text-ink" aria-label="Copiar resposta">{copied === i ? "Copiado ✓" : "Copiar"}</button>
                    <button type="button" onClick={() => speak(i, m.content)} className="rounded-md px-1.5 py-0.5 text-[11px] hover:bg-ink/5 hover:text-ink" aria-label={speaking === i ? "Parar leitura" : "Ouvir resposta"}>{speaking === i ? "■ Parar" : "🔊 Ouvir"}</button>
                  </div>
                )}
                {i === lastAssistant && !busy && m.suggestions && m.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {m.suggestions.map((s) => <button key={s} type="button" onClick={() => send(s)} disabled={out || !enabled} className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-xs font-medium text-ink hover:border-brand/40 hover:bg-brand-soft/40 disabled:opacity-50">{s}</button>)}
                  </div>
                )}
              </div>
            </div>
          )
        ))}

        {busy && (
          <div className="flex items-center gap-2.5" role="status">
            <LiaAvatar size={28} pulse />
            <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-line bg-surface px-3.5 py-2.5 text-xs text-muted">
              <span className="flex gap-1">{[0, 1, 2].map((k) => <span key={k} className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand/60" style={{ animationDelay: `${k * 0.15}s` }} />)}</span>
              {THINKING[phase]}
            </div>
          </div>
        )}
        <div ref={bottom} />
      </div>

      {focus && (
        <div className="mb-2 rounded-xl border border-brand/20 bg-brand-soft/60 p-2.5 text-xs">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0"><span className="font-semibold text-brand">Falando sobre:</span> <span className="font-medium">{focus.title}</span></p>
            <button type="button" onClick={onClearFocus} aria-label="Tirar este item da conversa" className="flex-none text-faint hover:text-ink">✕</button>
          </div>
          {focus.suggestions && focus.suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {focus.suggestions.map((s) => <button key={s} type="button" disabled={busy || out || !enabled} onClick={() => send(s)} className="rounded-full border border-line bg-surface px-2.5 py-1 text-left text-[11px] font-medium hover:border-line-strong disabled:opacity-50">{s}</button>)}
            </div>
          )}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="pt-2">
        {!enabled ? (
          <p className="text-sm text-muted">A {AGENT_NAME} está indisponível agora.</p>
        ) : out ? (
          <p className="text-sm text-muted">Você usou todas as mensagens de hoje. Volte amanhã.</p>
        ) : (
          <div className={`flex items-end gap-1.5 rounded-2xl border bg-surface p-1.5 shadow-card transition-colors ${dict.listening ? "border-danger/50" : "border-line focus-within:border-brand/50"}`}>
            <textarea
              ref={box}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
              rows={1}
              maxLength={1000}
              placeholder={dict.listening ? "Ouvindo… fale sua pergunta" : `Pergunte à ${AGENT_NAME}…`}
              aria-label="Sua pergunta"
              className="max-h-40 min-h-[2.5rem] flex-1 resize-none border-0 bg-transparent px-2.5 py-2 text-[0.9375rem] shadow-none outline-none ring-0 placeholder:text-faint focus:border-0 focus:shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none"
            />
            {dict.supported && (
              <button
                type="button"
                onClick={() => { if (dict.listening) dict.stop(); else { base.current = input.trim(); dict.start(); } }}
                aria-label={dict.listening ? "Parar de ouvir" : "Falar a pergunta"}
                title={dict.listening ? "Parar de ouvir" : "Falar a pergunta"}
                className={`relative flex h-10 w-10 flex-none items-center justify-center rounded-xl transition-colors ${dict.listening ? "bg-danger text-white" : "text-muted hover:bg-ink/5 hover:text-ink"}`}
              >
                {dict.listening && <span className="absolute inset-0 animate-ping rounded-xl bg-danger/40" aria-hidden />}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="relative"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              </button>
            )}
            <button type="submit" disabled={busy || input.trim().length < 2} aria-label="Enviar" className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-brand text-white transition-opacity disabled:opacity-40">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </div>
        )}
        {dict.error && <p className="mt-1.5 text-xs text-danger">{dict.error}</p>}
        <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-faint">
          <span>{typeof remaining === "number" ? `${remaining} mensagens restantes hoje` : "Respostas geradas por IA a partir dos dados do app; confira as fontes."}</span>
          {!empty && <button type="button" onClick={() => { setMsgs([]); try { localStorage.removeItem(STORE); } catch { /* ignore */ } }} className="font-semibold hover:text-ink">Nova conversa</button>}
        </div>
      </form>
    </div>
  );
}
