import Link from "next/link";
import { IconBell, IconChart, IconCoins, IconCompass, IconFlag, IconShield, IconStar, IconUser, IconVote } from "@/components/icons";
import { NUMBERS_SECTIONS } from "@/lib/menu";
import { PageHeader } from "@/components/ui";
import { GeneralTourButton } from "@/components/onboarding/tour";
import { requireUser } from "@/lib/user";

export const metadata = { title: "Mais" };

export default async function MaisPage() {
  const user = await requireUser();
  const items = [
    { href: "/conversar", t: "Pergunte", d: "Converse com o assistente sobre política", i: <IconCompass /> },
    { href: "/partidos", t: "Partidos", d: "Notícias, perfil e eleitos de cada partido", i: <IconFlag /> },
    { href: "/perfil", t: "Você", d: "Seu perfil político e os partidos mais próximos", i: <IconCompass /> },
    { href: "/eleicoes", t: "Eleições", d: "Candidatos, pesquisas e notícias por cargo", i: <IconVote /> },
    { href: "/diagnostico", t: "Diagnóstico", d: "Lacunas e gargalos do gasto público", i: <IconShield /> },
    { href: "/pilares", t: "Pilares", d: "Resultado de cada área do governo, com metas", i: <IconChart /> },
    { href: "/orcamento", t: "Orçamento", d: "Para onde vai o dinheiro público", i: <IconCoins /> },
    { href: "/expectativa-fiscal", t: "Expectativa fiscal", d: "Previsto x realizado: a LOA está sendo cumprida?", i: <IconCoins /> },
    { href: "/pib", t: "PIB por setor", d: "Agro, indústria, serviços e seus subsetores", i: <IconChart /> },
    { href: "/inflacao", t: "Inflação e juros", d: "IPCA, Selic, juro real e expectativas do mercado", i: <IconChart /> },
    { href: "/impostos", t: "Impostos", d: "Carga tributária: Brasil × desenvolvidos × em desenvolvimento", i: <IconCoins /> },
    { href: "/salarios", t: "Salários e lucros", d: "Participação dos salários, taxa de exploração e de lucro", i: <IconChart /> },
    { href: "/ibovespa", t: "Ibovespa", d: "A bolsa em 5 anos e o motivo das altas e quedas", i: <IconChart /> },
    { href: "/indicadores", t: "Indicadores", d: "Economia, dívida, segurança e pobreza em 10 anos", i: <IconChart /> },
    { href: "/score", t: "Score dos governos", d: "Nota por ano: 50% economia, 50% social", i: <IconChart /> },
    { href: "/roi", t: "ROI do orçamento", d: "O gasto público deu resultado nos indicadores?", i: <IconCoins /> },
    { href: "/checagens", t: "Checagem de fatos", d: "Boatos e declarações verificados", i: <IconShield /> },
    { href: "/diario-oficial", t: "Diário Oficial", d: `Edições de ${user.municipality}`, i: <IconStar /> },
    { href: "/favoritos", t: "Favoritos", d: "Notícias salvas", i: <IconStar /> },
    { href: "/alertas", t: "Alertas", d: "Palavras-chave e políticos", i: <IconBell /> },
    { href: "/novidades", t: "Novidades", d: "O que mudou na plataforma", i: <IconStar /> },
    { href: "/configuracoes", t: "Conta", d: "E-mails e localização", i: <IconUser /> },
    ...(user.role === "ADMIN" ? [{ href: "/admin", t: "Administração", d: "Visão geral, usuários, fontes e robô", i: <IconShield /> }] : []),
  ];
  // mesmos grupos do menu do computador: política, números (resultados, dinheiro público, economia) e conta
  const byHref = new Map(items.map((it) => [it.href, it]));
  const groups = [
    { title: "Política", hrefs: ["/conversar", "/partidos", "/perfil", "/eleicoes", "/checagens", "/diario-oficial"] },
    ...NUMBERS_SECTIONS.map((s) => ({ title: `Números · ${s.title}`, hrefs: s.hrefs })),
    { title: "Sua conta", hrefs: ["/novidades", "/favoritos", "/alertas", "/configuracoes", "/admin"] },
  ];
  return (
    <div>
      <PageHeader eyebrow="Menu" title="Mais" />
      <div className="space-y-6">
        {groups.map((g) => {
          const list = g.hrefs.map((h) => byHref.get(h)).filter((x): x is (typeof items)[number] => !!x);
          if (!list.length) return null;
          return (
            <section key={g.title}>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-faint">{g.title}</h2>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {list.map((it) => (
                  <li key={it.href}>
                    <Link href={it.href} className="card-flat flex items-center gap-3.5 p-3.5 transition-shadow hover:shadow-card">
                      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-brand-soft text-brand">{it.i}</span>
                      <span className="min-w-0"><b className="block">{it.t}</b><span className="block text-sm text-muted">{it.d}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <GeneralTourButton className="card-flat mt-2.5 flex w-full items-center gap-4 p-4 text-left transition-shadow hover:shadow-card">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-gold/25 text-lg font-bold text-ink" aria-hidden>?</span>
        <span><b className="block">Tour de boas-vindas</b><span className="text-sm text-muted">Reveja como o app funciona; o ? no topo explica cada tela</span></span>
      </GeneralTourButton>
    </div>
  );
}
