import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { SCREENS } from "@/components/onboarding/screens";
import { db } from "@/lib/db";
import { slidesOf } from "@/lib/releases";

export const metadata = { title: "Novidades" };
export const dynamic = "force-dynamic";

export default async function NovidadesPage() {
  const list = await db.release.findMany({ where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, take: 24 }).catch(() => []);
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Política" title="Novidades" />
      {!list.length && <EmptyState title="Nada por aqui ainda">Quando houver novidades na plataforma, elas aparecem aqui.</EmptyState>}
      <div className="space-y-10">
        {list.map((r) => (
          <article key={r.id} className="space-y-4">
            <header>
              <p className="eyebrow">{r.publishedAt?.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}</p>
              <h2 className="display text-2xl font-semibold">{r.title}</h2>
              {r.summary && <p className="mt-1 text-muted">{r.summary}</p>}
            </header>
            <div className="grid gap-3 sm:grid-cols-2">
              {slidesOf(r).filter((s, i) => !(i === 0 && !s.screen && !s.links?.length)).map((s) => (
                <section key={s.title} className="card-flat overflow-hidden">
                  {s.screen && SCREENS[s.screen] && (
                    <div className="flex h-36 items-end justify-center overflow-hidden bg-brand-soft px-4 pt-3" aria-hidden>
                      <div className="h-full w-full max-w-[19rem]">{SCREENS[s.screen]()}</div>
                    </div>
                  )}
                  <div className="space-y-1.5 p-4">
                    <h3 className="font-semibold">{s.title}</h3>
                    <p className="text-sm leading-relaxed text-muted">{s.text}</p>
                    {s.links?.length ? <p className="flex flex-wrap gap-x-3 pt-1">{s.links.map((l) => <Link key={l.href} href={l.href} className="text-sm font-semibold text-brand hover:underline">{l.label} →</Link>)}</p> : null}
                  </div>
                </section>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
