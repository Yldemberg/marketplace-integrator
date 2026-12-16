export function SectionHeader({
  id,
  title,
  description,
  aside,
}: {
  id: string;
  title: string;
  description: string;
  aside?: string;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-3xl">
        <h2 id={id} className="text-[16px] font-semibold tracking-tight">
          {title}
        </h2>
        <p className="mt-1 text-[13px] leading-5 text-[var(--dx-muted)]">{description}</p>
      </div>
      {aside ? (
        <p className="text-[12px] font-medium text-[var(--dx-muted)]">{aside}</p>
      ) : null}
    </div>
  );
}
