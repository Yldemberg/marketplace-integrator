import { useEffect, useMemo, useState, type FormEvent } from "react";
import { deriveDiagnosis, type DiagnosisPeriod, type DiagnosisView, type PeriodPreset } from "@workspace/ml-diagnosis";
import { ActionPlan } from "./components/ActionPlan";
import { AdsTable } from "./components/AdsTable";
import { AlertBanner } from "./components/AlertBanner";
import { CriticalProductList } from "./components/CriticalProductList";
import { CurveATable } from "./components/CurveATable";
import { FunnelStep } from "./components/FunnelStep";
import { KpiCard } from "./components/KpiCard";
import { SectionHeader } from "./components/SectionHeader";
import {
  DiagnosisRequestError,
  loadDiagnosis,
  login,
  readSession,
  writeSession,
  type SessionUser,
} from "./api";
import "./tokens.css";

const presets: { id: PeriodPreset; label: string }[] = [
  { id: "today", label: "Hoje" },
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "custom", label: "Personalizado" },
];

function useFixtureFlag(): boolean {
  return useMemo(() => new URLSearchParams(window.location.search).get("fixture") === "1", []);
}

function statusClass(status: DiagnosisView["overall"]["status"]): string {
  if (status === "critical") return "bg-[var(--dx-bad-bg)] text-[var(--dx-bad)]";
  if (status === "healthy") return "bg-[var(--dx-good-bg)] text-[var(--dx-good)]";
  return "bg-[var(--dx-warn-bg)] text-[var(--dx-warn)]";
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-3 min-[720px]:grid-cols-2 min-[1200px]:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="dx-card h-40 animate-pulse bg-[var(--dx-surface-muted)]" />
      ))}
    </div>
  );
}

export function DiagnosisScreen() {
  const fixture = useFixtureFlag();
  const [period, setPeriod] = useState<DiagnosisPeriod>({ preset: "30d", customFrom: null, customTo: null });
  const [session, setSession] = useState<{ token: string; user: SessionUser } | null>(() => readSession());
  const [view, setView] = useState<DiagnosisView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [dark, setDark] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Diagnóstico da conta · Mercado Livre";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    if (fixture) {
      let cancelled = false;
      setLoading(true);
      void import("@workspace/ml-diagnosis/fixtures").then(({ fixtureInput }) => {
        if (cancelled) return;
        setView(deriveDiagnosis(fixtureInput(period, session?.user.name ?? "Consultor")));
        setError(null);
        setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }
    if (!session) {
      setView(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    loadDiagnosis({ token: session.token, user: session.user, period, signal: controller.signal })
      .then((next) => {
        setView(next);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (reason instanceof DiagnosisRequestError && reason.status === 401) {
          writeSession(null);
          setSession(null);
        }
        setError(reason instanceof Error ? reason.message : "Falha ao atualizar o diagnóstico.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [fixture, session, period, reloadKey]);

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    setLoginError(null);
    try {
      const next = await login(email, password);
      writeSession(next);
      setSession(next);
      setPassword("");
    } catch (reason) {
      setLoginError(reason instanceof Error ? reason.message : "Não foi possível entrar.");
    }
  }

  const customInvalid =
    period.preset === "custom" &&
    (!period.customFrom || !period.customTo || period.customFrom > period.customTo);

  return (
    <div className="dx min-h-screen">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:bg-[var(--dx-surface)] focus:px-3 focus:py-2"
      >
        Pular para o conteúdo
      </a>
      <header className="border-b border-[var(--dx-border)] bg-[var(--dx-surface)]">
        <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--dx-primary)]">Mercado Livre</p>
              <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight">
                {view?.storeName ?? "Diagnóstico da conta"}
              </h1>
              <p className="mt-1 text-[13px] text-[var(--dx-muted)]">
                {view?.connected
                  ? `Conta ${view.accountId ?? "sem ID"} · consultor ${view.consultantName}`
                  : "Conta ainda não identificada no Mercado Livre"}
              </p>
              <p className="text-[12px] text-[var(--dx-muted)]">
                {view ? `${view.fetchedAtLabel} · ${view.sourceUpdatedLabel}` : "Aguardando a leitura da conta"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {view ? (
                <p className={`rounded-[9px] px-3 py-2 text-[13px] font-semibold ${statusClass(view.overall.status)}`}>
                  {view.overall.label}. {view.overall.reason}
                </p>
              ) : null}
              <button
                type="button"
                className="dx-control border border-[var(--dx-border)] bg-[var(--dx-surface)] px-3 py-2 text-[13px] font-medium"
                onClick={() => setDark((current) => !current)}
                aria-pressed={dark}
              >
                {dark ? "Tema escuro" : "Tema claro"}
              </button>
              <button
                type="button"
                className="dx-control bg-[var(--dx-primary)] px-3 py-2 text-[13px] font-semibold text-[var(--dx-primary-fg)] disabled:opacity-60"
                onClick={() => setReloadKey((current) => current + 1)}
                disabled={loading || (!session && !fixture)}
              >
                {loading ? "Atualizando" : "Atualizar diagnóstico"}
              </button>
              {session ? (
                <button
                  type="button"
                  className="dx-control border border-[var(--dx-border)] px-3 py-2 text-[13px]"
                  onClick={() => {
                    writeSession(null);
                    setSession(null);
                    setView(null);
                  }}
                >
                  Sair
                </button>
              ) : null}
            </div>
          </div>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <fieldset className="min-w-0">
              <legend className="text-[12px] font-medium text-[var(--dx-muted)]">Período do diagnóstico</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {presets.map((item) => (
                  <label
                    key={item.id}
                    className={`dx-control cursor-pointer border px-3 py-2 text-[13px] ${
                      period.preset === item.id
                        ? "border-[var(--dx-primary)] bg-[var(--dx-primary)] text-[var(--dx-primary-fg)]"
                        : "border-[var(--dx-border)] bg-[var(--dx-surface)]"
                    }`}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name="period"
                      value={item.id}
                      checked={period.preset === item.id}
                      onChange={() => setPeriod((current) => ({ ...current, preset: item.id }))}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </fieldset>
            {period.preset === "custom" ? (
              <div className="flex flex-wrap gap-3">
                <label className="text-[12px] text-[var(--dx-muted)]">
                  De
                  <input
                    type="date"
                    className="dx-control mt-1 block border border-[var(--dx-border)] bg-[var(--dx-surface)] px-3 py-2 text-[14px] text-[var(--dx-text)]"
                    value={period.customFrom ?? ""}
                    onChange={(event) => setPeriod((current) => ({ ...current, customFrom: event.target.value || null }))}
                  />
                </label>
                <label className="text-[12px] text-[var(--dx-muted)]">
                  Até
                  <input
                    type="date"
                    className="dx-control mt-1 block border border-[var(--dx-border)] bg-[var(--dx-surface)] px-3 py-2 text-[14px] text-[var(--dx-text)]"
                    value={period.customTo ?? ""}
                    onChange={(event) => setPeriod((current) => ({ ...current, customTo: event.target.value || null }))}
                  />
                </label>
              </div>
            ) : null}
          </div>
          <p className="text-[12px] text-[var(--dx-muted)]">
            {view?.periodNote ?? "O período escolhido será repetido em cada métrica."}
            {customInvalid ? " Informe as duas datas, com o início antes do fim." : ""}
          </p>
        </div>
      </header>

      <main id="conteudo" className="mx-auto flex w-full max-w-[1320px] flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8">
        {fixture ? (
          <p className="rounded-[14px] border border-[var(--dx-warn)] bg-[var(--dx-warn-bg)] px-4 py-3 text-[13px]" role="status">
            Modo fixture de desenvolvimento. Estes números não são da conta do cliente. Remova ?fixture=1 para voltar à API.
          </p>
        ) : null}

        {!fixture && !session ? (
          <section className="dx-card mx-auto w-full max-w-md p-5" aria-labelledby="login-title">
            <h2 id="login-title" className="text-[16px] font-semibold">
              Entrar para ler a conta
            </h2>
            <p className="mt-2 text-[13px] text-[var(--dx-muted)]">
              O diagnóstico usa o mesmo login do app. Sem sessão, nenhum número de cliente é exibido.
            </p>
            <form className="mt-4 grid gap-3" onSubmit={onLogin}>
              <label className="text-[13px] font-medium" htmlFor="email">
                E-mail
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="dx-control mt-1 w-full border border-[var(--dx-border)] bg-[var(--dx-surface)] px-3 py-2 text-[14px]"
                />
              </label>
              <label className="text-[13px] font-medium" htmlFor="password">
                Senha
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="dx-control mt-1 w-full border border-[var(--dx-border)] bg-[var(--dx-surface)] px-3 py-2 text-[14px]"
                />
              </label>
              {loginError ? (
                <p className="text-[13px] text-[var(--dx-bad)]" role="alert">
                  {loginError}
                </p>
              ) : null}
              <button type="submit" className="dx-control bg-[var(--dx-primary)] px-3 py-2 text-[14px] font-semibold text-[var(--dx-primary-fg)]">
                Entrar
              </button>
            </form>
          </section>
        ) : null}

        {error ? (
          <div className="dx-card border-l-4 border-l-[var(--dx-bad)] p-4" role="alert">
            <p className="text-[14px] font-medium">Não foi possível concluir a leitura.</p>
            <p className="mt-1 text-[13px] text-[var(--dx-muted)]">{error}</p>
            <button
              type="button"
              className="dx-control mt-3 border border-[var(--dx-border)] px-3 py-2 text-[13px] font-medium"
              onClick={() => setReloadKey((current) => current + 1)}
            >
              Tentar de novo
            </button>
          </div>
        ) : null}

        {loading && !view ? <SkeletonGrid /> : null}

        {view ? <DashboardBody view={view} /> : null}
      </main>
    </div>
  );
}

function DashboardBody({ view }: { view: DiagnosisView }) {
  return (
    <>
      {view.partialErrors.length > 0 ? (
        <p className="rounded-[14px] border border-[var(--dx-border)] bg-[var(--dx-surface)] px-4 py-3 text-[13px]" role="status">
          Leitura parcial. Fontes indisponíveis: {view.partialErrors.join(", ")}. O restante usa só o que respondeu.
        </p>
      ) : null}

      <section aria-labelledby="kpis">
        <SectionHeader
          id="kpis"
          title="Indicadores"
          description="Cada card repete o período e diz se a variação existe. Número abreviado mostra o valor completo no tooltip."
          aside={`Período: ${view.periodLabel}`}
        />
        <div className="grid grid-cols-1 gap-3 min-[720px]:grid-cols-2 min-[1200px]:grid-cols-4">
          {view.kpis.map((item) => (
            <KpiCard key={item.id} kpi={item} />
          ))}
        </div>
      </section>

      <section aria-labelledby="alertas">
        <SectionHeader
          id="alertas"
          title="Alertas urgentes"
          description="Só o que tem evidência aparece em vermelho ou âmbar. O que a API não cobre fica cinza, como não verificado."
          aside={`${view.alerts.length} com evidência`}
        />
        <div className="grid gap-3">
          {view.alerts.length === 0 ? (
            <p className="dx-card px-4 py-6 text-[14px] text-[var(--dx-muted)]">Nenhum alerta com evidência nesta leitura.</p>
          ) : (
            view.alerts.map((alert) => <AlertBanner key={alert.id} alert={alert} />)
          )}
          {view.unverifiedSignals.map((alert) => (
            <AlertBanner key={alert.id} alert={alert} />
          ))}
        </div>
      </section>

      <section aria-labelledby="curva">
        <SectionHeader
          id="curva"
          title="Curva A e risco de ruptura"
          description={view.curveNote}
          aside={view.curveAShareLabel}
        />
        <CurveATable rows={view.skus} />
      </section>

      <section aria-labelledby="funil">
        <SectionHeader
          id="funil"
          title="Funil de desempenho"
          description={view.funnelNote}
          aside={`Período: ${view.periodLabel}`}
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {view.funnel.map((step) => (
            <FunnelStep key={step.id} step={step} />
          ))}
        </div>
        <ul className="mt-3 grid gap-1 text-[12px] text-[var(--dx-muted)] sm:grid-cols-2">
          {view.funnelGuide.map((line) => (
            <li key={line}>Como ler, quando houver dados: {line}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ads">
        <SectionHeader id="ads" title="Product Ads" description={view.adsNote} aside={`Período: ${view.periodLabel}`} />
        <AdsTable rows={view.ads} />
      </section>

      <section aria-labelledby="criticos">
        <SectionHeader id="criticos" title="Produtos críticos" description={view.criticalNote} />
        <CriticalProductList items={view.criticalItems} />
      </section>

      <section aria-labelledby="concorrencia">
        <SectionHeader
          id="concorrencia"
          title="Concorrência dos prioritários"
          description={view.competitionNote}
          aside={view.competition.length ? `${view.competition.length} de 5` : "Sem prioritário"}
        />
        {view.competition.length === 0 ? (
          <p className="dx-card px-4 py-6 text-[14px] text-[var(--dx-muted)]">
            Nenhum SKU prioritário saiu do cadastro atual.
          </p>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {view.competition.map((row) => (
              <article key={row.sku} className="dx-card p-4">
                <h3 className="text-[14px] font-semibold">{row.name}</h3>
                <p className="text-[12px] text-[var(--dx-muted)]">
                  SKU {row.sku} · prioridade: {row.reason}
                </p>
                <dl className="mt-3 grid gap-2">
                  {row.fields.map((field) => (
                    <div key={field.label} className="grid gap-1 border-t border-[var(--dx-border)] pt-2 sm:grid-cols-[140px_1fr]">
                      <dt className="text-[12px] font-medium">{field.label}</dt>
                      <dd className="text-[13px]">
                        <span className={field.verified ? "" : "text-[var(--dx-muted)]"}>{field.value}</span>
                        <span className="mt-1 block text-[12px] text-[var(--dx-muted)]">{field.impact}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="plano">
        <SectionHeader
          id="plano"
          title="Análise e plano de ação"
          description="Leitura para a reunião. Separa fato de hipótese e limita o plano a cinco ações, sempre com aprovação."
        />
        <ActionPlan
          summary={view.summary}
          facts={view.facts}
          hypotheses={view.hypotheses}
          actions={view.actions}
          limitations={view.limitations}
        />
      </section>
    </>
  );
}
