/*
 * Glossário do app: cada termo técnico explicado em uma frase, para quem nunca estudou o assunto.
 * Usado pelo componente <Glossed>, que sublinha o termo no texto e explica com um toque.
 * Ordem importa: termos mais longos antes dos mais curtos (ex.: "taxa de exploração" antes de "exploração").
 */

export type GlossaryEntry = { term: string; match: RegExp; plain: string };

const e = (term: string, plain: string, pattern?: string): GlossaryEntry => ({ term, plain, match: new RegExp(`\\b(${pattern ?? term})\\b`, "i") });

export const GLOSSARY: GlossaryEntry[] = [
  e("lei orçamentária", "A lei que diz, todo ano, quanto o governo pode arrecadar e gastar e em quê. É votada pelos vereadores, deputados ou senadores.", "lei orçamentária(?: anual)?|LOA"),
  e("LDO", "Lei de Diretrizes Orçamentárias: define as metas e prioridades que o orçamento do ano seguinte precisa seguir."),
  e("empenhado", "Dinheiro já reservado para um gasto (um contrato, uma compra). É o primeiro passo: ainda não foi pago.", "empenhad[oa]s?|empenho"),
  e("liquidado", "Quando o serviço foi entregue ou a compra chegou, e o governo confirmou que deve pagar.", "liquidad[oa]s?"),
  e("resultado primário", "Quanto sobra (superávit) ou falta (déficit) entre o que o governo arrecada e o que gasta, sem contar os juros da dívida.", "resultado primário|superávit primário|déficit primário"),
  e("déficit", "Quando o governo gasta mais do que arrecada e precisa pegar dinheiro emprestado.", "déficits?"),
  e("superávit", "Quando o governo arrecada mais do que gasta e sobra dinheiro.", "superávits?"),
  e("dívida bruta", "Tudo o que o governo deve, somando todas as dívidas, sem descontar o que ele tem a receber."),
  e("dívida líquida", "O que o governo deve menos o que ele tem guardado ou a receber (como as reservas internacionais)."),
  e("receita corrente líquida", "A arrecadação do ano que o governo pode usar de fato, depois de repassar a parte que pertence a outros governos.", "receita corrente líquida|RCL"),
  e("Lei de Responsabilidade Fiscal", "Lei de 2000 que limita gastos com pessoal e dívidas de prefeituras, estados e União.", "Lei de Responsabilidade Fiscal|LRF"),
  e("transferências", "Dinheiro que um governo repassa a outro (a União para estados e cidades, o estado para cidades), como parte de impostos ou para programas.", "transferências"),
  e("PIB", "Produto Interno Bruto: o valor de tudo o que o país (ou estado, ou cidade) produz em um ano. Mede o tamanho da economia."),
  e("PIB per capita", "O PIB dividido pelo número de habitantes: quanto da produção caberia, em média, a cada pessoa.", "PIB per capita|PIB por habitante"),
  e("em volume", "Crescimento já sem o efeito da inflação: mede se produzimos mais coisas, não se os preços subiram.", "em volume|crescimento real"),
  e("valor adicionado", "O que cada setor produz de novo, descontando o que comprou de outros setores para produzir.", "valor adicionado"),
  e("formação bruta de capital fixo", "Investimento em máquinas, equipamentos, prédios e infraestrutura: o que amplia a capacidade de produzir.", "formação bruta de capital fixo|FBCF"),
  e("IPCA", "A inflação oficial do Brasil, medida pelo IBGE: quanto subiram, em média, os preços do que as famílias compram."),
  e("inflação", "O aumento geral dos preços. Com inflação alta, o mesmo dinheiro compra menos coisas.", "inflação"),
  e("meta de inflação", "O nível de inflação que o governo define como objetivo (hoje 3% ao ano, com tolerância até 4,5%). O Banco Central usa os juros para tentar cumprir.", "meta de inflação"),
  e("Selic", "A taxa básica de juros do país, definida pelo Banco Central. Quando sobe, o crédito fica mais caro e a economia desacelera."),
  e("juro real", "Os juros descontada a inflação: quanto o dinheiro realmente rende (ou custa) acima da alta dos preços.", "juros? reais?"),
  e("Focus", "Pesquisa semanal do Banco Central com cerca de 100 economistas sobre o que esperam para inflação, juros e PIB.", "Focus|boletim Focus"),
  e("Copom", "Comitê do Banco Central que se reúne a cada 45 dias para decidir a taxa Selic."),
  e("Ibovespa", "O principal índice da bolsa brasileira: mostra se as ações das maiores empresas subiram ou caíram."),
  e("carga tributária", "Quanto o governo arrecada em impostos e contribuições como parte do tamanho da economia (% do PIB).", "carga tributária"),
  e("impostos sobre consumo", "Impostos embutidos no preço do que se compra (ICMS, ISS, IPI…). Pesam mais para quem ganha menos, que gasta quase tudo o que recebe.", "impostos? sobre (?:o )?consumo|bens e serviços"),
  e("taxa de exploração", "Para cada R$ 1 pago em salários, quanto fica com os donos do capital (lucros, juros, aluguéis). Conceito usado por Marx e pela economista Clara Mattei.", "taxa de exploração"),
  e("excedente operacional", "A parte da produção que não vai para salários nem impostos: fica com as empresas e os donos do capital.", "excedente operacional"),
  e("taxa de lucro", "Quanto o capital investido rende por ano em lucro, em porcentagem.", "taxa de lucro"),
  e("informalidade", "Trabalho sem carteira assinada ou sem CNPJ: sem direitos como férias, 13º e aposentadoria garantida.", "informalidade|informais?"),
  e("subutilização", "Gente desempregada, que trabalha menos horas do que gostaria ou que desistiu de procurar emprego.", "subutilização"),
  e("desalento", "Pessoas que querem trabalhar mas desistiram de procurar emprego por achar que não vão encontrar.", "desalento|desalentad[oa]s"),
  e("Gini", "Índice de desigualdade de renda: vai de 0 (todos ganham igual) a 1 (uma pessoa fica com tudo). Quanto menor, menos desigual."),
  e("linha de pobreza", "Renda mínima abaixo da qual a pessoa é considerada pobre. O Banco Mundial usa cerca de US$ 6,85 por dia (pobreza) e US$ 2,15 (pobreza extrema).", "linhas? (?:internacional )?de pobreza|pobreza extrema"),
  e("ODS", "Objetivos de Desenvolvimento Sustentável: 17 metas que os países da ONU combinaram cumprir até 2030 (fome zero, saúde, educação…)."),
  e("OCDE", "Organização com 38 países, a maioria ricos. A média deles serve como referência de padrão de vida."),
  e("mortalidade infantil", "Quantos bebês morrem antes de completar 1 ano, a cada mil que nascem. É um dos melhores retratos da saúde e das condições de vida.", "mortalidade infantil"),
  e("Censo", "Pesquisa do IBGE que visita todos os domicílios do país a cada 10 anos. O último é de 2022.", "Censo(?: 2022)?"),
  e("PNAD", "Pesquisa do IBGE feita o ano todo em milhares de casas, sobre emprego, renda e condições de vida.", "PNAD(?: Contínua)?"),
  e("Siconfi", "Sistema do Tesouro Nacional onde prefeituras, estados e União publicam seus orçamentos e contas."),
  e("parcial", "Dado do ano que ainda não terminou: vai até o último mês ou trimestre publicado. Por isso comparamos com o mesmo período do ano anterior.", "parcial"),
];
