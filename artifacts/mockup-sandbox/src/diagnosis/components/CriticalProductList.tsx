import type { CriticalItemModel } from "@workspace/ml-diagnosis";

export function CriticalProductList({ items }: { items: CriticalItemModel[] }) {
  return (
    <ol className="grid gap-3">
      {items.map((item, index) => (
        <li key={item.id} className="dx-card p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[14px] font-semibold">
              {index + 1}. {item.title}
            </h3>
            <span className="text-[12px] text-[var(--dx-muted)]">
              {item.sku ? `SKU ${item.sku}` : "Sem SKU"} · confiança {item.confidence}
            </span>
          </div>
          <dl className="mt-3 grid gap-2 text-[13px] md:grid-cols-2">
            <div>
              <dt className="text-[12px] text-[var(--dx-muted)]">Evidência</dt>
              <dd>{item.evidence}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--dx-muted)]">Fato</dt>
              <dd>{item.fact}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--dx-muted)]">Hipótese</dt>
              <dd>{item.hypothesis}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--dx-muted)]">Próxima verificação</dt>
              <dd>{item.nextCheck}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ol>
  );
}
