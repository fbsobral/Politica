import type { Release } from "@prisma/client";
import { db } from "@/lib/db";
import { appUrl, emailEnabled, escapeHtml, lastEmailError, layout, sendEmail } from "@/lib/email";

/*
 * Novidades da plataforma. O texto é combinado com o time e entra aqui como RASCUNHO (RELEASE_DRAFTS);
 * o admin revisa em Admin → Novidades, publica e, se quiser, envia por e-mail. Publicadas, aparecem num slider
 * para quem já usava a plataforma (uma vez por pessoa) e na página /novidades.
 */

export type ReleaseSlide = {
  title: string;
  text: string;
  tips?: string[];
  links?: { href: string; label: string }[];
  /** miniatura de tela dos tours (chave de SCREENS) */
  screen?: string;
  /** ícone, quando não há miniatura */
  art?: string;
};

export type ReleaseDraft = { slug: string; title: string; summary: string; slides: ReleaseSlide[] };

/** Telas que podem ilustrar um slide (as mesmas miniaturas dos tours). */
export const SCREEN_OPTIONS: { v: string; l: string }[] = [
  { v: "", l: "Sem miniatura (ícone)" },
  { v: "welcome", l: "Boas-vindas" }, { v: "feed", l: "Feed" }, { v: "people", l: "Representantes" }, { v: "agenda", l: "Agenda" },
  { v: "elections", l: "Eleições" }, { v: "numbers", l: "Números" }, { v: "diagnosis", l: "Diagnóstico" }, { v: "money-map", l: "Mapa do dinheiro" },
  { v: "pillars", l: "Pilares" }, { v: "pillar-basis", l: "Pilares: origem das metas" }, { v: "gdp", l: "PIB por setor" }, { v: "taxes", l: "Impostos" },
  { v: "labor-share", l: "Salários e lucros" }, { v: "infl-meta", l: "Inflação" }, { v: "ibov-chart", l: "Ibovespa" }, { v: "budget-line", l: "Orçamento" },
  { v: "fiscal-cards", l: "Expectativa fiscal" }, { v: "indicator", l: "Indicadores" }, { v: "score", l: "Score" }, { v: "chat", l: "Assistente" },
];

/** Rascunhos combinados com o time: entram como rascunho (nunca sobrescrevem o que o admin já editou). */
export const RELEASE_DRAFTS: ReleaseDraft[] = [
  {
    slug: "2026-11",
    title: "Novidades de novembro",
    summary: "Novos módulos em Números para ver resultado, e não só dinheiro: Pilares com metas internacionais, PIB por setor e Diagnóstico do gasto público. E todos os dados agora chegam até o parcial de 2026.",
    slides: [
      {
        art: "logo",
        title: "O que mudou no Política",
        text: "Em novembro, o Política ganhou novos jeitos de entender os números do governo: o que eles entregam, quem puxa a economia e onde o dinheiro público trava.",
        tips: ["Pilares: o resultado de cada área do governo, com metas", "PIB por setor: agro, indústria e serviços trimestre a trimestre", "Diagnóstico: lacunas e gargalos do gasto público", "Dados até o parcial de 2026 em todo o app"],
      },
      {
        screen: "pillars",
        title: "Pilares: o governo por resultado",
        text: "Saúde, educação, saneamento, segurança, trabalho, moradia, meio ambiente e mais: cada área com métricas e submétricas, o nosso resultado, a meta e quanto a área custa, na sua cidade, no seu estado e no país.",
        tips: ["Metas internacionais (OCDE, ONU, OMS) em quase todas as métricas", "Cada meta diz de onde veio: internacional, lei brasileira ou o melhor estado do país"],
        links: [{ href: "/pilares", label: "Ver Pilares" }],
      },
      {
        screen: "gdp",
        title: "PIB por setor",
        text: "Quem puxou e quem segurou a economia: agropecuária, indústria e serviços, com seus subsetores, e também consumo, investimento e exportações, no ano até o último trimestre contra o mesmo período do ano anterior.",
        links: [{ href: "/pib", label: "Ver PIB por setor" }],
      },
      {
        screen: "diagnosis",
        title: "Diagnóstico do gasto público",
        text: "Onde o dinheiro aprovado não chega, quais problemas não têm orçamento, o peso dos juros e quem paga a conta, com um mapa de para onde vai o dinheiro. A lente é explícita: foco em quem mais depende do serviço público.",
        links: [{ href: "/diagnostico", label: "Ver Diagnóstico" }],
      },
      {
        screen: "taxes",
        title: "Impostos e salários",
        text: "Quanto o Brasil arrecada e de quem, comparado aos países desenvolvidos e em desenvolvimento; e quanto da riqueza fica com quem trabalha, em até 50 anos.",
        links: [{ href: "/impostos", label: "Ver Impostos" }, { href: "/salarios", label: "Ver Salários e lucros" }],
      },
      {
        screen: "indicator",
        title: "Dados até 2026",
        text: "Os números agora vão até o dado mais recente de 2026, marcado como parcial, e são comparados com o mesmo período do ano anterior (por exemplo, janeiro a outubro de 2026 contra janeiro a outubro de 2025).",
        tips: ["O menu Números foi reorganizado em Resultados, Dinheiro público e Economia", "Na agenda e nas votações, os projetos de lei aparecem com um nome que dá para entender"],
        links: [{ href: "/indicadores", label: "Ver Indicadores" }],
      },
    ],
  },
];

/** Cria os rascunhos que ainda não existem no banco (pelo slug). Não mexe nos que já existem. */
export async function ensureDrafts(): Promise<void> {
  for (const d of RELEASE_DRAFTS) {
    const exists = await db.release.findUnique({ where: { slug: d.slug }, select: { id: true } });
    if (!exists) await db.release.create({ data: { slug: d.slug, title: d.title, summary: d.summary, slides: d.slides as never } }).catch(() => undefined);
  }
}

export const slidesOf = (r: Pick<Release, "slides">): ReleaseSlide[] => (Array.isArray(r.slides) ? (r.slides as unknown as ReleaseSlide[]) : []);
export const seenKey = (slug: string) => `novidades-${slug}`.slice(0, 40);

/** A novidade publicada mais recente que a pessoa ainda não viu (só para quem já usava a plataforma antes dela). */
export async function unseenRelease(user: { createdAt: Date; onboarding: unknown }): Promise<Release | null> {
  const seen = (user.onboarding ?? {}) as Record<string, string>;
  const r = await db.release.findFirst({ where: { status: "PUBLISHED", publishedAt: { gt: user.createdAt } }, orderBy: { publishedAt: "desc" } }).catch(() => null);
  return r && !seen[seenKey(r.slug)] ? r : null;
}

/* ───────── e-mail ───────── */

export function releaseEmailHtml(r: Pick<Release, "title" | "summary" | "slides" | "slug">, to?: string): string {
  const base = appUrl();
  const slides = slidesOf(r).filter((s) => s.screen || s.links?.length); // o primeiro slide (visão geral) já está no resumo
  const items = slides.map((s) => `
    <div style="border-top:1px solid #e4e4e7;padding:14px 0">
      <p style="margin:0 0 4px;font-size:16px;font-weight:700">${escapeHtml(s.title)}</p>
      <p style="margin:0;font-size:14px;line-height:1.55;color:#3f3f46">${escapeHtml(s.text)}</p>
      ${s.tips?.length ? `<ul style="margin:8px 0 0;padding-left:18px;font-size:13px;color:#52525b">${s.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>` : ""}
      ${s.links?.length ? `<p style="margin:8px 0 0">${s.links.map((l) => `<a href="${base}${l.href}" style="color:#17407f;font-weight:600;font-size:14px;text-decoration:none;margin-right:14px">${escapeHtml(l.label)} →</a>`).join("")}</p>` : ""}
    </div>`).join("");
  return layout(r.title, `
    <p style="margin:0 0 12px;font-size:15px;line-height:1.55">${escapeHtml(r.summary)}</p>
    ${items}
    <p style="margin:18px 0 0"><a href="${base}/novidades" style="display:inline-block;background:#17407f;color:#fff;padding:10px 16px;border-radius:999px;font-weight:600;font-size:14px;text-decoration:none">Ver todas as novidades</a></p>
    <p style="margin:16px 0 0;font-size:12px;color:#71717a">Você recebe este e-mail porque usa o Política. Para não receber novidades, desligue em Configurações → E-mails.</p>`, to);
}

/** Envia a novidade para todos os usuários que aceitam e-mails de novidades e ainda não receberam esta. */
export async function sendReleaseEmails(releaseId: string): Promise<{ sent: number; failed: number; skipped: number; error?: string }> {
  const r = await db.release.findUnique({ where: { id: releaseId } });
  if (!r || r.status !== "PUBLISHED") return { sent: 0, failed: 0, skipped: 0, error: "novidade não publicada" };
  if (!emailEnabled()) return { sent: 0, failed: 0, skipped: 0, error: "envio de e-mail desligado (RESEND_API_KEY)" };
  const users = await db.user.findMany({ where: { newsEmails: true, NOT: { clerkId: { startsWith: "pending:" } }, releaseEmails: { none: { releaseId } } }, select: { id: true, email: true } });
  let sent = 0, failed = 0;
  for (const u of users) {
    const ok = await sendEmail({ to: u.email, subject: `${r.title} · Política`, html: releaseEmailHtml(r, u.email) });
    if (ok) {
      sent++;
      await db.releaseEmail.create({ data: { releaseId, userId: u.id } }).catch(() => undefined);
    } else failed++;
    await new Promise((res) => setTimeout(res, 600)); // limite de envios por segundo do provedor
  }
  await db.release.update({ where: { id: releaseId }, data: { emailedAt: new Date() } });
  return { sent, failed, skipped: 0, ...(failed ? { error: lastEmailError ?? undefined } : {}) };
}
