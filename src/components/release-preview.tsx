"use client";

import { openRelease, type ReleaseTour } from "@/components/onboarding/tour";

/** Abre o slider exatamente como o usuário vai ver (sem marcar como visto). */
export function ReleasePreviewButton({ release }: { release: ReleaseTour }) {
  return <button type="button" onClick={() => openRelease(release)} className="btn btn-secondary btn-sm">Pré-visualizar slider</button>;
}
