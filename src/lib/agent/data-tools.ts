import type Anthropic from "@anthropic-ai/sdk";
import type { User } from "@prisma/client";
import { UF_CODE, brlShort, type BudgetScope } from "@/lib/budget";
import { db } from "@/lib/db";
import { ibgeIdFor } from "@/lib/ibge";
import { INDICATORS, getSeries } from "@/lib/indicators/catalog";
import { lastClosedYear, partialOf, type Geo, type Scope } from "@/lib/indicators/core";
import { formatValue } from "@/lib/indicators/format";
import { TARGETS } from "@/lib/indicators/targets";
import { normalize } from "@/lib/text";
import { UFS } from "@/lib/taxonomy";

/*
 * Ferramentas de dados da Lia: tudo o que as telas de Números mostram (indicadores, pilares, diagnóstico, PIB por setor,
 * inflação, Ibovespa, impostos, salários, expectativa fiscal, score), eleições, checagens e novidades.
 * Além do texto para o modelo, podem devolver "cartões" que a conversa mostra: gráficos e atalhos para telas.
 */

export type ChartCard = { type: "chart"; title: string; unit: string; decimals: number; series: { name: string; values: Record<number, number> }[]; partial?: { year: number; label: string } | null; source: string };
export type LinkCard = { type: "link"; href: string; label: string };
export type Card = ChartCard | LinkCard;
export type ToolCtx = { user: User; cards: Card[] };

const ESFERA = { type: "string", enum: ["municipal", "estadual", "federal"], description: "municipal = cidade do usuário; estadual = estado dele; federal = Brasil. Padrão: municipal (ou federal, quando só existe para o país)." } as const;

export const DATA_TOOLS: Anthropic.Tool[] = [
  {
    name: "indicador",
    description: "Série anual de um indicador do app (economia, dívida, emprego, renda, pobreza, desigualdade, saúde, educação, saneamento, segurança, trânsito, moradia, meio ambiente...) na cidade, no estado ou no país, com a meta de referência. Use o id do CATÁLOGO DE INDICADORES do sistema ou palavras do nome. Com grafico=true mostra um gráfico na conversa.",
    input_schema: { type: "object", properties: { indicador: { type: "string", description: "id do catálogo (ex.: 'desemprego') ou palavras do nome" }, esfera: ESFERA, anos: { type: "integer", description: "quantos anos (padrão 10, máximo 30)" }, comparar: { type: "boolean", description: "mostrar cidade, estado e país juntos" }, grafico: { type: "boolean" } }, required: ["indicador"] },
  },
  {
    name: "pilares",
    description: "Resultado de cada área do governo (saúde, educação, saneamento, segurança, mobilidade, pobreza e desigualdade, trabalho, moradia, economia, contas públicas, famílias, meio ambiente): métricas, metas (internacionais, brasileiras ou projeções) e situação (na meta, perto, longe). Sem 'pilar', devolve o resumo de todos.",
    input_schema: { type: "object", properties: { esfera: ESFERA, pilar: { type: "string", description: "ex.: 'saude', 'educacao', 'saneamento', 'seguranca', 'trabalho', 'moradia', 'ambiente'" } } },
  },
  {
    name: "diagnostico",
    description: "Diagnóstico do gasto público: lacunas e gargalos (dinheiro aprovado que não chega, problemas sem orçamento, prioridades, quem paga a conta, investimento), com a lente 'foco na base da pirâmide'.",
    input_schema: { type: "object", properties: { esfera: ESFERA } },
  },
  {
    name: "pib_setores",
    description: "PIB do Brasil por setor (agropecuária, indústria e subsetores, serviços e subsetores) e por componente da demanda (consumo, investimento, exportações): crescimento acumulado no ano contra o mesmo período, último trimestre, 4 trimestres e anos fechados, com peso e contribuição.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "inflacao",
    description: "Inflação (IPCA em 12 meses, no mês e no ano), meta, expectativas do Focus para os próximos anos, Selic e os grupos de preços (alimentação, transportes...).",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "ibovespa",
    description: "Ibovespa: último fechamento, variação em períodos, dias de maiores altas e quedas e os motivos prováveis (notícias e sinais ligados).",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "impostos",
    description: "Carga tributária do Brasil (% do PIB, por tipo de imposto: renda, consumo, propriedade, folha...) comparada com países desenvolvidos e em desenvolvimento (OCDE).",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "salarios_lucros",
    description: "Participação dos salários no PIB, taxa de exploração (excedente ÷ salários) e taxa de lucro no Brasil, com a série histórica.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "expectativa_fiscal",
    description: "Execução do orçamento do ano corrente (previsto na LOA × realizado até o último bimestre) e a projeção de fechamento: se a receita e a despesa seguem a LOA, e o resultado primário.",
    input_schema: { type: "object", properties: { esfera: ESFERA } },
  },
  {
    name: "score_governos",
    description: "Score dos governos: nota de 0 a 100 por ano (50% economia, 50% social) e a média de cada governo (presidentes, governadores ou prefeitos).",
    input_schema: { type: "object", properties: { esfera: ESFERA } },
  },
  {
    name: "eleicoes",
    description: "Candidatos das eleições (presidente, governador, senado) do estado do usuário, com partido e situação.",
    input_schema: { type: "object", properties: { cargo: { type: "string", enum: ["presidente", "governador", "senador", "todos"] } } },
  },
  {
    name: "checagens",
    description: "Checagens de fatos recentes (boatos e declarações verificados por agências), opcionalmente por assunto.",
    input_schema: { type: "object", properties: { assunto: { type: "string" } } },
  },
  {
    name: "novidades",
    description: "O que há de novo na plataforma Política (novidades publicadas).",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "abrir_tela",
    description: "Coloca na conversa um botão para o usuário abrir uma tela do app. Use sempre que a resposta tiver uma tela onde a pessoa pode ver mais (no máximo 2 por resposta). Caminhos válidos: / /representantes /partidos /perfil /agenda /eleicoes /checagens /diario-oficial /alertas /favoritos /diagnostico /pilares /indicadores /score /roi /orcamento /expectativa-fiscal /impostos /pib /inflacao /salarios /ibovespa /novidades /configuracoes; telas com esfera aceitam ?esfera=municipal|estadual|federal.",
    input_schema: { type: "object", properties: { caminho: { type: "string" }, rotulo: { type: "string", description: "texto curto do botão, ex.: 'Ver Pilares da cidade'" } }, required: ["caminho", "rotulo"] },
  },
];

export const DATA_TOOL_NAMES = new Set(DATA_TOOLS.map((t) => t.name));

/* ───────── ajudantes ───────── */

const scopeOf = (e: unknown, fallback: BudgetScope = "MUNICIPAL"): BudgetScope => (({ municipal: "MUNICIPAL", estadual: "ESTADUAL", federal: "FEDERAL" }) as Record<string, BudgetScope>)[String(e)] ?? fallback;
const placeOf = (user: User, s: Scope) => (s === "MUNICIPAL" ? user.municipality ?? "cidade" : s === "ESTADUAL" ? UFS[user.uf ?? ""] ?? user.uf ?? "estado" : "Brasil");
const p1 = (v: number | null | undefined, sign = true) => (v == null ? "—" : `${sign && v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const loc = (u: User) => ({ uf: u.uf ?? "", municipalityKey: u.municipalityKey ?? "" });
async function geoOf(u: User): Promise<Geo> {
  return { uf: u.uf ?? "", ufCode: UF_CODE[u.uf ?? ""] ?? 0, ibge: String((await ibgeIdFor(u.uf ?? "", u.municipalityKey ?? "").catch(() => null)) ?? ""), municipalityKey: u.municipalityKey ?? "" };
}

/** Catálogo compacto para o sistema (id: nome [esferas]). */
export function catalogText(): string {
  return INDICATORS.filter((i) => !i.bundle).map((i) => `${i.id}: ${i.name} [${(["MUNICIPAL", "ESTADUAL", "FEDERAL"] as Scope[]).filter((s) => i.fetch[s]).map((s) => s[0]).join("")}]`).join("; ");
}

function findIndicator(q: string) {
  const n = normalize(q);
  return INDICATORS.find((i) => i.id === q || i.id === n.replace(/\s+/g, "-")) ?? INDICATORS.map((i) => ({ i, hits: n.split(" ").filter((w) => w.length >= 3 && normalize(`${i.name} ${i.id}`).includes(w)).length })).filter((x) => x.hits).sort((a, b) => b.hits - a.hits)[0]?.i;
}

/* ───────── ferramentas ───────── */

async function indicador(ctx: ToolCtx, input: { indicador?: string; esfera?: string; anos?: number; comparar?: boolean; grafico?: boolean }): Promise<string> {
  const ind = findIndicator(String(input.indicador ?? ""));
  if (!ind) return "Indicador não encontrado no catálogo.";
  const years = Math.min(30, Math.max(3, Math.round(input.anos ?? 10)));
  const geo = await geoOf(ctx.user);
  const wanted = scopeOf(input.esfera, ind.fetch.MUNICIPAL ? "MUNICIPAL" : ind.fetch.ESTADUAL ? "ESTADUAL" : "FEDERAL");
  const scopes = (input.comparar ? (["MUNICIPAL", "ESTADUAL", "FEDERAL"] as Scope[]) : [wanted]).filter((s) => ind.fetch[s]);
  if (!scopes.length) return `${ind.name} não existe para essa esfera (só ${Object.keys(ind.fetch).join(", ").toLowerCase()}).`;
  const from = lastClosedYear() - years + 1;
  const lines: string[] = [`${ind.name} (${ind.source}). ${ind.desc}`];
  const series: ChartCard["series"] = [];
  let partial: ChartCard["partial"] = null;
  for (const s of scopes) {
    const v = await getSeries(ind, s, geo).catch(() => null);
    if (!v) { lines.push(`${placeOf(ctx.user, s)}: sem dado.`); continue; }
    const ys = Object.keys(v).map(Number).filter((y) => y >= from).sort((a, b) => a - b);
    const p = partialOf(v);
    if (p) partial = { year: p.year, label: p.label };
    lines.push(`${placeOf(ctx.user, s)}: ${ys.map((y) => `${y}${p?.year === y ? ` (parcial ${p.label})` : ""} ${formatValue(v[y], ind.unit, ind.decimals ?? 1)}`).join("; ")}${p?.prev != null ? `; mesmo período do ano anterior: ${formatValue(p.prev, ind.unit, ind.decimals ?? 1)}` : ""}.`);
    series.push({ name: placeOf(ctx.user, s), values: Object.fromEntries(ys.map((y) => [y, v[y]])) });
  }
  const t = TARGETS[ind.id];
  if (t) lines.push(`Meta de referência: ${t.ref}.`);
  if (ind.better) lines.push(`Direção desejável: ${ind.better === "down" ? "quanto menor, melhor" : "quanto maior, melhor"}.`);
  if (input.grafico !== false && series.some((s) => Object.keys(s.values).length > 1)) {
    ctx.cards.push({ type: "chart", title: ind.name, unit: ind.unit, decimals: ind.decimals ?? 1, series, partial, source: ind.source });
    lines.push("(Um gráfico desta série foi mostrado ao usuário.)");
  }
  return lines.join("\n");
}

async function pilares(ctx: ToolCtx, input: { esfera?: string; pilar?: string }): Promise<string> {
  const { getPillars, BASIS } = await import("@/lib/pillars");
  const scope = scopeOf(input.esfera);
  const r = await getPillars(scope, { ...loc(ctx.user), municipality: ctx.user.municipality ?? "" });
  const want = input.pilar ? normalize(input.pilar) : null;
  const list = want ? r.pillars.filter((p) => p.id === want || normalize(p.name).includes(want)) : r.pillars;
  if (!list.length) return "Pilar não encontrado. Pilares: " + r.pillars.map((p) => p.id).join(", ");
  const fmt = (m: { value: number; unit: Parameters<typeof formatValue>[1]; decimals: number }, v: number) => formatValue(v, m.unit, m.decimals);
  const label = { ok: "na meta", perto: "perto da meta", longe: "longe da meta", "sem-meta": "sem referência", contexto: "contexto" } as const;
  return `${r.place} (${scope.toLowerCase()}):\n` + list.map((p) => {
    const ms = p.metrics.flatMap((m) => [m, ...m.children]);
    if (!want) return `- ${p.name}: ${p.counts.ok} na meta, ${p.counts.perto} perto, ${p.counts.longe} longe${p.spend?.perCapita ? `; gasto ${brlShort(p.spend.perCapita)}/hab (${(p.spend.share * 100).toFixed(1)}% do orçamento)` : ""}${p.nationalOnly ? " (só dado nacional)" : ""}.`;
    return `${p.name}: ${p.question}\nQuem cuida: ${p.who}\n${ms.map((m) => `- ${m.name}: ${fmt(m, m.value)} em ${m.year}${m.partial ? ` (parcial ${m.partial.label})` : ""}${m.level !== scope ? ` [dado do ${m.level === "ESTADUAL" ? "estado" : "país"}]` : ""}; ${m.target ? `meta ${fmt(m, m.target.value)} (${BASIS[m.target.basis].label}: ${m.target.text})` : "sem meta"}; ${label[m.status]}${m.trend ? `; ${m.trend.dir} desde ${m.trend.year}` : ""}`).join("\n")}\nLacunas sem dado: ${p.gaps.map((g) => `${g.name} (meta: ${g.target})`).join("; ") || "nenhuma"}.`;
  }).join("\n");
}

async function diagnostico(ctx: ToolCtx, input: { esfera?: string }): Promise<string> {
  const { getDiagnosis } = await import("@/lib/diagnosis");
  const d = await getDiagnosis(scopeOf(input.esfera), loc(ctx.user));
  if (!d) return "Diagnóstico indisponível agora.";
  return `${d.entity}: ${d.findings.length} achados (lente: foco na base da pirâmide).\n` + d.findings.slice(0, 8).map((f) => `- [${f.severity === 3 ? "grave" : f.severity === 2 ? "importante" : "atenção"}] ${f.title}. ${f.summary} Evidências: ${f.evidence.map((e) => `${e.label} ${e.value}`).join("; ")}. Caminhos: ${f.options.join(" | ")}`).join("\n") + (d.map ? `\nMapa do dinheiro ${d.map.year}: receitas ${d.map.revenue.map((n) => `${n.name} ${brlShort(n.value)}`).join(", ")}; despesas ${d.map.expense.map((n) => `${n.name} ${brlShort(n.value)}`).join(", ")}.` : "");
}

async function pibSetores(ctx: ToolCtx): Promise<string> {
  const { getGdp, quarterLabel } = await import("@/lib/gdp");
  const g = await getGdp();
  if (!g) return "Contas Trimestrais indisponíveis agora.";
  const L = g.latest;
  const row = (r: typeof g.pib) => `${r.name}: ${p1(r.acc)} no ano (${quarterLabel(L.q)}), ${p1(r.yoy)} no ${L.q}º tri, ${p1(r.last4)} em 4 tri, ${L.year - 1}: ${p1(r.annual[L.year - 1])}${r.share != null ? `, peso ${(r.share * 100).toFixed(1)}%` : ""}`;
  const series = [g.pib, ...g.supply.filter((r) => !r.parent && r.code !== 90706)].map((r) => ({ name: r.name, values: { ...Object.fromEntries(Object.entries(r.annual).filter(([y]) => Number(y) >= L.year - 10)), ...(L.q < 4 && r.acc != null ? { [L.year]: r.acc } : {}) } as Record<number, number> }));
  ctx.cards.push({ type: "chart", title: "Crescimento real por setor (% ao ano)", unit: "pct", decimals: 1, series, partial: L.q < 4 ? { year: L.year, label: quarterLabel(L.q) } : null, source: "IBGE, Contas Trimestrais" });
  return `PIB do Brasil, último trimestre publicado: ${L.q}º de ${L.year} (comparações contra o mesmo período do ano anterior, em volume).\n${row(g.pib)}\nSetores:\n${g.supply.map((r) => `- ${r.parent ? "  " : ""}${row(r)}`).join("\n")}\nDemanda:\n${g.demand.map((r) => `- ${row(r)}`).join("\n")}\n(Um gráfico do crescimento por setor foi mostrado ao usuário.)`;
}

async function inflacao(): Promise<string> {
  const { getInflation, cmnMeta } = await import("@/lib/inflation");
  const d = await getInflation();
  if (!d) return "Dados de inflação indisponíveis agora.";
  const meta = d.ref ? cmnMeta(d.ref.year) : null;
  const sel = d.selic.at(-1);
  return [
    `IPCA${d.ref ? ` (${String(d.ref.month).padStart(2, "0")}/${d.ref.year})` : ""}: ${p1(d.headline.y12, false)} em 12 meses, ${p1(d.headline.m)} no mês, ${p1(d.headline.ytd, false)} no ano.${meta ? ` Meta: ${meta.center}% (tolerância ±${meta.tol} p.p.).` : ""}`,
    `Focus${d.focus.date ? ` (${d.focus.date})` : ""}: ${d.focus.ipca.map((f) => `${f.year} ${f.median}%`).join(", ")}${d.focus.next12 != null ? `; próximos 12 meses ${d.focus.next12}%` : ""}.${d.focus.selic?.length ? ` Selic esperada: ${d.focus.selic.map((f) => `${f.year} ${f.median}%`).join(", ")}.` : ""}`,
    sel ? `Selic hoje: ${sel.v}% ao ano.` : "",
    `Grupos (12 meses): ${d.groups.map((g) => `${g.name} ${p1(g.y12, false)}`).join("; ")}.`,
  ].filter(Boolean).join("\n");
}

async function ibovespa(): Promise<string> {
  const { getIbovespa } = await import("@/lib/ibovespa");
  const d = await getIbovespa();
  if (!d?.points.length) return "Dados do Ibovespa indisponíveis agora.";
  const pts = d.points, last = pts.at(-1)!;
  const back = (days: number) => { const t = new Date(last.d).getTime() - days * 864e5; return [...pts].reverse().find((p) => new Date(p.d).getTime() <= t); };
  const chg = (p?: { close: number }) => (p ? p1((last.close / p.close - 1) * 100) : "—");
  const moves = [...d.moves].sort((a, b) => b.d.localeCompare(a.d)).slice(0, 5);
  return `Ibovespa em ${last.d}: ${Math.round(last.close).toLocaleString("pt-BR")} pontos. Variação: 1 mês ${chg(back(30))}, 12 meses ${chg(back(365))}, 5 anos ${chg(pts[0])}.\nDias marcantes recentes:\n${moves.map((m) => `- ${m.d}: ${p1(m.ret)}; temas: ${m.themes.slice(0, 3).map((t) => t.id).join(", ") || "sem tema claro"} (confiança ${m.confidence}); ${m.articles.slice(0, 2).map((a) => `"${a.title}" (${a.source})`).join("; ")}`).join("\n")}`;
}

async function impostos(): Promise<string> {
  const { getTaxes } = await import("@/lib/taxes");
  const d = await getTaxes();
  if (!d) return "Dados de impostos indisponíveis agora.";
  const i = d.years.length - 1, y = d.years[i];
  const name: Record<string, string> = { _T: "Total", T_1000: "Renda e lucros", T_1100: "Renda das pessoas", T_1200: "Lucro das empresas", T_2000: "Contribuições sociais", T_3000: "Folha de pagamento", T_4000: "Propriedade", T_5000: "Bens e serviços (consumo)", T_6000: "Outros" };
  const med = (g: { pct: number | null }[]) => g[i]?.pct ?? null;
  return `Carga tributária em ${y} (% do PIB; Brasil × média dos países desenvolvidos × em desenvolvimento):\n` + d.series.filter((s) => name[s.code]).map((s) => `- ${name[s.code]}: Brasil ${s.brazil.pct[i]?.toFixed(1) ?? "—"}%, desenvolvidos ${med(s.developed)?.toFixed(1) ?? "—"}%, em desenvolvimento ${med(s.developing)?.toFixed(1) ?? "—"}%`).join("\n") + `\nFonte: ${d.source}.`;
}

async function salariosLucros(): Promise<string> {
  const { getLaborShare } = await import("@/lib/labor-share");
  const d = await getLaborShare();
  if (!d?.annual.length) return "Dados de salários e lucros indisponíveis agora.";
  const pts = d.annual.slice(-12);
  return `Brasil (${d.annualSource ?? "contas nacionais"}), por ano: ${pts.map((p) => `${p.period}: salários ${p.wageGdp != null ? (p.wageGdp * 100).toFixed(1) + "% do PIB" : "—"}, exploração ${p.exploitation.toFixed(2)}`).join("; ")}.${d.longRun.length ? ` Longo prazo (Penn World Table): ${d.longRun.filter((_, k, arr) => k % 5 === 0 || k === arr.length - 1).map((p) => `${p.year}: salários ${(p.share * 100).toFixed(1)}%, exploração ${p.exploitation.toFixed(2)}${p.profitRate != null ? `, taxa de lucro ${(p.profitRate * 100).toFixed(1)}%` : ""}`).join("; ")}.` : ""}\nExploração = excedente operacional e rendimento misto ÷ salários (Clara Mattei / Marx).`;
}

async function expectativaFiscal(ctx: ToolCtx, input: { esfera?: string }): Promise<string> {
  const { getFiscal, loaStatus } = await import("@/lib/fiscal");
  const f = await getFiscal(scopeOf(input.esfera), loc(ctx.user));
  if (!f) return "Relatório bimestral indisponível agora.";
  const rp = f.projection["total:revenue"], ep = f.projection["total:expense"];
  const st = (p: number | undefined, loa: number) => (p ? loaStatus(p, loa) : null);
  return `${f.entity}, ${f.year} até o ${f.period}º bimestre: receita ${brlShort(f.totals.revenue.done)} de ${brlShort(f.totals.revenue.initial)} previstos na LOA; despesa empenhada ${brlShort(f.totals.expense.done)} de ${brlShort(f.totals.expense.initial)}.${rp ? ` Projeção da receita no fechamento: ${brlShort(rp.value)} (${st(rp.value, f.totals.revenue.initial) ?? "?"} da LOA).` : ""}${ep ? ` Projeção da despesa: ${brlShort(ep.value)} (${st(ep.value, f.totals.expense.initial) ?? "?"} da LOA).` : ""}${f.primary ? ` Resultado primário: meta ${f.primary.meta != null ? brlShort(f.primary.meta) : "—"}, realizado ${f.primary.realized != null ? brlShort(f.primary.realized) : "—"}.` : ""}`;
}

async function scoreGovernos(ctx: ToolCtx, input: { esfera?: string }): Promise<string> {
  const { PRESIDENTS, computeScore, cycleTerms, defaultSelection } = await import("@/lib/indicators/score");
  const { getTermNames } = await import("@/lib/indicators/mandates");
  const scope = scopeOf(input.esfera, "FEDERAL");
  const geo = await geoOf(ctx.user);
  const terms = scope === "FEDERAL" ? PRESIDENTS : cycleTerms(scope, await getTermNames(scope, geo));
  const r = await computeScore(scope, geo, defaultSelection(scope), lastClosedYear() - 19, terms);
  return `Score (${placeOf(ctx.user, scope)}; 0 a 100 = proximidade das metas de referência; 50% economia, 50% social):\nPor ano: ${r.years.filter((y) => y.total != null).slice(-12).map((y) => `${y.year} ${y.total!.toFixed(0)}`).join(", ")}.\nPor governo: ${r.terms.filter((t) => t.avg != null).map((t) => `${t.name} (${t.from}–${t.to}) ${t.avg!.toFixed(0)}`).join("; ")}.\nÉ uma medida do app sobre indicadores escolhidos, não uma avaliação política.`;
}

async function eleicoes(ctx: ToolCtx, input: { cargo?: string }): Promise<string> {
  const office = ({ presidente: "PRESIDENTE", governador: "GOVERNADOR", senador: "SENADOR" } as Record<string, string>)[String(input.cargo)];
  const rows = await db.candidate.findMany({ where: { ...(office ? { office: office as never } : {}), OR: [{ uf: null }, { uf: ctx.user.uf ?? "" }] }, orderBy: [{ office: "asc" }, { ballotName: "asc" }], take: 60 });
  if (!rows.length) return "Sem candidatos cadastrados para esses cargos.";
  const by = new Map<string, string[]>();
  for (const c of rows) by.set(c.office, [...(by.get(c.office) ?? []), `${c.ballotName}${c.number ? ` (${c.number})` : ""}, ${c.party ?? "s/p"}${c.status ? `, ${c.status}` : ""}`]);
  return [...by.entries()].map(([o, l]) => `${o}: ${l.join("; ")}`).join("\n");
}

async function checagens(ctx: ToolCtx, input: { assunto?: string }): Promise<string> {
  const words = normalize(String(input.assunto ?? "")).split(" ").filter((w) => w.length >= 3).slice(0, 4);
  const rows = await db.article.findMany({ where: { factCheck: true, classified: true, ...(words.length ? { AND: words.map((w) => ({ searchText: { contains: w } })) } : {}) }, include: { source: { select: { name: true } } }, orderBy: { publishedAt: "desc" }, take: 6 });
  return rows.length ? rows.map((a) => `- ${a.title} (${a.source.name}, ${a.publishedAt.toLocaleDateString("pt-BR")})`).join("\n") : "Nenhuma checagem encontrada.";
}

async function novidades(): Promise<string> {
  const { slidesOf } = await import("@/lib/releases");
  const r = await db.release.findFirst({ where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" } });
  if (!r) return "Ainda não há novidades publicadas.";
  return `${r.title} (${r.publishedAt?.toLocaleDateString("pt-BR")}): ${r.summary}\n${slidesOf(r).map((s) => `- ${s.title}: ${s.text}`).join("\n")}`;
}

const VALID = /^\/(|representantes|partidos|perfil|agenda|eleicoes|checagens|diario-oficial|alertas|favoritos|diagnostico|pilares|indicadores|score|roi|orcamento|expectativa-fiscal|impostos|pib|inflacao|salarios|ibovespa|novidades|configuracoes)(\/[\w-]+)?(\?esfera=(municipal|estadual|federal))?$/;
function abrirTela(ctx: ToolCtx, input: { caminho?: string; rotulo?: string }): string {
  const href = String(input.caminho ?? "");
  if (!VALID.test(href)) return "Caminho inválido.";
  if (ctx.cards.filter((c) => c.type === "link").length >= 2 || ctx.cards.some((c) => c.type === "link" && c.href === href)) return "Botão já mostrado.";
  ctx.cards.push({ type: "link", href, label: String(input.rotulo ?? "Abrir").slice(0, 40) });
  return "Botão mostrado.";
}

export async function runDataTool(ctx: ToolCtx, name: string, input: Record<string, unknown>): Promise<string> {
  switch (name) {
    case "indicador": return indicador(ctx, input);
    case "pilares": return pilares(ctx, input);
    case "diagnostico": return diagnostico(ctx, input);
    case "pib_setores": return pibSetores(ctx);
    case "inflacao": return inflacao();
    case "ibovespa": return ibovespa();
    case "impostos": return impostos();
    case "salarios_lucros": return salariosLucros();
    case "expectativa_fiscal": return expectativaFiscal(ctx, input);
    case "score_governos": return scoreGovernos(ctx, input);
    case "eleicoes": return eleicoes(ctx, input);
    case "checagens": return checagens(ctx, input);
    case "novidades": return novidades();
    case "abrir_tela": return abrirTela(ctx, input);
    default: return "Ferramenta desconhecida.";
  }
}
