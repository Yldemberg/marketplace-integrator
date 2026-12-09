import type {
  CampaignPerformance,
  CatalogProduct,
  CatalogQuestion,
  CatalogSyncLog,
  MlAccountStatus,
  PerformanceInput,
  SkuPerformance,
} from "./types";

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

export function parseProducts(raw: unknown): CatalogProduct[] {
  if (!Array.isArray(raw)) return [];
  const products: CatalogProduct[] = [];
  for (const item of raw) {
    const row = record(item);
    if (!row) continue;
    const id = num(row.id);
    const name = str(row.name);
    const sku = typeof row.sku === "string" ? row.sku : null;
    const priceNumber = num(row.price);
    const price = str(row.price) ?? (priceNumber != null ? String(priceNumber) : null);
    const stockQuantity = num(row.stockQuantity);
    if (id == null || !name || sku == null || !price || stockQuantity == null) continue;
    products.push({
      id,
      name,
      sku,
      price,
      stockQuantity,
      mercadoLivreId: str(row.mercadoLivreId),
      updatedAt: str(row.updatedAt) ?? "",
      category: str(row.category),
    });
  }
  return products;
}

export function parseMlStatus(raw: unknown): MlAccountStatus | null {
  const row = record(raw);
  if (!row || typeof row.connected !== "boolean") return null;
  return {
    connected: row.connected,
    nickname: str(row.nickname),
    mlUserId: str(row.mlUserId) ?? (num(row.mlUserId) != null ? String(num(row.mlUserId)) : null),
  };
}

export function parseQuestions(raw: unknown): CatalogQuestion[] {
  if (!Array.isArray(raw)) return [];
  const questions: CatalogQuestion[] = [];
  for (const item of raw) {
    const row = record(item);
    if (!row) continue;
    const id = num(row.id);
    const status = str(row.status);
    const itemId = str(row.itemId);
    const pergunta = str(row.pergunta);
    if (id == null || !status || !itemId || !pergunta) continue;
    questions.push({
      id,
      status,
      itemId,
      pergunta,
      createdAt: str(row.createdAt) ?? "",
      loja: str(row.loja),
      resposta: str(row.resposta),
    });
  }
  return questions;
}

export function parseSyncLogs(raw: unknown): CatalogSyncLog[] {
  if (!Array.isArray(raw)) return [];
  const logs: CatalogSyncLog[] = [];
  for (const item of raw) {
    const row = record(item);
    if (!row) continue;
    const platform = str(row.platform);
    const status = str(row.status);
    const syncedAt = str(row.syncedAt);
    if (!platform || !status || !syncedAt) continue;
    logs.push({
      platform,
      status,
      syncedAt,
      message: str(row.message),
    });
  }
  return logs;
}

export function parseReportedLowStock(raw: unknown): number | null {
  const row = record(raw);
  if (!row) return null;
  return num(row.lowStockCount);
}

function parseSkuPerformance(raw: unknown): SkuPerformance | null {
  const row = record(raw);
  if (!row) return null;
  const sku = str(row.sku);
  const revenue30d = num(row.revenue30d);
  const units30d = num(row.units30d);
  const velocity7d = num(row.velocity7d);
  const velocity30d = num(row.velocity30d);
  const stockFull = num(row.stockFull);
  const stockInbound = num(row.stockInbound);
  if (
    !sku ||
    revenue30d == null ||
    units30d == null ||
    velocity7d == null ||
    velocity30d == null ||
    stockFull == null ||
    stockInbound == null
  ) {
    return null;
  }
  return { sku, revenue30d, units30d, velocity7d, velocity30d, stockFull, stockInbound };
}

function parseCampaign(raw: unknown): CampaignPerformance | null {
  const row = record(raw);
  if (!row) return null;
  const id = str(row.id);
  const campaign = str(row.campaign);
  if (!id || !campaign) return null;
  return {
    id,
    campaign,
    sku: str(row.sku),
    status: str(row.status),
    dailyBudget: num(row.dailyBudget),
    targetRoas: num(row.targetRoas),
    impressions: num(row.impressions),
    clicks: num(row.clicks),
    spend: num(row.spend),
    attributedSales: num(row.attributedSales),
    revenue: num(row.revenue),
  };
}

export function parsePerformance(raw: unknown): PerformanceInput | null {
  const row = record(raw);
  if (!row) return null;
  const skus = Array.isArray(row.skus)
    ? row.skus.map(parseSkuPerformance).filter((item): item is SkuPerformance => item != null)
    : [];
  const campaigns = Array.isArray(row.campaigns)
    ? row.campaigns.map(parseCampaign).filter((item): item is CampaignPerformance => item != null)
    : [];
  return {
    sales: num(row.sales),
    salesDeltaPct: num(row.salesDeltaPct),
    revenue: num(row.revenue),
    revenueDeltaPct: num(row.revenueDeltaPct),
    visits: num(row.visits),
    visitsDeltaPct: num(row.visitsDeltaPct),
    conversionPct: num(row.conversionPct),
    conversionDeltaPp: num(row.conversionDeltaPp),
    adsSpend: num(row.adsSpend),
    adsSpendDeltaPct: num(row.adsSpendDeltaPct),
    acosPct: num(row.acosPct),
    acosDeltaPp: num(row.acosDeltaPp),
    roas: num(row.roas),
    roasDeltaPct: num(row.roasDeltaPct),
    impressions: num(row.impressions),
    impressionDeltaPct: num(row.impressionDeltaPct),
    clicks: num(row.clicks),
    clickDeltaPct: num(row.clickDeltaPct),
    knownMarginPct: num(row.knownMarginPct),
    skus,
    campaigns,
  };
}
