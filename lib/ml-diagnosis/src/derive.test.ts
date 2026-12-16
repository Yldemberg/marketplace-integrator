import assert from "node:assert/strict";
import test from "node:test";
import { deriveDiagnosis } from "./derive";
import { fixtureInput } from "./fixtures";
import { formatBRL, formatPercent } from "./format";
import type { DiagnosisInput } from "./types";

function norm(value: string): string {
  return value.replace(/\u00a0/g, " ");
}

function emptyInput(): DiagnosisInput {
  return {
    usingFixture: false,
    consultantName: "Ana",
    products: [
      {
        id: 1,
        name: "Filtro",
        sku: "ABC",
        price: "10.00",
        stockQuantity: 0,
        mercadoLivreId: "MLB9",
        updatedAt: "2026-12-01T00:00:00.000Z",
        category: null,
      },
      {
        id: 2,
        name: "Filtro reserva",
        sku: "abc",
        price: "12.00",
        stockQuantity: 2,
        mercadoLivreId: "MLB10",
        updatedAt: "2026-12-02T00:00:00.000Z",
        category: null,
      },
    ],
    ml: { connected: false, nickname: null, mlUserId: null },
    questions: [],
    syncLogs: [],
    reportedLowStock: 2,
    fetchedAt: "2026-12-09T12:00:00.000Z",
    period: { preset: "30d", customFrom: null, customTo: null },
    partialErrors: [],
    performance: null,
  };
}

test("moeda e percentual em pt-BR", () => {
  assert.equal(norm(formatBRL(13256)), "R$ 13.256,00");
  assert.equal(norm(formatBRL(13256, true)), "R$ 13,3 mil");
  assert.equal(formatPercent(12.34), "12,3%");
});

test("sem desempenho não inventa Curva A, receita nem variação", () => {
  const view = deriveDiagnosis(emptyInput());
  assert.equal(view.usingFixture, false);
  assert.equal(view.skus.length, 1);
  assert.equal(view.skus[0].sku, "ABC");
  assert.equal(view.skus[0].listingCount, 2);
  assert.equal(view.skus[0].stockOwn, 2);
  assert.equal(view.skus[0].curve, "unclassified");
  assert.equal(view.skus[0].revenueShare, null);
  assert.equal(view.skus[0].risk, "unknown");
  assert.equal(view.skus[0].stockFull, null);
  assert.equal(view.kpis.find((item) => item.id === "sales")?.value, "Não verificado");
  assert.equal(view.kpis.find((item) => item.id === "sales")?.periodLabel, "30 dias");
  assert.match(view.kpis.find((item) => item.id === "sales")?.trend.text ?? "", /não verificada/i);
  assert.equal(view.overall.status, "attention");
  assert.ok(view.alerts.every((alert) => alert.severity !== "critical"));
  assert.ok(view.unverifiedSignals.some((alert) => alert.id === "claims"));
  assert.ok(view.actions.length <= 5);
  assert.ok(view.actions.every((action) => action.executesAutomatically === false && action.approval));
});

test("falha ao ler o status OAuth não vira conta desconectada", () => {
  const input = emptyInput();
  input.ml = null;
  input.partialErrors = ["Conta Mercado Livre"];
  const view = deriveDiagnosis(input);
  assert.equal(view.connection, "unverified");
  assert.equal(view.connected, false);
  assert.equal(view.alerts.some((alert) => alert.id === "ml-disconnected"), false);
  assert.equal(view.actions.some((action) => action.evidence.includes("desconectado")), false);
  assert.ok(view.unverifiedSignals.some((alert) => alert.id === "ml-status-unverified"));
  assert.match(view.accountLine, /não verificado/i);
});

test("fixture agrega SKU, limita Curva A ao cruzar 80% e ordena por risco", () => {
  const view = deriveDiagnosis(fixtureInput({ preset: "30d", customFrom: null, customTo: null }));
  const curve = view.skus.filter((row) => row.curve === "A").map((row) => row.sku.toLocaleUpperCase("pt-BR"));
  assert.deepEqual(curve.sort(), ["SKU-A", "SKU-B"]);
  const skuA = view.skus.find((row) => row.sku.toLocaleUpperCase("pt-BR") === "SKU-A");
  assert.ok(skuA);
  assert.equal(skuA.listingCount, 2);
  assert.equal(skuA.stockOwn, 10);
  assert.equal(skuA.risk, "critical");
  assert.equal(view.skus[0].risk, "critical");
  assert.ok((skuA.revenueShare ?? 0) < 0.8);
  assert.ok((skuA.cumulativeShare ?? 0) < 0.8);
  const skuB = view.skus.find((row) => row.sku.toLocaleUpperCase("pt-BR") === "SKU-B");
  assert.ok((skuB?.cumulativeShare ?? 0) >= 0.8);
  const skuC = view.skus.find((row) => row.sku.toLocaleUpperCase("pt-BR") === "SKU-C");
  assert.equal(skuC?.curve, "unclassified");
  assert.equal(skuC?.risk, "safe");
  const skuD = view.skus.find((row) => row.sku.toLocaleUpperCase("pt-BR") === "SKU-D");
  assert.equal(skuD?.risk, "excess");
  assert.equal(view.overall.status, "critical");
  assert.equal(view.funnel.find((step) => step.isLargestDrop)?.id, "clicks");
  assert.ok(view.ads.some((row) => row.diagnosis.includes("Não aumentar orçamento")));
  assert.ok(view.competition.length <= 5);
  assert.ok(view.competition.every((row) => row.fields.some((field) => field.value === "Não verificado")));
});

test("conta completa e sem alertas pode ficar saudável", () => {
  const input = emptyInput();
  input.ml = { connected: true, nickname: "Loja Calma", mlUserId: "1" };
  input.products = [
    {
      id: 1,
      name: "Item",
      sku: "OK",
      price: "10.00",
      stockQuantity: 40,
      mercadoLivreId: "MLB1",
      updatedAt: "2026-12-01T00:00:00.000Z",
      category: null,
    },
  ];
  input.performance = {
    sales: 10,
    salesDeltaPct: 5,
    revenue: 100,
    revenueDeltaPct: 5,
    visits: 200,
    visitsDeltaPct: 2,
    conversionPct: 5,
    conversionDeltaPp: 0.2,
    adsSpend: 10,
    adsSpendDeltaPct: 0,
    acosPct: 8,
    acosDeltaPp: -0.4,
    roas: 10,
    roasDeltaPct: 1,
    impressions: 1000,
    impressionDeltaPct: 1,
    clicks: 100,
    clickDeltaPct: 1,
    knownMarginPct: 20,
    skus: [
      {
        sku: "OK",
        revenue30d: 100,
        units30d: 10,
        velocity7d: 0.3,
        velocity30d: 0.3,
        stockFull: 40,
        stockInbound: 0,
      },
    ],
    campaigns: [
      {
        id: "c",
        campaign: "Sempre",
        sku: "OK",
        status: "active",
        dailyBudget: 10,
        targetRoas: 4,
        impressions: 100,
        clicks: 10,
        spend: 10,
        attributedSales: 2,
        revenue: 100,
      },
    ],
  };
  const view = deriveDiagnosis(input);
  assert.equal(view.overall.status, "healthy");
  assert.equal(view.alerts.length, 0);
  assert.equal(view.skus[0].curve, "A");
  assert.equal(view.skus[0].risk, "safe");
});
