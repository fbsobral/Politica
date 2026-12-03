/** Grupos de Números (menu do computador, página Mais e as abas no topo de cada tela do grupo). */
export const NUMBERS_SECTIONS: { title: string; hrefs: string[] }[] = [
  { title: "Resultados", hrefs: ["/pilares", "/diagnostico", "/indicadores", "/score"] },
  { title: "Dinheiro público", hrefs: ["/orcamento", "/expectativa-fiscal", "/impostos", "/roi"] },
  { title: "Economia", hrefs: ["/pib", "/inflacao", "/salarios", "/ibovespa"] },
];

/** Nome curto de cada tela nas abas do grupo. */
export const NUMBERS_LABEL: Record<string, string> = {
  "/pilares": "Pilares", "/diagnostico": "Diagnóstico", "/indicadores": "Indicadores", "/score": "Nota dos governos",
  "/orcamento": "Orçamento", "/expectativa-fiscal": "Orçamento do ano", "/impostos": "Impostos", "/roi": "O gasto deu resultado?",
  "/pib": "PIB por setor", "/inflacao": "Inflação e juros", "/salarios": "Salários e lucros", "/ibovespa": "Ibovespa",
};

/** Telas que têm as abas Minha cidade · Meu estado · Brasil (a escolha passa de uma para a outra). */
export const SCOPED = new Set(["/pilares", "/diagnostico", "/indicadores", "/score", "/orcamento", "/expectativa-fiscal", "/roi"]);
