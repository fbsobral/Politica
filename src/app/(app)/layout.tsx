import Link from "next/link";
import { Suspense } from "react";
import { NavProgress } from "@/components/nav-progress";
import { IconLogo, IconSettings, IconShield } from "@/components/icons";
import { AgentLauncher } from "@/components/agent/launcher";
import { DesktopNav, MobileNav } from "@/components/nav";
import { UserMenu } from "@/components/user-menu";
import { SectionTabs } from "@/components/section-tabs";
import { Onboarding, TourButton } from "@/components/onboarding/tour";
import { seenKey, slidesOf, unseenRelease } from "@/lib/releases";
import { UFS } from "@/lib/taxonomy";
import { requireUser } from "@/lib/user";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const rel = await unseenRelease(user);
  const release = rel ? { id: seenKey(rel.slug), title: rel.title, date: (rel.publishedAt ?? rel.updatedAt).toISOString(), steps: slidesOf(rel) } : null;
  return (
    <div className="min-h-screen pb-24 lg:pb-0">
      <Suspense fallback={null}><NavProgress /></Suspense>
      <header className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Política — início">
            <IconLogo />
            <span className="display text-xl font-semibold tracking-tight">Política</span>
          </Link>
          <div className="hidden flex-1 lg:block">
            <DesktopNav isAdmin={isAdmin} />
          </div>
          <Link href="/configuracoes" className="ml-auto flex min-w-0 max-w-[9.5rem] items-center sm:max-w-[12rem] gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted hover:text-ink sm:text-xs" title="Alterar localização">
            <span className="h-1.5 w-1.5 flex-none rounded-full bg-municipal" />
            <span className="truncate">{user.municipality} · {user.uf}</span>
          </Link>
          {isAdmin && (
            <Link href="/admin" className="hidden items-center gap-1.5 rounded-full bg-gold/25 px-3 py-1.5 text-sm font-semibold text-ink hover:bg-gold/40 lg:flex" title="Painel de administração">
              <IconShield width={16} height={16} /> Admin
            </Link>
          )}
          <Link href="/configuracoes" aria-label="Configurações da conta" title="Configurações" className="hidden h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink lg:flex">
            <IconSettings width={19} height={19} />
          </Link>
          <TourButton />
          <UserMenu isAdmin={isAdmin} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8"><Suspense fallback={null}><SectionTabs /></Suspense>{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs leading-relaxed text-faint sm:px-6">
        <p>
          {UFS[user.uf]} · Notícias coletadas de feeds públicos a cada hora e classificadas por IA. Representantes: Câmara dos Deputados, Senado e TSE.
        </p>
      </footer>
      <AgentLauncher hints={{ city: user.municipality ?? "sua cidade", party: user.party && user.party !== "NONE" ? user.party : null, hasQuiz: Boolean(user.quizAnswers), name: user.name }} />
      <MobileNav />
      <Onboarding seen={Object.keys((user.onboarding ?? {}) as Record<string, string>)} city={user.municipality} release={release} />
    </div>
  );
}
