import { Resend } from "resend";

let resend: Resend | null = null;

export function emailEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Motivo da última falha de envio (para diagnóstico nos resumos). */
export let lastEmailError: string | null = null;

export async function sendEmail(opts: { to: string; subject: string; html: string }): Promise<boolean> {
  if (!emailEnabled()) {
    lastEmailError = "RESEND_API_KEY ausente";
    console.log(`[email] RESEND_API_KEY ausente — e-mail "${opts.subject}" para ${opts.to} não enviado`);
    return false;
  }
  resend ??= new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM || "Política <onboarding@resend.dev>",
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  });
  if (error) {
    lastEmailError = error.message;
    console.warn("[email] erro Resend:", error.message);
    return false;
  }
  return true;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Cabeçalho com a marca (tabelas e estilos inline: funciona no Gmail, Outlook e Apple Mail; imagem PNG hospedada no app). */
function brandHeader(): string {
  const base = appUrl();
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#17407f;border-radius:12px 12px 0 0">
    <tr><td style="padding:18px 24px">
      <a href="${base}" style="text-decoration:none;color:#ffffff">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="vertical-align:middle;padding-right:12px"><img src="${base}/icon-192.png" width="38" height="38" alt="" style="display:block;border:0;border-radius:10px;background:#ffffff1a"></td>
          <td style="vertical-align:middle">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;letter-spacing:-0.3px;color:#ffffff;line-height:1.1">Política</div>
            <div style="font-size:12px;color:#c9d6ee;line-height:1.4">Sua cidade, seu estado e o país, num só lugar</div>
          </td>
        </tr></table>
      </a>
    </td></tr>
    <tr><td style="height:4px;background:#e9b320;font-size:0;line-height:0">&nbsp;</td></tr>
  </table>`;
}

export function layout(title: string, inner: string, to?: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#f5f2ec;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#14181f">
<div style="max-width:620px;margin:0 auto;padding:24px 16px">
  <div style="background:#fff;border-radius:12px;border:1px solid #e6e1d7;overflow:hidden">
    ${brandHeader()}
    <div style="padding:24px">
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.2;margin:0 0 16px;color:#14181f">${escapeHtml(title)}</h1>
      ${inner}
    </div>
  </div>
  <p style="font-size:12px;color:#71717a;text-align:center;margin-top:16px">
    ${to ? `Enviado para ${escapeHtml(to)} · ` : ""}<a href="${appUrl()}/configuracoes" style="color:#71717a">Gerenciar e-mails</a>
  </p>
</div></body></html>`;
}
