import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteRelease, emailReleaseToAll, saveRelease, testReleaseEmail } from "@/app/admin-actions";
import { ConfirmButton } from "@/components/confirm-button";
import { ReleasePreviewButton } from "@/components/release-preview";
import { SubmitButton } from "@/components/submit-button";
import { Notice, PageHeader } from "@/components/ui";
import { db } from "@/lib/db";
import { emailEnabled } from "@/lib/email";
import { SCREEN_OPTIONS, slidesOf } from "@/lib/releases";
import { requireAdmin } from "@/lib/user";

export const metadata = { title: "Admin · Novidade" };
export const dynamic = "force-dynamic";

const MSG: Record<string, { kind: "ok" | "erro" | "info"; text: string }> = {
  save: { kind: "ok", text: "Rascunho salvo." },
  add: { kind: "ok", text: "Slide adicionado no fim." },
  publish: { kind: "ok", text: "Publicada: quem já usava a plataforma vai ver o slider na próxima visita, e ela aparece em Novidades." },
  unpublish: { kind: "info", text: "Voltou a ser rascunho: some do slider e da página Novidades." },
  teste: { kind: "ok", text: "E-mail de teste enviado para você." },
  "teste-falhou": { kind: "erro", text: "Não consegui enviar o teste. Confira o RESEND_API_KEY e o EMAIL_FROM." },
  enviando: { kind: "info", text: "Envio para todos iniciado em segundo plano (uma vez por pessoa, respeitando quem desligou e-mails de novidades). Atualize a página para ver o total." },
  "publique-antes": { kind: "erro", text: "Publique a novidade antes de enviar por e-mail." },
};

const label = "eyebrow mb-1.5 block";

export default async function ReleaseEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const r = await db.release.findUnique({ where: { id }, include: { _count: { select: { emails: true } } } });
  if (!r) notFound();
  const slides = slidesOf(r);
  const audience = await db.user.count({ where: { newsEmails: true, NOT: { clerkId: { startsWith: "pending:" } } } });
  const published = r.status === "PUBLISHED";
  const msg = sp.ok ? MSG[sp.ok] : null;
  const preview = { id: `preview-${r.slug}`.slice(0, 40), title: r.title, date: new Date().toISOString(), steps: slides };

  return (
    <div className="space-y-6">
      <Link href="/admin/novidades" className="text-sm font-semibold text-brand hover:underline">← Novidades</Link>
      <PageHeader eyebrow="Conteúdo · Novidade" title={r.title}>
        <ReleasePreviewButton release={preview} />
      </PageHeader>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${published ? "bg-ok/10 text-ok" : "bg-estadual-soft text-estadual"}`}>{published ? "Publicada" : "Rascunho"}</span>
        <span className="text-muted">{r._count.emails} e-mails enviados{r.emailedAt ? ` · último envio em ${r.emailedAt.toLocaleDateString("pt-BR")}` : ""}</span>
      </div>

      <form action={saveRelease.bind(null, r.id)} className="space-y-5">
        <input type="hidden" name="slides_count" value={slides.length} />
        <div className="card space-y-4 p-5">
          <label className="block"><span className={label}>Título</span><input name="title" defaultValue={r.title} className="input" maxLength={120} /></label>
          <label className="block"><span className={label}>Resumo (abre o e-mail e a página Novidades)</span><textarea name="summary" defaultValue={r.summary} rows={3} className="input" maxLength={600} /></label>
        </div>

        {slides.map((s, i) => (
          <fieldset key={i} className="card space-y-3 p-5">
            <legend className="sr-only">Slide {i + 1}</legend>
            <div className="flex items-center justify-between">
              <p className="eyebrow">Slide {i + 1}</p>
              <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" name={`slide_${i}_remove`} /> remover</label>
            </div>
            <label className="block"><span className={label}>Título</span><input name={`slide_${i}_title`} defaultValue={s.title} className="input" /></label>
            <label className="block"><span className={label}>Texto</span><textarea name={`slide_${i}_text`} defaultValue={s.text} rows={3} className="input" /></label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block"><span className={label}>Destaques (um por linha)</span><textarea name={`slide_${i}_tips`} defaultValue={(s.tips ?? []).join("\n")} rows={3} className="input" /></label>
              <label className="block"><span className={label}>Links (um por linha: Rótulo | /caminho)</span><textarea name={`slide_${i}_links`} defaultValue={(s.links ?? []).map((l) => `${l.label} | ${l.href}`).join("\n")} rows={3} className="input" /></label>
            </div>
            <label className="block max-w-sm"><span className={label}>Miniatura</span>
              <select name={`slide_${i}_screen`} defaultValue={s.screen ?? ""} className="input">{SCREEN_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
            </label>
          </fieldset>
        ))}

        <div className="flex flex-wrap gap-2">
          <SubmitButton name="intent" value="save" className="btn btn-primary" pendingText="Salvando…">Salvar rascunho</SubmitButton>
          <SubmitButton name="intent" value="add" className="btn btn-secondary" pendingText="…">+ Slide</SubmitButton>
          {published ? (
            <SubmitButton name="intent" value="unpublish" className="btn btn-ghost" pendingText="…">Voltar para rascunho</SubmitButton>
          ) : (
            <SubmitButton name="intent" value="publish" className="btn btn-secondary" pendingText="Publicando…">Salvar e publicar</SubmitButton>
          )}
        </div>
      </form>

      <section className="card-flat space-y-3 p-5">
        <p className="font-semibold">E-mail</p>
        <p className="text-sm text-muted">{emailEnabled() ? `Vai para ${audience} pessoas (quem não desligou “Novidades da plataforma” em Configurações), uma vez por pessoa: quem já recebeu esta novidade não recebe de novo.` : "O envio de e-mail está desligado neste servidor (falta RESEND_API_KEY)."}</p>
        <div className="flex flex-wrap gap-2">
          <form action={testReleaseEmail.bind(null, r.id)}><SubmitButton className="btn btn-secondary btn-sm" pendingText="Enviando…">Enviar teste para mim</SubmitButton></form>
          <form action={emailReleaseToAll.bind(null, r.id)}>
            <ConfirmButton message={`Enviar “${r.title}” por e-mail para ${audience} pessoas?`} className="btn btn-primary btn-sm" pendingText="Iniciando…" disabled={!published}>Enviar para todos</ConfirmButton>
          </form>
        </div>
        {!published && <p className="text-xs text-faint">Publique antes de enviar para todos.</p>}
      </section>

      <form action={deleteRelease.bind(null, r.id)}>
        <ConfirmButton message="Apagar esta novidade? Não dá para desfazer." className="btn btn-ghost btn-sm text-danger" pendingText="Apagando…">Apagar novidade</ConfirmButton>
      </form>
    </div>
  );
}
