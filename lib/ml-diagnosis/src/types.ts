export type PeriodPreset = "today" | "7d" | "30d" | "custom";

export interface DiagnosisPeriod {
  preset: PeriodPreset;
  customFrom: string | null;
  customTo: string | null;
}

export interface CatalogProduct {
  id: number;
  name: string;
  sku: string;
  price: string;
  stockQuantity: number;
  mercadoLivreId: string | null;
  updatedAt: string;
  category: string | null;
}

export interface MlAccountStatus {
  connected: boolean;
  nickname: string | null;
  mlUserId: string | null;
}

export interface CatalogQuestion {
  id: number;
  status: string;
  itemId: string;
  pergunta: string;
  createdAt: string;
  loja: string | null;
  resposta: string | null;
}

export interface CatalogSyncLog {
  platform: string;
  status: string;
  syncedAt: string;
  message: string | null;
}

export interface SkuPerformance {
  sku: string;
  revenue30d: number;
  units30d: number;
  velocity7d: number;
  velocity30d: number;
  stockFull: number;
  stockInbound: number;
}

export interface CampaignPerformance {
  id: string;
  campaign: string;
  sku: string | null;
  status: string | null;
  dailyBudget: number | null;
  targetRoas: number | null;
  impressions: number | null;
  clicks: number | null;
  spend: number | null;
  attributedSales: number | null;
  revenue: number | null;
}

export interface PerformanceInput {
  sales: number | null;
  salesDeltaPct: number | null;
  revenue: number | null;
  revenueDeltaPct: number | null;
  visits: number | null;
  visitsDeltaPct: number | null;
  conversionPct: number | null;
  conversionDeltaPp: number | null;
  adsSpend: number | null;
  adsSpendDeltaPct: number | null;
  acosPct: number | null;
  acosDeltaPp: number | null;
  roas: number | null;
  roasDeltaPct: number | null;
  impressions: number | null;
  impressionDeltaPct: number | null;
  clicks: number | null;
  clickDeltaPct: number | null;
  knownMarginPct: number | null;
  skus: SkuPerformance[];
  campaigns: CampaignPerformance[];
}

export interface DiagnosisInput {
  usingFixture: boolean;
  consultantName: string;
  products: CatalogProduct[];
  ml: MlAccountStatus | null;
  questions: CatalogQuestion[];
  syncLogs: CatalogSyncLog[];
  reportedLowStock: number | null;
  fetchedAt: string;
  period: DiagnosisPeriod;
  partialErrors: string[];
  performance: PerformanceInput | null;
}

export type Tone = "neutral" | "good" | "bad" | "attention" | "unknown";

export interface Trend {
  direction: "up" | "down" | "flat" | "unknown";
  text: string;
  tone: Tone;
}

export interface KpiSecondary {
  label: string;
  value: string;
  valueTitle: string | null;
  trend: Trend;
}

export interface KpiCardModel {
  id: string;
  label: string;
  value: string;
  valueTitle: string | null;
  periodLabel: string;
  trend: Trend;
  explanation: string;
  secondary?: KpiSecondary | null;
}

export type AlertSeverity = "critical" | "attention" | "unverified";

export interface AlertModel {
  id: string;
  severity: AlertSeverity;
  title: string;
  evidence: string;
  impact: string;
  action: string;
}

export type RiskLevel = "critical" | "attention" | "watch" | "safe" | "excess" | "unknown";

export interface SkuRowModel {
  sku: string;
  name: string;
  listingCount: number;
  mlLinked: boolean;
  priceLabel: string;
  revenueShare: number | null;
  cumulativeShare: number | null;
  curve: "A" | "unclassified";
  units30d: number | null;
  velocity7d: number | null;
  velocity30d: number | null;
  stockFull: number | null;
  stockOwn: number;
  stockInbound: number | null;
  coverageFullDays: number | null;
  coverageTotalDays: number | null;
  risk: RiskLevel;
  replenish30: number | null;
  replenish45: number | null;
}

export interface FunnelStepModel {
  id: string;
  label: string;
  value: number | null;
  trend: Trend;
  passRate: number | null;
  passRateLabel: string;
  periodLabel: string;
  isLargestDrop: boolean;
}

export interface AdsRowModel {
  id: string;
  campaign: string;
  sku: string | null;
  status: string | null;
  dailyBudget: number | null;
  targetRoas: number | null;
  impressions: number | null;
  clicks: number | null;
  ctr: number | null;
  cpc: number | null;
  spend: number | null;
  attributedSales: number | null;
  revenue: number | null;
  acos: number | null;
  roas: number | null;
  diagnosis: string;
  diagnosisTone: Tone;
}

export interface CriticalItemModel {
  id: string;
  title: string;
  sku: string | null;
  evidence: string;
  fact: string;
  hypothesis: string;
  confidence: "baixa" | "média" | "alta";
  nextCheck: string;
}

export interface CompetitionField {
  label: string;
  value: string;
  verified: boolean;
  impact: string;
}

export interface CompetitionRowModel {
  sku: string;
  name: string;
  reason: string;
  fields: CompetitionField[];
}

export interface ActionModel {
  id: string;
  rank: number;
  impact: "alto" | "médio" | "baixo";
  sku: string | null;
  evidence: string;
  action: string;
  effort: "baixo" | "médio" | "alto";
  approval: string;
  executesAutomatically: false;
}

export type MlConnectionState = "connected" | "disconnected" | "unverified";

export interface DiagnosisView {
  usingFixture: boolean;
  storeName: string;
  accountId: string | null;
  /** Verdadeiro só quando o status OAuth veio explícito como conectado. */
  connected: boolean;
  connection: MlConnectionState;
  accountLine: string;
  consultantName: string;
  fetchedAtLabel: string;
  sourceUpdatedLabel: string;
  periodLabel: string;
  periodNote: string;
  overall: {
    status: "healthy" | "attention" | "critical";
    label: string;
    reason: string;
  };
  kpis: KpiCardModel[];
  alerts: AlertModel[];
  unverifiedSignals: AlertModel[];
  curveNote: string;
  curveAShareLabel: string;
  skus: SkuRowModel[];
  funnelNote: string;
  funnelGuide: string[];
  funnel: FunnelStepModel[];
  adsNote: string;
  ads: AdsRowModel[];
  criticalNote: string;
  criticalItems: CriticalItemModel[];
  competitionNote: string;
  competition: CompetitionRowModel[];
  summary: string[];
  facts: string[];
  hypotheses: string[];
  actions: ActionModel[];
  limitations: string[];
  partialErrors: string[];
}

export type SkuSortKey = "risk" | "coverage" | "revenue" | "velocity";
