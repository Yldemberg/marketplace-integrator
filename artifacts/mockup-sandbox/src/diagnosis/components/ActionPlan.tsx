import type { ActionModel } from "@workspace/ml-diagnosis";

const impactClass = {
  alto: "bg-[var(--dx-bad-bg)] text-[var(--dx-bad)]",
  médio: "bg-[var(--dx-warn-bg)] text-[var(--dx-warn)]",
  baixo: "bg-[var(--dx-neutral-bg)] text-[var(--dx-muted)]",
};

export function ActionPlan({
  summary,
  facts,
  hypotheses,
  actions,
  limitations,
}: {
  summary: string[];
  facts: string[];
  hypotheses: string[];
  actions: ActionModel[];
  limitations: string[];
}) {
  return (
    <div className="grid gap-4">
      <section className="dx-card p-5" aria-labelledby="resumo-executivo">
        <h3 id="resumo-executivo" className="text-[16px] font-semibold">
          Resumo
        </h3>
        <div className="mt-3 space-y-2 text-[14px] leading-6">
          {summary.map((sentence) => (
            <p key={sentence}>{sentence}</p>
          ))}
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="dx-card p-5" aria-labelledby="fatos">
          <h3 id="fatos" className="text-[16px] font-semibold">
            Fatos
          </h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px]">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </section>
        <section className="dx-card p-5" aria-labelledby="hipoteses">
          <h3 id="hipoteses" className="text-[16px] font-semibold">
            Hipóteses
          </h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px]">
            {hypotheses.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </div>
      <section aria-labelledby="acoes">
        <h3 id="acoes" className="text-[16px] font-semibold">
          Próximas ações por impacto
        </h3>
        <p className="mt-1 text-[13px] text-[var(--dx-muted)]">
          Nenhuma ação é executada nesta tela. Cada uma precisa de confirmação do consultor e do cliente.
        </p>
        {actions.length === 0 ? (
          <p className="dx-card mt-3 px-4 py-6 text-[14px] text-[var(--dx-muted)]">Sem ação derivada desta leitura.</p>
        ) : (
          <ol className="mt-3 grid gap-3">
            {actions.map((action) => (
              <li key={action.id} className="dx-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold">{action.rank}.</span>
                  <span className={`rounded-[9px] px-2 py-1 text-[12px] font-semibold ${impactClass[action.impact]}`}>
                    Impacto {action.impact}
                  </span>
                  <span className="text-[12px] text-[var(--dx-muted)]">Esforço {action.effort}</span>
                  {action.sku ? <span className="text-[12px] text-[var(--dx-muted)]">SKU {action.sku}</span> : null}
                </div>
                <p className="mt-2 text-[14px]">{action.action}</p>
                <p className="mt-2 text-[13px] text-[var(--dx-muted)]">Evidência: {action.evidence}</p>
                <p className="mt-1 text-[13px]">Aprovação: {action.approval}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section className="dx-card p-5" aria-labelledby="limitacoes">
        <h3 id="limitacoes" className="text-[16px] font-semibold">
          Limitações e dados não verificados
        </h3>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[13px] leading-5 text-[var(--dx-muted)]">
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
