import Link from "next/link";
import { createRelease } from "@/app/admin-actions";
import { SubmitButton } from "@/components/submit-button";
import { Notice, PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import { ensureDrafts } from "@/lib/releases";
import { requireAdmin } from "@/lib/user";

export const metadata = { title: "Admin · Novidades" };
export const dynamic = "force-dynamic";

const date = (d: Date | null) => (d ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "—");

export default async function NovidadesAdmin({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  await ensureDrafts(); // rascunhos combinados com o time entram aqui
  const list = await db.release.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], include: { _count: { select: { emails: true } } } });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Conteúdo" title="Novidades">
        <form action={createRelease}><SubmitButton className="btn btn-primary btn-sm" pendingText="Criando…">Nova novidade</SubmitButton></form>
      </PageHeader>
      {sp.ok === "removida" && <Notice kind="ok">Novidade removida.</Notice>}
      <p className="max-w-3xl text-sm text-muted">Os textos são combinados com o time e chegam aqui como rascunho. Revise, publique (aparece num slider para quem já usava a plataforma e na página Novidades) e, se quiser, envie por e-mail para todos.</p>
      <ul className="space-y-2.5">
        {list.map((r) => (
          <li key={r.id}>
            <Link href={`/admin/novidades/${r.id}`} className="card-flat flex flex-wrap items-center justify-between gap-3 p-4 transition-shadow hover:shadow-card">
              <span className="min-w-0">
                <b className="block">{r.title}</b>
                <span className="block truncate text-sm text-muted">{r.summary || "Sem resumo"}</span>
              </span>
              <span className="flex flex-none items-center gap-3 text-xs">
                <span className={`rounded-full px-2.5 py-0.5 font-bold ${r.status === "PUBLISHED" ? "bg-ok/10 text-ok" : "bg-estadual-soft text-estadual"}`}>{r.status === "PUBLISHED" ? `Publicada · ${date(r.publishedAt)}` : "Rascunho"}</span>
                <span className="text-faint">{r._count.emails ? `${r._count.emails} e-mails` : "sem e-mail"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
