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

export interface SessionUser {
  id: number;
  email: string;
  name: string;
}

const SESSION_KEY = "mi_diagnosis_session";

export function readSession(): { token: string; user: SessionUser } | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; user?: SessionUser };
    if (!parsed.token || !parsed.user?.id || !parsed.user.name) return null;
    return { token: parsed.token, user: parsed.user };
  } catch {
    return null;
  }
}

export function writeSession(session: { token: string; user: SessionUser } | null) {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function apiBase(): string {
  const configured = (import.meta.env as Record<string, string | undefined>).VITE_API_URL;
  return (configured ?? "").replace(/\/$/, "");
}

export class DiagnosisRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function getJson(url: string, token: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (response.status === 401) {
    throw new DiagnosisRequestError("Sessão expirada. Entre de novo.", 401);
  }
  if (!response.ok) {
    throw new DiagnosisRequestError(`A consulta respondeu ${response.status}.`, response.status);
  }
  return response.json();
}

export async function login(email: string, password: string): Promise<{ token: string; user: SessionUser }> {
  const response = await fetch(`${apiBase()}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = (await response.json().catch(() => null)) as { message?: string; token?: string; user?: SessionUser } | null;
  if (!response.ok || !body?.token || !body.user) {
    throw new DiagnosisRequestError(body?.message || "Não foi possível entrar.", response.status);
  }
  return { token: body.token, user: body.user };
}

export async function loadDiagnosis(args: {
  token: string;
  user: SessionUser;
  period: DiagnosisPeriod;
  signal?: AbortSignal;
}): Promise<DiagnosisView> {
  const query = `userId=${encodeURIComponent(String(args.user.id))}`;
  const base = apiBase();
  const sources = [
    ["Produtos", `${base}/api/products?${query}`],
    ["Conta Mercado Livre", `${base}/api/ml-oauth/status?${query}`],
    ["Perguntas", `${base}/api/questions?${query}`],
    ["Sincronizações", `${base}/api/sync/logs?${query}`],
    ["Resumo do dashboard", `${base}/api/products/dashboard?${query}`],
  ] as const;
  const settled = await Promise.allSettled(
    sources.map(([, url]) => getJson(url, args.token, args.signal)),
  );
  const authError = settled.find(
    (result) => result.status === "rejected" && result.reason instanceof DiagnosisRequestError && result.reason.status === 401,
  );
  if (authError && authError.status === "rejected") throw authError.reason;

  const partialErrors = settled.flatMap((result, index) =>
    result.status === "rejected" ? [sources[index][0]] : [],
  );
  if (partialErrors.length === sources.length) {
    throw new DiagnosisRequestError("Não foi possível consultar as fontes da conta.", 0);
  }
  const value = (index: number) => (settled[index].status === "fulfilled" ? settled[index].value : null);
  return deriveDiagnosis({
    usingFixture: false,
    consultantName: args.user.name,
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
