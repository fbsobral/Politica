import { Suspense } from "react";
import { AGENT_NAME, Chat, LiaAvatar } from "@/components/agent/chat";
import { requireUser } from "@/lib/user";

export const metadata = { title: `${AGENT_NAME} · Pergunte` };

const KNOWS: [string, string][] = [
  ["Notícias", "o que saiu hoje, na semana, por tema, político ou partido, e as checagens"],
  ["Quem te representa", "prefeito, vereadores, deputados, senadores e o que fazem"],
  ["Números", "indicadores da cidade, do estado e do país, com gráfico na conversa"],
  ["Resultados", "Pilares e metas internacionais, Diagnóstico e Score dos governos"],
  ["Dinheiro público", "orçamento, LOA, impostos e para onde vai o dinheiro"],
  ["Economia", "PIB por setor, inflação, juros, salários e Ibovespa"],
  ["Política", "agenda do Congresso, votações, eleições, partidos e seu perfil"],
];

export default async function ConversarPage() {
  const user = await requireUser();
  const hints = { city: user.municipality ?? "sua cidade", party: user.party && user.party !== "NONE" ? user.party : null, hasQuiz: Boolean(user.quizAnswers), name: user.name };
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-4 flex items-center gap-3">
          <LiaAvatar size={44} />
          <div>
            <p className="eyebrow">Assistente do Política</p>
            <h1 className="display text-3xl font-semibold leading-tight">{AGENT_NAME}</h1>
          </div>
        </header>
        <Suspense fallback={null}>
          <Chat hints={hints} autoFocus />
        </Suspense>
      </div>
      <aside className="hidden lg:block">
        <div className="card-flat sticky top-20 space-y-3 p-4 text-sm">
          <p className="font-semibold">O que a {AGENT_NAME} sabe</p>
          <ul className="space-y-2.5">
            {KNOWS.map(([t, d]) => <li key={t}><b className="block text-ink">{t}</b><span className="text-muted">{d}</span></li>)}
          </ul>
          <p className="border-t border-line pt-3 text-xs text-faint">Dica: em qualquer tela, aperte Ctrl/⌘ + K ou toque em “Perguntar” ao lado de um gráfico para falar sobre ele. O microfone usa o reconhecimento de voz do seu navegador.</p>
        </div>
      </aside>
    </div>
  );
}
