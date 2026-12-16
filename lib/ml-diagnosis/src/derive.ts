import {
  formatBRL,
  formatDateTime,
  formatDays,
  formatNumber,
  formatPercent,
  formatUnits,
  periodLabel,
  trendFromDelta,
  unknownTrend,
  UNVERIFIED,
} from "./format";
import type {
  ActionModel,
  AlertModel,
  CatalogProduct,
  CatalogQuestion,
  DiagnosisInput,
  DiagnosisView,
  KpiCardModel,
  PerformanceInput,
  RiskLevel,
  SkuPerformance,
  SkuRowModel,
  SkuSortKey,
  Trend,
} from "./types";

const LOW_STOCK_MAX = 5;
const SALES_DROP = -20;
const CONVERSION_DROP_PP = -1;

const RISK_RANK: Record<RiskLevel, number> = {
  critical: 0,
  attention: 1,
  watch: 2,
  excess: 3,
  safe: 4,
  unknown: 5,
};

interface Aggregate {
  sku: string;
  name: string;
  updatedAt: string;
  listingCount: number;
  mlLinked: boolean;
  mlIds: string[];
  prices: number[];
  stockOwn: number;
}

function skuKey(sku: string, id: number): string {
  const trimmed = sku.trim();
  return trimmed ? trimmed.toLocaleUpperCase("pt-BR") : `SEM-SKU-${id}`;
}

function displaySku(sku: string, id: number): string {
  const trimmed = sku.trim();
  return trimmed || `Sem SKU #${id}`;
}

function aggregateProducts(products: CatalogProduct[]): Aggregate[] {
  const groups = new Map<string, Aggregate>();
  for (const product of products) {
    const key = skuKey(product.sku, product.id);
    const price = Number(product.price);
    let group = groups.get(key);
    if (!group) {
      group = {
        sku: displaySku(product.sku, product.id),
        name: product.name,
        updatedAt: product.updatedAt,
        listingCount: 0,
        mlLinked: false,
        mlIds: [],
        prices: [],
        stockOwn: 0,
      };
      groups.set(key, group);
    }
    group.listingCount += 1;
    group.stockOwn += product.stockQuantity;
    if (Number.isFinite(price)) group.prices.push(price);
    if (product.mercadoLivreId) {
      group.mlLinked = true;
      group.mlIds.push(product.mercadoLivreId);
    }
    if (product.updatedAt && product.updatedAt > group.updatedAt) {
      group.updatedAt = product.updatedAt;
      group.name = product.name;
    }
    if (group.sku.startsWith("Sem SKU") && product.sku.trim()) {
      group.sku = product.sku.trim();
    }
  }
  return [...groups.values()];
}

function priceLabel(prices: number[]): string {
  const unique = [...new Set(prices.map((price) => price.toFixed(2)))].map(Number);
  if (unique.length === 0) return UNVERIFIED;
  if (unique.length === 1) return formatBRL(unique[0]);
  const sorted = [...unique].sort((a, b) => a - b);
  return `${formatBRL(sorted[0])} – ${formatBRL(sorted[sorted.length - 1])}`;
}

function coverageDays(stock: number | null, velocity: number | null): number | null {
  if (stock == null || velocity == null) return null;
  if (velocity <= 0) return stock > 0 ? Number.POSITIVE_INFINITY : 0;
  return stock / velocity;
}

function classifyRisk(
  stockFull: number | null,
  coverageFull: number | null,
  velocity: number | null,
): RiskLevel {
  if (stockFull == null && coverageFull == null) return "unknown";
  if (stockFull === 0) return "critical";
  if (coverageFull != null && Number.isFinite(coverageFull) && coverageFull <= 7) return "critical";
  if (coverageFull != null && Number.isFinite(coverageFull) && coverageFull <= 15) return "attention";
  if (
    stockFull != null &&
    stockFull >= 20 &&
    velocity != null &&
    velocity < 0.2 &&
    (coverageFull == null || !Number.isFinite(coverageFull) || coverageFull > 30)
  ) {
    return "excess";
  }
  if (coverageFull != null && Number.isFinite(coverageFull) && coverageFull <= 30) return "watch";
  if (coverageFull != null && (coverageFull > 30 || !Number.isFinite(coverageFull))) return "safe";
  return "unknown";
}

function buildSkus(products: CatalogProduct[], performance: PerformanceInput | null): SkuRowModel[] {
  const perfBySku = new Map<string, SkuPerformance>();
  for (const row of performance?.skus ?? []) {
    perfBySku.set(row.sku.trim().toLocaleUpperCase("pt-BR"), row);
  }
  const rows = aggregateProducts(products).map((group): SkuRowModel => {
    const perf = perfBySku.get(group.sku.trim().toLocaleUpperCase("pt-BR")) ?? null;
    const stockFull = perf ? perf.stockFull : null;
    const stockInbound = perf ? perf.stockInbound : null;
    const velocity30d = perf ? perf.velocity30d : null;
    const coverageFullDays = stockFull === 0 ? 0 : coverageDays(stockFull, velocity30d);
    const totalStock =
      stockFull != null && stockInbound != null ? stockFull + group.stockOwn + stockInbound : null;
    const coverageTotalDays = coverageDays(totalStock, velocity30d);
    const replenishKnown = velocity30d != null && stockFull != null && stockInbound != null;
    const have = replenishKnown ? stockFull + group.stockOwn + stockInbound : null;
    return {
      sku: group.sku,
      name: group.name,
      listingCount: group.listingCount,
      mlLinked: group.mlLinked,
      priceLabel: `${priceLabel(group.prices)} no cadastro`,
      revenueShare: null,
      cumulativeShare: null,
      curve: "unclassified",
      units30d: perf ? perf.units30d : null,
      velocity7d: perf ? perf.velocity7d : null,
      velocity30d,
      stockFull,
      stockOwn: group.stockOwn,
      stockInbound,
      coverageFullDays,
      coverageTotalDays,
      risk: classifyRisk(stockFull, coverageFullDays, velocity30d),
      replenish30:
        replenishKnown && have != null ? Math.max(0, Math.ceil(velocity30d * 30 - have)) : null,
      replenish45:
        replenishKnown && have != null ? Math.max(0, Math.ceil(velocity30d * 45 - have)) : null,
    };
  });

  const totalRevenue = (performance?.skus ?? []).reduce((sum, row) => sum + Math.max(0, row.revenue30d), 0);
  if (totalRevenue > 0) {
    const ranked = [...rows].sort((a, b) => {
      const ar = perfBySku.get(a.sku.trim().toLocaleUpperCase("pt-BR"))?.revenue30d ?? -1;
      const br = perfBySku.get(b.sku.trim().toLocaleUpperCase("pt-BR"))?.revenue30d ?? -1;
      return br - ar || a.sku.localeCompare(b.sku, "pt-BR");
    });
    let cumulative = 0;
    let closed = false;
    for (const row of ranked) {
      const revenue = perfBySku.get(row.sku.trim().toLocaleUpperCase("pt-BR"))?.revenue30d;
      if (revenue == null) continue;
      row.revenueShare = revenue / totalRevenue;
      if (!closed && revenue > 0) {
        cumulative += revenue;
        row.cumulativeShare = cumulative / totalRevenue;
        row.curve = "A";
        if (cumulative / totalRevenue >= 0.8) closed = true;
      } else if (revenue > 0) {
        cumulative += revenue;
        row.cumulativeShare = cumulative / totalRevenue;
      } else {
        row.revenueShare = 0;
        row.cumulativeShare = cumulative / totalRevenue;
      }
    }
  }
  return rows.sort((a, b) => compareSkus(a, b, "risk", "asc"));
}

function finite(value: number | null): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return value;
}

export function compareSkus(
  a: SkuRowModel,
  b: SkuRowModel,
  key: SkuSortKey,
  direction: "asc" | "desc",
): number {
  const sign = direction === "asc" ? 1 : -1;
  const byNumber = (left: number | null, right: number | null) => {
    if (left == null && right == null) return a.sku.localeCompare(b.sku, "pt-BR");
    if (left == null) return 1;
    if (right == null) return -1;
    if (left === right) return a.sku.localeCompare(b.sku, "pt-BR");
    return (left - right) * sign;
  };
  if (key === "risk") {
    const rank = RISK_RANK[a.risk] - RISK_RANK[b.risk];
    if (rank !== 0) return direction === "asc" ? rank : -rank;
    const coverage = (finite(a.coverageFullDays) ?? Number.POSITIVE_INFINITY) -
      (finite(b.coverageFullDays) ?? Number.POSITIVE_INFINITY);
    if (coverage !== 0) return coverage;
    return a.stockOwn - b.stockOwn || a.sku.localeCompare(b.sku, "pt-BR");
  }
  if (key === "coverage") {
    return byNumber(
      finite(a.coverageFullDays) ?? (a.coverageFullDays != null ? 1e9 : null),
      finite(b.coverageFullDays) ?? (b.coverageFullDays != null ? 1e9 : null),
    );
  }
  if (key === "revenue") return byNumber(a.revenueShare, b.revenueShare);
  return byNumber(a.velocity30d, b.velocity30d);
}

function isUnanswered(question: CatalogQuestion): boolean {
  return question.status.toUpperCase() !== "ANSWERED" && !question.resposta;
}

function latestIso(values: string[]): string | null {
  let best: string | null = null;
  let bestTime = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    const time = new Date(value).getTime();
    if (!Number.isNaN(time) && time > bestTime) {
      bestTime = time;
      best = value;
    }
  }
  return best;
}

function kpi(partial: Omit<KpiCardModel, "trend" | "valueTitle"> & {
  trend?: Trend;
  valueTitle?: string | null;
}): KpiCardModel {
  return {
    valueTitle: partial.valueTitle ?? null,
    trend: partial.trend ?? unknownTrend(),
    ...partial,
  };
}

function moneyKpi(
  id: string,
  label: string,
  value: number | null,
  delta: number | null,
  period: string,
  explanation: string,
  preference: "higher-better" | "lower-better" | "neutral",
): KpiCardModel {
  const compact = value != null && Math.abs(value) >= 10_000;
  return kpi({
    id,
    label,
    value: value == null ? UNVERIFIED : formatBRL(value, compact),
    valueTitle: value == null ? null : formatBRL(value),
    periodLabel: period,
    trend: trendFromDelta(delta, "percent", preference),
    explanation,
  });
}

function buildAds(performance: PerformanceInput | null, period: string) {
  if (!performance) {
    return {
      note: `Período ${period}. A API não envia campanhas de Product Ads. Nenhuma linha foi estimada e nenhum orçamento deve ser alterado daqui.`,
      rows: [],
    };
  }
  const rows = performance.campaigns.map((campaign) => {
    const impressions = campaign.impressions;
    const clicks = campaign.clicks;
    const spend = campaign.spend;
    const revenue = campaign.revenue;
    const ctr = impressions != null && impressions > 0 && clicks != null ? (clicks / impressions) * 100 : null;
    const cpc = spend != null && clicks != null && clicks > 0 ? spend / clicks : null;
    const acos = spend != null && revenue != null && revenue > 0 ? (spend / revenue) * 100 : null;
    const roas = spend != null && spend > 0 && revenue != null ? revenue / spend : null;
    let diagnosis = "Sem diagnóstico automático. Antes de mudar orçamento, cruzar margem, estoque e conversão.";
    let diagnosisTone: AdsTone = "unknown";
    const paused = (campaign.status ?? "").toLowerCase();
    if (spend != null && spend > 0 && (campaign.attributedSales === 0 || revenue === 0)) {
      diagnosis = "Gasto sem venda. Não aumentar orçamento.";
      diagnosisTone = "bad";
    } else if (impressions === 0 || paused === "paused" || paused === "pausada" || paused === "inactive") {
      diagnosis = "Sem entrega.";
      diagnosisTone = "attention";
    } else if (
      acos != null &&
      performance.knownMarginPct != null &&
      acos > performance.knownMarginPct
    ) {
      diagnosis = "ACOS acima da margem conhecida. Não aumentar orçamento.";
      diagnosisTone = "bad";
    } else if (
      roas != null &&
      campaign.targetRoas != null &&
      roas >= campaign.targetRoas &&
      (campaign.attributedSales ?? 0) > 0
    ) {
      diagnosis = "Eficiente frente ao ROAS objetivo. Manter, sem aumento automático.";
      diagnosisTone = "good";
    }
    return {
      id: campaign.id,
      campaign: campaign.campaign,
      sku: campaign.sku,
      status: campaign.status,
      dailyBudget: campaign.dailyBudget,
      targetRoas: campaign.targetRoas,
      impressions,
      clicks,
      ctr,
      cpc,
      spend,
      attributedSales: campaign.attributedSales,
      revenue,
      acos,
      roas,
      diagnosis,
      diagnosisTone,
    };
  });
  return {
    note: `Período ${period}. O diagnóstico não recomenda aumento de orçamento. Margem conhecida: ${
      performance.knownMarginPct == null ? UNVERIFIED : formatPercent(performance.knownMarginPct)
    }.`,
    rows,
  };
}

type AdsTone = "neutral" | "good" | "bad" | "attention" | "unknown";

function names(rows: SkuRowModel[], limit = 4): string {
  const list = rows.slice(0, limit).map((row) => row.sku);
  const extra = rows.length - list.length;
  return extra > 0 ? `${list.join(", ")} e mais ${extra}` : list.join(", ");
}

export function deriveDiagnosis(input: DiagnosisInput): DiagnosisView {
  const period = periodLabel(input.period);
  const performance = input.performance;
  const skus = buildSkus(input.products, performance);
  const connection = input.ml == null ? "unverified" : input.ml.connected ? "connected" : "disconnected";
  const connected = connection === "connected";
  const unanswered = input.questions.filter(isUnanswered);
  const listingCount = input.products.length;
  const zeroOwn = skus.filter((row) => row.mlLinked && row.stockOwn <= 0);
  const lowOwn = skus.filter((row) => row.mlLinked && row.stockOwn > 0 && row.stockOwn <= LOW_STOCK_MAX);
  const duplicates = skus.filter((row) => row.listingCount > 1);
  const curveA = skus.filter((row) => row.curve === "A");
  const curveCritical = curveA.filter((row) => row.risk === "critical");
  const curveAttention = curveA.filter((row) => row.risk === "attention");
  const hasRevenue = skus.some((row) => row.revenueShare != null);
  const curveShare = curveA.reduce((sum, row) => sum + (row.revenueShare ?? 0), 0);

  const alerts: AlertModel[] = [];
  const unverifiedSignals: AlertModel[] = [];

  if (connection === "disconnected") {
    alerts.push({
      id: "ml-disconnected",
      severity: "attention",
      title: "Conta Mercado Livre não vinculada",
      evidence: "O status de OAuth respondeu que não há token salvo para este usuário.",
      impact: "Vendas, anúncios, reputação e estoque Full não podem ser lidos.",
      action: "Pedir ao cliente para autorizar a conta em Perfil. Esta tela não abre a autorização.",
    });
  } else if (connection === "unverified") {
    unverifiedSignals.push({
      id: "ml-status-unverified",
      severity: "unverified",
      title: "Vínculo da conta Mercado Livre",
      evidence: "Não verificado",
      impact: "A consulta de status falhou ou não devolveu conectado/desconectado. Isso não significa que a conta está desligada.",
      action: "Atualizar o diagnóstico. Só pedir nova autorização se o status voltar explicitamente desconectado.",
    });
  }

  if (curveCritical.length > 0) {
    alerts.push({
      id: "curve-critical",
      severity: "critical",
      title: "Curva A com Full crítico",
      evidence: names(curveCritical),
      impact: "Ruptura dos SKUs que concentram a receita conhecida.",
      action: "Conferir a reposição indicada na tabela. Não comprar nem enviar ao Full por esta tela.",
    });
  }

  if (curveAttention.length > 0) {
    alerts.push({
      id: "curve-attention",
      severity: "attention",
      title: "Curva A com cobertura Full curta",
      evidence: curveAttention
        .map((row) => `${row.sku}: ${formatDays(row.coverageFullDays)}`)
        .join("; "),
      impact: "A cobertura está entre 8 e 15 dias.",
      action: "Programar reposição com o cliente antes de virar ruptura.",
    });
  }

  if (zeroOwn.length > 0) {
    alerts.push({
      id: "own-stock-zero",
      severity: "attention",
      title: "Estoque próprio zerado",
      evidence: `${zeroOwn.length} SKU(s) vinculados ao Mercado Livre: ${names(zeroOwn)}.`,
      impact: "O cadastro não tem unidades próprias. O estoque Full segue não verificado quando a API não o envia.",
      action: "Confirmar se ainda há Full ou se o anúncio vai pausar. Não ajustar anúncio automaticamente.",
    });
  }

  if (lowOwn.length > 0) {
    alerts.push({
      id: "own-stock-low",
      severity: "attention",
      title: "Estoque próprio baixo",
      evidence: `${lowOwn.length} SKU(s) com 1 a ${LOW_STOCK_MAX} unidades, a mesma régua do dashboard atual: ${names(lowOwn)}.`,
      impact: "Pode faltar reposição, mas a cobertura em dias depende da velocidade, que pode não estar na API.",
      action: "Olhar a velocidade real no Mercado Livre antes de repor.",
    });
  }

  if (duplicates.length > 0) {
    alerts.push({
      id: "duplicate-sku",
      severity: "attention",
      title: "Anúncios duplicados do mesmo SKU",
      evidence: duplicates.map((row) => `${row.sku} (${row.listingCount} cadastros)`).join("; "),
      impact: "Há mais de um cadastro para o mesmo SKU. Autocompetição é hipótese, não fato de busca.",
      action: "Revisar manualmente quais anúncios permanecem ativos.",
    });
  }

  if (unanswered.length > 0) {
    alerts.push({
      id: "unanswered",
      severity: "attention",
      title: "Perguntas sem resposta",
      evidence: `${unanswered.length} pergunta(s) ainda sem resposta no cadastro local.`,
      impact: "Pergunta aberta não é reclamação com prazo. O prazo de mediação não veio da API.",
      action: "Responder no fluxo de Perguntas. Esta tela não envia resposta.",
    });
  }

  const salesDrop = performance?.salesDeltaPct != null && performance.salesDeltaPct <= SALES_DROP;
  const visitsDrop = performance?.visitsDeltaPct != null && performance.visitsDeltaPct <= SALES_DROP;
  const conversionDrop =
    performance?.conversionDeltaPp != null && performance.conversionDeltaPp <= CONVERSION_DROP_PP;
  if (salesDrop || visitsDrop || conversionDrop) {
    const parts: string[] = [];
    if (salesDrop && performance?.salesDeltaPct != null) {
      parts.push(`vendas ${formatPercent(performance.salesDeltaPct)}`);
    }
    if (visitsDrop && performance?.visitsDeltaPct != null) {
      parts.push(`visitas ${formatPercent(performance.visitsDeltaPct)}`);
    }
    if (conversionDrop && performance?.conversionDeltaPp != null) {
      parts.push(`conversão ${formatNumber(performance.conversionDeltaPp, 1)} p.p.`);
    }
    const severe =
      (performance?.salesDeltaPct != null && performance.salesDeltaPct <= -40) ||
      (performance?.visitsDeltaPct != null && performance.visitsDeltaPct <= -40);
    alerts.push({
      id: "performance-drop",
      severity: severe ? "critical" : "attention",
      title: "Queda relevante no período",
      evidence: `Contra o período anterior equivalente: ${parts.join("; ")}.`,
      impact: "A conta piorou nesse recorte. A causa ainda precisa ser separada no funil.",
      action: "Ler o funil antes de mudar preço, anúncio ou orçamento.",
    });
  } else if (
    performance?.salesDeltaPct == null ||
    performance.visitsDeltaPct == null ||
    performance.conversionDeltaPp == null
  ) {
    unverifiedSignals.push({
      id: "drop-unverified",
      severity: "unverified",
      title: "Queda de vendas, visitas ou conversão",
      evidence: "Não verificado",
      impact: "Sem a série anterior não dá para dizer se a conta melhorou ou piorou.",
      action: "Buscar o período equivalente no Mercado Livre. Não estimar a variação.",
    });
  }

  const waste = (performance?.campaigns ?? []).filter(
    (campaign) =>
      campaign.spend != null &&
      campaign.spend > 0 &&
      (campaign.attributedSales === 0 || campaign.revenue === 0),
  );
  if (performance == null) {
    unverifiedSignals.push({
      id: "ads-unverified",
      severity: "unverified",
      title: "Campanha gastando sem venda",
      evidence: "Não verificado",
      impact: "Product Ads não está na API.",
      action: "Abrir o gerenciador de Product Ads. Não alterar orçamento por esta tela.",
    });
  } else if (waste.length > 0) {
    alerts.push({
      id: "ads-waste",
      severity: "attention",
      title: "Campanha gastando sem venda",
      evidence: waste.map((campaign) => `${campaign.campaign}: ${formatBRL(campaign.spend ?? 0)}`).join("; "),
      impact: "Há investimento sem venda atribuída no recorte recebido.",
      action: "Pausar ou revisar só depois de confirmar estoque, conversão e margem. Sem aumento de orçamento.",
    });
  }

  if (!hasRevenue || skus.every((row) => row.stockFull == null)) {
    unverifiedSignals.push({
      id: "full-curve-unverified",
      severity: "unverified",
      title: "Curva A com Full zerado ou cobertura até 7 dias",
      evidence: "Não verificado",
      impact: "Receita de 30 dias ou estoque Full não estão na API, então a ruptura de Curva A não foi calculada.",
      action: "Conferir Full e faturamento de 30 dias no Mercado Livre.",
    });
  }

  unverifiedSignals.push(
    {
      id: "claims",
      severity: "unverified",
      title: "Reclamações e devoluções com prazo",
      evidence: "Não verificado",
      impact: "A API local não guarda claims nem o relógio de mediação.",
      action: "Checar reclamações no painel do Mercado Livre.",
    },
    {
      id: "full-shipment",
      severity: "unverified",
      title: "Envio Full parado ou divergente",
      evidence: "Não verificado",
      impact: "Não há inbound nem status de envio ao Full.",
      action: "Conferir envios em andamento no Full.",
    },
    {
      id: "reputation",
      severity: "unverified",
      title: "Risco de reputação",
      evidence: "Não verificado",
      impact: "Reputação, reclamações e atraso de envio não vieram da API.",
      action: "Olhar o termômetro da conta no Mercado Livre.",
    },
  );

  const minCurveCoverage = curveA
    .map((row) => finite(row.coverageFullDays))
    .filter((value): value is number => value != null)
    .sort((a, b) => a - b)[0];

  const missingPerformance =
    "A API atual não envia esse número. O período selecionado fica visível, mas não existe série para comparar.";

  const kpis: KpiCardModel[] = [
    kpi({
      id: "sales",
      label: "Vendas",
      value: performance?.sales == null ? UNVERIFIED : formatNumber(performance.sales),
      periodLabel: period,
      trend: trendFromDelta(performance?.salesDeltaPct ?? null, "percent", "higher-better"),
      explanation:
        performance?.sales == null
          ? missingPerformance
          : "Vendas do período contra o período anterior equivalente.",
    }),
    moneyKpi(
      "revenue",
      "Receita",
      performance?.revenue ?? null,
      performance?.revenueDeltaPct ?? null,
      period,
      performance?.revenue == null ? missingPerformance : "Receita do período. O valor completo fica no tooltip quando o card abrevia.",
      "higher-better",
    ),
    kpi({
      id: "visits",
      label: "Visitas",
      value: performance?.visits == null ? UNVERIFIED : formatNumber(performance.visits),
      periodLabel: period,
      trend: trendFromDelta(performance?.visitsDeltaPct ?? null, "percent", "higher-better"),
      explanation: performance?.visits == null ? missingPerformance : "Visitas do período.",
    }),
    kpi({
      id: "conversion",
      label: "Conversão",
      value: performance?.conversionPct == null ? UNVERIFIED : formatPercent(performance.conversionPct),
      periodLabel: period,
      trend: trendFromDelta(performance?.conversionDeltaPp ?? null, "pp", "higher-better"),
      explanation:
        performance?.conversionPct == null
          ? `${missingPerformance} A variação, quando existir, é em pontos percentuais.`
          : "Variação em pontos percentuais, não em percentual relativo.",
    }),
    moneyKpi(
      "ads",
      "Investimento em Ads",
      performance?.adsSpend ?? null,
      performance?.adsSpendDeltaPct ?? null,
      period,
      performance?.adsSpend == null
        ? missingPerformance
        : "Gasto de Product Ads no período. Alta de gasto não é, por si, um problema.",
      "neutral",
    ),
    {
      ...kpi({
        id: "acos",
        label: "ACOS e ROAS",
        value: performance?.acosPct == null ? UNVERIFIED : formatPercent(performance.acosPct),
        periodLabel: period,
        trend: trendFromDelta(performance?.acosDeltaPp ?? null, "pp", "lower-better"),
        explanation:
          performance?.knownMarginPct == null
            ? "Sem margem conhecida não dá para dizer se o ACOS cabe na operação."
            : `Margem conhecida usada só como referência: ${formatPercent(performance.knownMarginPct)}.`,
      }),
      secondary: {
        label: "ROAS",
        value: performance?.roas == null ? UNVERIFIED : `${formatNumber(performance.roas, 1)}x`,
        valueTitle: performance?.roas == null ? null : `${formatNumber(performance.roas, 2)}x`,
        trend: trendFromDelta(performance?.roasDeltaPct ?? null, "percent", "higher-better"),
      },
    },
    kpi({
      id: "alerts",
      label: "Alertas urgentes",
      value: formatNumber(alerts.filter((alert) => alert.severity !== "unverified").length),
      periodLabel: "Retrato atual",
      trend: {
        direction: "flat",
        text: "Contagem desta leitura, sem comparação",
        tone: "neutral",
      },
      explanation: "Entram só alertas com evidência. Sinais sem fonte ficam em não verificado e não entram neste número.",
    }),
    kpi({
      id: "coverage",
      label: "Menor cobertura Curva A",
      value: minCurveCoverage == null ? UNVERIFIED : formatDays(minCurveCoverage),
      periodLabel: hasRevenue ? "30 dias de receita" : period,
      explanation: hasRevenue
        ? "Menor cobertura Full entre os SKUs que formam a Curva A. O número de dias também aparece na tabela."
        : "A Curva A não foi calculada porque não há receita de 30 dias.",
    }),
  ];

  const impressions = performance?.impressions ?? null;
  const clicks = performance?.clicks ?? null;
  const visits = performance?.visits ?? null;
  const sales = performance?.sales ?? null;
  const pass = (from: number | null, to: number | null) =>
    from != null && from > 0 && to != null ? to / from : null;
  const steps = [
    {
      id: "impressions",
      label: "Impressões",
      value: impressions,
      delta: performance?.impressionDeltaPct ?? null,
      unit: "percent" as const,
      passRate: null as number | null,
    },
    {
      id: "clicks",
      label: "Cliques",
      value: clicks,
      delta: performance?.clickDeltaPct ?? null,
      unit: "percent" as const,
      passRate: pass(impressions, clicks),
    },
    {
      id: "visits",
      label: "Visitas",
      value: visits,
      delta: performance?.visitsDeltaPct ?? null,
      unit: "percent" as const,
      passRate: pass(clicks, visits),
    },
    {
      id: "sales",
      label: "Vendas",
      value: sales,
      delta: performance?.salesDeltaPct ?? null,
      unit: "percent" as const,
      passRate: pass(visits, sales),
    },
  ];
  const comparable = steps.filter((step) => step.passRate != null);
  const worst = comparable.reduce<(typeof steps)[number] | null>((current, step) => {
    if (!current || (step.passRate ?? 1) < (current.passRate ?? 1)) return step;
    return current;
  }, null);
  const funnel = steps.map((step) => ({
    id: step.id,
    label: step.label,
    value: step.value,
    trend: trendFromDelta(step.delta, step.unit, "higher-better"),
    passRate: step.passRate,
    passRateLabel:
      step.passRate == null
        ? "Taxa de passagem não verificada"
        : `Passagem ${formatPercent(step.passRate * 100)}`,
    periodLabel: period,
    isLargestDrop: worst != null && step.id === worst.id,
  }));

  let funnelNote = "Não verificado. Impressões, cliques, visitas ou vendas não vieram da API e nenhum número foi estimado.";
  if (worst?.id === "clicks") {
    funnelNote = "Maior queda em impressões → cliques. Muitas impressões e poucos cliques apontam CTR, foto, título, preço ou oferta.";
  } else if (worst?.id === "visits") {
    funnelNote = "Maior queda em cliques → visitas. A passagem entre clique e visita está mais fraca do que as outras etapas conhecidas.";
  } else if (worst?.id === "sales") {
    funnelNote = "Maior queda em visitas → vendas. Muitas visitas e poucas vendas apontam conversão da página, frete, prazo, estoque, avaliações ou informações.";
  } else if (impressions != null && impressions < 1000 && clicks != null) {
    funnelNote = "Poucas impressões indicam exposição ou relevância baixas.";
  }
  if (
    performance?.acosPct != null &&
    performance.knownMarginPct != null &&
    performance.acosPct > performance.knownMarginPct
  ) {
    funnelNote += " Vendas com ACOS acima da margem conhecida indicam problema de rentabilidade.";
  }

  const ads = buildAds(performance, period);
  const criticalItems = buildCritical(skus, unanswered, performance);
  const competition = buildCompetition(skus, unanswered);
  const actions = buildActions({
    connection,
    skus,
    unanswered,
    performance,
    period,
  });
  const overall = overallStatus(alerts, performance);

  const sourceIso = latestIso([
    ...input.products.map((product) => product.updatedAt),
    ...input.questions.map((question) => question.createdAt),
    ...input.syncLogs.map((log) => log.syncedAt),
  ]);
  const stockUnits = skus.reduce((sum, row) => sum + row.stockOwn, 0);
  const storeName = connected && input.ml?.nickname
    ? input.ml.nickname
    : input.consultantName
      ? `Conta de ${input.consultantName}`
      : "Conta sem identificação";

  const summary = [
    `${storeName} está em estado ${overall.label.toLowerCase()}: ${overall.reason}`,
    `O catálogo tem ${formatNumber(listingCount)} anúncio(s) agregados em ${formatNumber(skus.length)} SKU(s), com ${formatNumber(stockUnits)} unidades de estoque próprio.`,
    connection === "connected"
      ? `A conta Mercado Livre está vinculada${input.ml?.mlUserId ? `, ID ${input.ml.mlUserId}` : ""}.`
      : connection === "disconnected"
        ? "A conta Mercado Livre não está vinculada, então o diagnóstico de desempenho não fecha."
        : "O vínculo com o Mercado Livre não foi verificado nesta leitura.",
    alerts.length
      ? `Há ${formatNumber(alerts.length)} alerta(s) com evidência, à frente dos blocos secundários.`
      : "Não há alerta com evidência no cadastro, nas perguntas ou na conexão.",
    `No período ${period} não dá para afirmar melhora ou piora além do que estiver rotulado com variação. O restante permanece não verificado.`,
  ];

  const facts = [
    connection === "connected"
      ? "Fato: existe token do Mercado Livre para o usuário."
      : connection === "disconnected"
        ? "Fato: o status de OAuth informou que não existe token do Mercado Livre para o usuário."
        : "Fato: o status de OAuth não foi lido nesta consulta.",
    `Fato: ${formatNumber(skus.length)} SKUs após juntar cadastros com o mesmo SKU.`,
    `Fato: ${formatNumber(zeroOwn.length)} SKUs vinculados com estoque próprio zerado e ${formatNumber(lowOwn.length)} com estoque de 1 a ${LOW_STOCK_MAX}.`,
    `Fato: ${formatNumber(unanswered.length)} perguntas sem resposta.`,
    hasRevenue
      ? `Fato: a Curva A reúne ${formatNumber(curveA.length)} SKU(s) e ${formatPercent(curveShare * 100)} da receita conhecida, sem forçar 80/20.`
      : "Fato: a receita de 30 dias não está na API, então nenhum SKU foi classificado como Curva A.",
  ];
  if (input.reportedLowStock != null) {
    const rawLow = input.products.filter((product) => product.stockQuantity <= LOW_STOCK_MAX).length;
    facts.push(
      `Fato: o endpoint de dashboard informa ${formatNumber(input.reportedLowStock)} itens com estoque baixo; a contagem direta dos produtos é ${formatNumber(rawLow)}.`,
    );
  }

  const hypotheses = [
    duplicates.length
      ? "Hipótese: cadastros duplicados do mesmo SKU podem competir entre si. Confiança média, porque a API não mostra a posição de busca."
      : "Hipótese de autocompetição não avaliada: não há SKU com mais de um cadastro.",
    "Hipótese: queda de conversão pode vir de frete, prazo, estoque, avaliações ou ficha. Confiança baixa enquanto visitas e vendas não forem verificadas.",
    "Hipótese: ACOS acima da margem só será afirmado quando margem e gasto existirem juntos.",
  ];

  const limitations = [
    "Pedidos, faturamento, visitas, impressões e cliques não fazem parte da API atual, salvo se uma fonte explícita os entregar. Nada disso é estimado.",
    "Estoque Full, estoque a caminho, velocidade e cobertura em dias só aparecem quando essa fonte existe. Estoque próprio vem do cadastro.",
    "Product Ads, reputação, reclamações com prazo, frete, prazo, parcelamento e concorrentes não são consultados.",
    "O preço exibido é o preço de cadastro, não o preço final do anúncio.",
    `O seletor está em ${period}. Trocar o período não recalcula a API, porque as consultas existentes não recebem data.`,
    "Nenhuma ação desta tela altera anúncio, estoque, preço ou campanha.",
    ...input.partialErrors.map((error) => `Fonte indisponível nesta leitura: ${error}.`),
  ];

  return {
    usingFixture: input.usingFixture,
    storeName,
    accountId: input.ml?.mlUserId ?? null,
    connected,
    connection,
    accountLine:
      connection === "connected"
        ? `Conta ${input.ml?.mlUserId ?? "sem ID"} · consultor ${input.consultantName}`
        : connection === "disconnected"
          ? "Conta ainda não identificada no Mercado Livre"
          : "Vínculo com o Mercado Livre não verificado nesta leitura",
    consultantName: input.consultantName,
    fetchedAtLabel: `Consulta em ${formatDateTime(input.fetchedAt)}`,
    sourceUpdatedLabel: sourceIso
      ? `Último registro nas fontes locais: ${formatDateTime(sourceIso)}`
      : "Nenhuma data de atualização nas fontes locais",
    periodLabel: period,
    periodNote:
      "Período aplicado aos rótulos. As consultas atuais de produtos, perguntas, sync e OAuth não são filtradas por data.",
    overall,
    kpis,
    alerts,
    unverifiedSignals,
    curveNote: hasRevenue
      ? "Curva A são os SKUs que entram na frente da receita até cruzar cerca de 80%. Se um SKU sozinho passa disso, a curva para nele. A participação acumulada fica na tabela."
      : "Curva A não calculada. Sem receita de 30 dias a tabela só agrega o catálogo por SKU e mostra estoque próprio e preço de cadastro. Receita, velocidade, Full e cobertura ficam não verificados.",
    curveAShareLabel: hasRevenue
      ? `${formatNumber(curveA.length)} SKUs · ${formatPercent(curveShare * 100)} da receita`
      : "Participação não verificada",
    skus,
    funnelNote,
    funnelGuide: [
      "Poucas impressões: exposição ou relevância.",
      "Muitas impressões e poucos cliques: CTR, foto, título, preço ou oferta.",
      "Muitas visitas e poucas vendas: página, frete, prazo, estoque, avaliações ou informações.",
      "Vendas com ACOS acima da margem: rentabilidade.",
    ],
    funnel,
    adsNote: ads.note,
    ads: ads.rows,
    criticalNote:
      "A lista usa só evidência do cadastro, das perguntas ou de uma fonte de desempenho explícita. Preço relativo, promoção, qualidade, infração e queda por anúncio ficam não verificados quando a API não os traz.",
    criticalItems,
    competitionNote:
      "No máximo 5 prioritários. Não há texto nem foto de concorrente. O que não veio da API permanece não verificado.",
    competition,
    summary,
    facts,
    hypotheses,
    actions,
    limitations,
    partialErrors: input.partialErrors,
  };
}

function overallStatus(
  alerts: AlertModel[],
  performance: PerformanceInput | null,
): DiagnosisView["overall"] {
  if (alerts.some((alert) => alert.severity === "critical")) {
    const first = alerts.find((alert) => alert.severity === "critical");
    return {
      status: "critical",
      label: "Crítico",
      reason: first?.title ?? "Há alerta crítico com evidência.",
    };
  }
  if (alerts.some((alert) => alert.severity === "attention")) {
    const count = alerts.filter((alert) => alert.severity === "attention").length;
    const first = alerts.find((alert) => alert.severity === "attention");
    return {
      status: "attention",
      label: "Atenção",
      reason: `${first?.title ?? "Há alertas"}${count > 1 ? ` e mais ${count - 1}` : ""}.`,
    };
  }
  if (performance?.sales == null || performance.visits == null || performance.revenue == null) {
    return {
      status: "attention",
      label: "Atenção",
      reason: "Sem alerta operacional, mas vendas, visitas e receita não foram verificadas.",
    };
  }
  return {
    status: "healthy",
    label: "Saudável",
    reason: "Sem alerta nas fontes lidas e com desempenho do período disponível.",
  };
}

function buildCritical(
  skus: SkuRowModel[],
  unanswered: CatalogQuestion[],
  performance: PerformanceInput | null,
): DiagnosisView["criticalItems"] {
  const items: DiagnosisView["criticalItems"] = [];
  for (const row of skus.filter((sku) => sku.curve === "A" && sku.risk === "critical")) {
    items.push({
      id: `curve-${row.sku}`,
      title: row.name,
      sku: row.sku,
      evidence: `Curva A, cobertura Full ${formatDays(row.coverageFullDays)}, estoque Full ${formatUnits(row.stockFull)}.`,
      fact: "A cobertura Full calculada está em faixa crítica.",
      hypothesis: "A ruptura pode cortar a receita deste SKU se a velocidade se mantiver.",
      confidence: "alta",
      nextCheck: "Confirmar unidades Full e pedidos a caminho no painel do Full.",
    });
  }
  for (const row of skus.filter((sku) => sku.mlLinked && sku.stockOwn <= 0)) {
    items.push({
      id: `zero-${row.sku}`,
      title: row.name,
      sku: row.sku,
      evidence: "Estoque próprio 0 no cadastro e anúncio com ID do Mercado Livre.",
      fact: "O cadastro local está zerado.",
      hypothesis: "Pode haver ruptura se o Full também estiver vazio. O Full não entra nessa frase quando não foi verificado.",
      confidence: row.stockFull == null ? "baixa" : row.stockFull === 0 ? "alta" : "média",
      nextCheck: "Ver estoque Full e se o anúncio continua ativo.",
    });
  }
  for (const row of skus.filter((sku) => sku.listingCount > 1)) {
    items.push({
      id: `dupe-${row.sku}`,
      title: row.name,
      sku: row.sku,
      evidence: `${row.listingCount} cadastros com o mesmo SKU.`,
      fact: "O catálogo repete o SKU.",
      hypothesis: "Os anúncios podem estar competindo entre si.",
      confidence: "média",
      nextCheck: "Abrir os anúncios e ver qual permanece, sem copiar conteúdo de concorrente.",
    });
  }
  for (const row of skus.filter((sku) => sku.mlLinked && sku.stockOwn > 0 && sku.stockOwn <= LOW_STOCK_MAX)) {
    items.push({
      id: `low-${row.sku}`,
      title: row.name,
      sku: row.sku,
      evidence: `Estoque próprio ${formatNumber(row.stockOwn)}, dentro da régua de até ${LOW_STOCK_MAX}.`,
      fact: "O estoque próprio está baixo.",
      hypothesis: "A cobertura pode ser curta se a saída diária for relevante.",
      confidence: row.velocity30d == null ? "baixa" : "média",
      nextCheck: "Comparar com a velocidade de 7 e 30 dias.",
    });
  }
  const wasteSkus = new Set(
    (performance?.campaigns ?? [])
      .filter((campaign) => campaign.spend != null && campaign.spend > 0 && campaign.revenue === 0 && campaign.sku)
      .map((campaign) => campaign.sku as string),
  );
  for (const sku of wasteSkus) {
    items.push({
      id: `ads-${sku}`,
      title: `Anúncio em campanha sem venda`,
      sku,
      evidence: "A campanha ligada a este SKU gastou sem receita atribuída.",
      fact: "Há gasto e receita atribuída igual a zero na fonte recebida.",
      hypothesis: "O anúncio pode estar sem conversão, sem estoque ou com oferta fraca.",
      confidence: "média",
      nextCheck: "Cruzar campanha, estoque e página antes de pausar ou aumentar verba.",
    });
  }
  if (unanswered.length > 0) {
    items.push({
      id: "questions",
      title: "Perguntas em aberto",
      sku: null,
      evidence: `${formatNumber(unanswered.length)} sem resposta.`,
      fact: "Essas perguntas não têm resposta salva.",
      hypothesis: "Podem segurar a decisão de compra, mas isso não está medido.",
      confidence: "baixa",
      nextCheck: "Ler a pergunta no módulo de Perguntas e responder por lá.",
    });
  }
  if (items.length === 0) {
    items.push({
      id: "none",
      title: "Nenhum produto crítico nas fontes atuais",
      sku: null,
      evidence: "Cadastro, perguntas e desempenho disponível não geraram item.",
      fact: "Não há evidência local para priorizar um SKU.",
      hypothesis: "Ainda pode existir problema de tráfego ou reputação fora da API.",
      confidence: "baixa",
      nextCheck: "Completar Full, visitas e Product Ads antes de concluir que a conta está limpa.",
    });
  }
  return items;
}

function buildCompetition(skus: SkuRowModel[], unanswered: CatalogQuestion[]): DiagnosisView["competition"] {
  const scored = skus
    .map((row) => {
      let score = 0;
      const reasons: string[] = [];
      if (row.curve === "A" && row.risk === "critical") {
        score += 100;
        reasons.push("Curva A em risco crítico");
      } else if (row.curve === "A" && row.risk === "attention") {
        score += 80;
        reasons.push("Curva A em atenção");
      } else if (row.curve === "A") {
        score += 20;
        reasons.push("Curva A");
      }
      if (row.mlLinked && row.stockOwn <= 0) {
        score += 70;
        reasons.push("estoque próprio zerado");
      } else if (row.mlLinked && row.stockOwn <= LOW_STOCK_MAX) {
        score += 50;
        reasons.push("estoque próprio baixo");
      }
      if (row.listingCount > 1) {
        score += 40;
        reasons.push("SKU duplicado");
      }
      if (unanswered.some((question) => question.itemId && row.mlLinked)) {
        score += 5;
      }
      return { row, score, reasons };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.row.sku.localeCompare(b.row.sku, "pt-BR"))
    .slice(0, 5);

  return scored.map(({ row, reasons }) => ({
    sku: row.sku,
    name: row.name,
    reason: reasons.join(", "),
    fields: [
      {
        label: "Preço de cadastro",
        value: row.priceLabel,
        verified: true,
        impact: "É o preço interno, não o preço final visto pelo comprador.",
      },
      {
        label: "Preço final",
        value: UNVERIFIED,
        verified: false,
        impact: "Sem o preço publicado e o do concorrente, a diferença não foi calculada.",
      },
      {
        label: "Frete e prazo",
        value: UNVERIFIED,
        verified: false,
        impact: "Frete e prazo podem explicar conversão, mas não estão na API.",
      },
      {
        label: "Full",
        value: row.stockFull == null ? UNVERIFIED : `${formatUnits(row.stockFull)} no nosso Full`,
        verified: row.stockFull != null,
        impact: "O Full do concorrente não foi consultado.",
      },
      {
        label: "Parcelamento",
        value: UNVERIFIED,
        verified: false,
        impact: "Condição de parcelamento não verificada.",
      },
      {
        label: "Reputação e avaliações",
        value: UNVERIFIED,
        verified: false,
        impact: "Sem nota da conta ou do anúncio.",
      },
      {
        label: "Vendas visíveis",
        value: UNVERIFIED,
        verified: false,
        impact: "Vendas públicas do anúncio e do concorrente não foram lidas.",
      },
      {
        label: "Foto e título",
        value: UNVERIFIED,
        verified: false,
        impact: "Qualidade visual não foi comparada e nenhum texto de concorrente foi copiado.",
      },
      {
        label: "Catálogo",
        value: UNVERIFIED,
        verified: false,
        impact: "Posição e condições de catálogo não estão disponíveis.",
      },
    ],
  }));
}

function buildActions(args: {
  connection: "connected" | "disconnected" | "unverified";
  skus: SkuRowModel[];
  unanswered: CatalogQuestion[];
  performance: PerformanceInput | null;
  period: string;
}): ActionModel[] {
  const drafts: Omit<ActionModel, "rank" | "id" | "executesAutomatically">[] = [];
  if (args.connection === "disconnected") {
    drafts.push({
      impact: "alto",
      sku: null,
      evidence: "OAuth do Mercado Livre desconectado.",
      action: "Vincular a conta em Perfil, com o cliente presente. O diagnóstico não inicia essa autorização.",
      effort: "baixo",
      approval: "O cliente autoriza no Mercado Livre.",
    });
  }
  const critical = args.skus.filter((row) => row.curve === "A" && row.risk === "critical");
  if (critical.length) {
    drafts.push({
      impact: "alto",
      sku: names(critical),
      evidence: critical.map((row) => `${row.sku} com ${formatDays(row.coverageFullDays)} de Full`).join("; "),
      action: "Repor o Full usando a quantidade indicativa de 30 ou 45 dias da tabela, depois de confirmar o saldo real.",
      effort: "médio",
      approval: "Consultor e cliente confirmam compra e envio. Nada é comprado por esta tela.",
    });
  }
  const zero = args.skus.filter((row) => row.mlLinked && row.stockOwn <= 0);
  if (zero.length) {
    drafts.push({
      impact: "alto",
      sku: names(zero),
      evidence: "Estoque próprio zerado no cadastro.",
      action: "Decidir se o anúncio pausa ou se existe Full suficiente. Não alterar o anúncio por aqui.",
      effort: "médio",
      approval: "Cliente confirma pausa ou reposição.",
    });
  }
  if (args.performance?.sales == null || args.performance.visits == null) {
    drafts.push({
      impact: "alto",
      sku: null,
      evidence: `Período ${args.period} sem série de vendas ou visitas na API.`,
      action: "Levantar vendas, visitas, impressões, cliques, Full e Product Ads fora desta tela, sem estimar o que faltar.",
      effort: "médio",
      approval: "Não muda a conta. Só autoriza a próxima coleta.",
    });
  }
  const duplicates = args.skus.filter((row) => row.listingCount > 1);
  if (duplicates.length) {
    drafts.push({
      impact: "médio",
      sku: names(duplicates),
      evidence: "Mais de um cadastro por SKU.",
      action: "Escolher qual anúncio fica ativo e pausar o duplicado só com confirmação.",
      effort: "médio",
      approval: "Cliente aprova qual anúncio permanece.",
    });
  }
  if (args.unanswered.length) {
    drafts.push({
      impact: "médio",
      sku: null,
      evidence: `${formatNumber(args.unanswered.length)} perguntas sem resposta.`,
      action: "Responder no módulo de Perguntas. Esta tela não envia texto ao Mercado Livre.",
      effort: "baixo",
      approval: "Consultor revisa o texto antes de enviar.",
    });
  }
  const low = args.skus.filter((row) => row.mlLinked && row.stockOwn > 0 && row.stockOwn <= LOW_STOCK_MAX);
  if (low.length) {
    drafts.push({
      impact: "médio",
      sku: names(low),
      evidence: `Estoque próprio de 1 a ${LOW_STOCK_MAX}.`,
      action: "Calcular cobertura com a velocidade real e só então definir reposição.",
      effort: "baixo",
      approval: "Cliente aprova a compra.",
    });
  }
  const waste = (args.performance?.campaigns ?? []).filter(
    (campaign) => campaign.spend != null && campaign.spend > 0 && campaign.revenue === 0,
  );
  if (waste.length) {
    drafts.push({
      impact: "alto",
      sku: waste.map((campaign) => campaign.sku).filter(Boolean).join(", ") || null,
      evidence: waste.map((campaign) => campaign.campaign).join(", "),
      action: "Revisar a campanha sem venda. Não aumentar orçamento e não pausar sem olhar estoque e conversão.",
      effort: "baixo",
      approval: "Cliente autoriza pausa ou ajuste de lance.",
    });
  }
  const impactRank = { alto: 0, médio: 1, baixo: 2 };
  return drafts
    .sort((a, b) => impactRank[a.impact] - impactRank[b.impact])
    .slice(0, 5)
    .map((draft, index) => ({
      ...draft,
      id: `action-${index + 1}`,
      rank: index + 1,
      executesAutomatically: false,
    }));
}
