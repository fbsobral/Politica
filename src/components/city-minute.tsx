import Link from "next/link";
import { LiaAskBar, LiaChip } from "@/components/lia-ask";
import { peekBudget } from "@/lib/budget";
import { db } from "@/lib/db";
import { scopeWhere } from "@/lib/feed";
import { formatValue } from "@/lib/indicators/format";
import { getPillars, type PillarsReport } from "@/lib/pillars";
import type { requireUser } from "@/lib/user";

type User = Awaited<ReturnType<typeof requireUser>>;

/*
 * "Sua cidade em 1 minuto": o topo da página inicial. Em vez de a pessoa caçar telas, as quatro respostas que mais
 * importam já aparecem aqui (como estamos, para onde vai o dinheiro, quem decide, o que mudou), cada uma levando
 * à tela certa ou à Lia. Tudo vem do que já está guardado; os Pilares ficam 6 horas em memória.
 */

const memo = new Map<string, { at: number; r: PillarsReport | null }>();
async function pillarsCached(user: User): Promise<PillarsReport | null> {
  const key = `${user.uf}:${user.municipalityKey}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.r;
  const r = await getPillars("MUNICIPAL", { uf: user.uf ?? "", municipalityKey: user.municipalityKey ?? "", municipality: user.municipality ?? "" }).catch(() => null);
  memo.set(key, { at: Date.now(), r });
  return r;
}

const brl = (v: number) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`;

function Card({ eyebrow, title, children, href, cta, ask }: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode; href: string; cta: string; ask: string }) {
  return (
    <article className="card-flat flex flex-col p-4">
      <p className="eyebrow">{eyebrow}</p>
      <h3 className="mt-1 text-[1.02rem] font-semibold leading-snug">{title}</h3>
      {children && <div className="mt-1 text-sm leading-relaxed text-muted">{children}</div>}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
        <Link href={href} className="text-sm font-semibold text-brand hover:underline">{cta} →</Link>
        <LiaChip question={ask} />
      </div>
    </article>
  );
}

export async function CityMinute({ user }: { user: User }) {
  const city = user.municipality ?? "sua cidade";
  const loc = { uf: user.uf ?? "", municipalityKey: user.municipalityKey ?? "" };
  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const [pil, budget, mayor, councilors, weekNews] = await Promise.all([
    pillarsCached(user),
    peekBudget("MUNICIPAL", loc).catch(() => null),
    db.politician.findFirst({ where: { role: "PREFEITO", uf: loc.uf, municipalityKey: loc.municipalityKey }, select: { name: true, ballotName: true, party: true } }),
    db.politician.count({ where: { role: "VEREADOR", uf: loc.uf, municipalityKey: loc.municipalityKey } }),
    db.article.findMany({ where: { classified: true, factCheck: false, publishedAt: { gte: weekAgo }, ...scopeWhere(user, "MUNICIPAL") }, orderBy: { publishedAt: "desc" }, take: 40, select: { title: true } }),
  ]);

  // como estamos: metas cumpridas e o ponto mais crítico
  const ms = (pil?.pillars ?? []).flatMap((p) => p.metrics.flatMap((m) => [m, ...m.children]).map((m) => ({ m, p })));
  const scored = ms.filter(({ m }) => m.target && (m.status === "ok" || m.status === "perto" || m.status === "longe"));
  const ok = scored.filter(({ m }) => m.status === "ok").length;
  const crit = scored.filter(({ m }) => m.status === "longe" && m.target!.value !== 0 && m.level === "MUNICIPAL").sort((a, b) => Math.abs(b.m.value - b.m.target!.value) / Math.abs(b.m.target!.value) - Math.abs(a.m.value - a.m.target!.value) / Math.abs(a.m.target!.value))[0];

  // dinheiro: as 3 maiores áreas, em reais por pessoa por mês (mais fácil de imaginar que bilhões)
  const a = budget?.annual;
  const perMonth = (v: number) => (budget?.population ? v / budget.population / 12 : null);
  const top = a?.expense.filter((x) => x.code !== "outros").slice(0, 3) ?? [];

  return (
    <section aria-label={`${city} em 1 minuto`} className="mb-8 space-y-3">
      <LiaAskBar city={city} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Card eyebrow="Como estamos" href="/pilares" cta="Ver os resultados" ask={`Em ${city}, em que estamos melhor e pior? O que mais precisa melhorar?`}
          title={scored.length ? <>{city} cumpre <span className={ok / scored.length >= 0.6 ? "text-ok" : ok / scored.length >= 0.35 ? "text-estadual" : "text-danger"}>{ok} de {scored.length}</span> metas de saúde, educação, saneamento e mais</> : "Os resultados da cidade estão sendo preparados"}>
          {crit && <>O que mais precisa melhorar: <b className="text-ink">{crit.m.name.toLowerCase()}</b> ({formatValue(crit.m.value, crit.m.unit, crit.m.decimals)}; a meta é {formatValue(crit.m.target!.value, crit.m.unit, crit.m.decimals)}).</>}
        </Card>
        <Card eyebrow="Para onde vai o dinheiro" href="/orcamento" cta="Ver o orçamento" ask={`Para onde vai o dinheiro de ${city}? Quanto vai para saúde e educação por pessoa?`}
          title={a ? <>A prefeitura gastou {perMonth(a.expenseTotal) ? <span className="whitespace-nowrap">{brl(perMonth(a.expenseTotal)!)} por pessoa por mês</span> : "o orçamento"} em {a.year}</> : "O orçamento da cidade está sendo preparado"}>
          {top.length > 0 && <>Mais vai para {top.map((x, i) => <span key={x.name}>{i ? (i === top.length - 1 ? " e " : ", ") : ""}<b className="text-ink">{x.name.toLowerCase()}</b> ({Math.round(x.share * 100)}%)</span>)}.</>}
        </Card>
        <Card eyebrow="Quem decide" href="/representantes" cta="Ver quem te representa" ask={`Quem governa ${city} e como a Câmara Municipal está dividida?`}
          title={mayor ? <>Prefeito(a): {mayor.ballotName ?? mayor.name}{mayor.party ? ` (${mayor.party})` : ""}</> : `Quem governa ${city}`}>
          {councilors > 0 ? <>{councilors} vereadores na Câmara Municipal fazem as leis da cidade e fiscalizam a prefeitura.</> : "Deputados, senadores e governador também decidem sobre a sua vida."}
        </Card>
        <Card eyebrow="O que mudou esta semana" href="/?esfera=municipal" cta="Ver as notícias" ask={`Resuma o que aconteceu na política de ${city} nesta semana, de forma simples.`}
          title={weekNews.length ? <>{weekNews.length >= 40 ? "Mais de 40" : weekNews.length} notícias sobre {city} nos últimos 7 dias</> : `Nenhuma notícia nova sobre ${city} esta semana`}>
          {weekNews[0] && <>A mais recente: “{weekNews[0].title}”</>}
        </Card>
      </div>
    </section>
  );
}

export function CityMinuteSkeleton() {
  return (
    <div className="mb-8 space-y-3" aria-busy="true">
      <div className="skeleton h-14" />
      <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((k) => <div key={k} className="skeleton h-36" />)}</div>
    </div>
  );
}
