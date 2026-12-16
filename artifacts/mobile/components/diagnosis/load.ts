import {
  deriveDiagnosis,
  parseMlStatus,
  parseProducts,
  parseQuestions,
  parseReportedLowStock,
  parseSyncLogs,
  type DiagnosisPeriod,
  type DiagnosisView,
} from "@workspace/ml-diagnosis";

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

async function getJson(url: string, token: string | null): Promise<unknown> {
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw new Error(String(response.status));
  }
  return response.json();
}

export async function loadMobileDiagnosis(args: {
  userId: number;
  consultantName: string;
  token: string | null;
  period: DiagnosisPeriod;
}): Promise<DiagnosisView> {
  if (!process.env.EXPO_PUBLIC_DOMAIN) {
    throw new Error("O domínio da API não está configurado.");
  }
  const query = `userId=${encodeURIComponent(String(args.userId))}`;
  const sources = [
    ["Produtos", `${BASE_URL}/api/products?${query}`],
    ["Conta Mercado Livre", `${BASE_URL}/api/ml-oauth/status?${query}`],
    ["Perguntas", `${BASE_URL}/api/questions?${query}`],
    ["Sincronizações", `${BASE_URL}/api/sync/logs?${query}`],
    ["Resumo do dashboard", `${BASE_URL}/api/products/dashboard?${query}`],
  ] as const;
  const settled = await Promise.allSettled(sources.map(([, url]) => getJson(url, args.token)));
  const partialErrors = settled.flatMap((result, index) =>
    result.status === "rejected" ? [sources[index][0]] : [],
  );
  if (partialErrors.length === sources.length) {
    throw new Error("Não foi possível consultar as fontes da conta.");
  }
  const value = (index: number) => (settled[index].status === "fulfilled" ? settled[index].value : null);
  return deriveDiagnosis({
    usingFixture: false,
    consultantName: args.consultantName,
    products: parseProducts(value(0)),
    ml: parseMlStatus(value(1)),
    questions: parseQuestions(value(2)),
    syncLogs: parseSyncLogs(value(3)),
    reportedLowStock: parseReportedLowStock(value(4)),
    fetchedAt: new Date().toISOString(),
    period: args.period,
    partialErrors,
    performance: null,
  });
}
