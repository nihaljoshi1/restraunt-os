import { cn } from "@/lib/cn";

type Bar = { label: string; value: number; showLabel?: boolean };

export function BarChart({
  data,
  summary,
  valueLabel,
  highlightPeak = false,
}: {
  data: Bar[];
  summary: string;
  valueLabel: (value: number) => string;
  highlightPeak?: boolean;
}) {
  const max = Math.max(0, ...data.map((d) => d.value));
  const peak = max > 0 ? data.findIndex((d) => d.value === max) : -1;

  return (
    <figure>
      <div role="img" aria-label={summary} className="flex h-40 items-end gap-1">
        {data.map((d, i) => (
          <div
            key={i}
            title={`${d.label}: ${valueLabel(d.value)}`}
            className="flex h-full flex-1 flex-col justify-end"
          >
            <div
              className={cn(
                "w-full rounded-t-sm",
                highlightPeak && i === peak ? "bg-brand" : "bg-brand/50"
              )}
              style={{
                height:
                  max > 0
                    ? `${Math.max(d.value > 0 ? 4 : 0, (d.value / max) * 100)}%`
                    : "0%",
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1 text-[10px] text-muted" aria-hidden>
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center">
            {d.showLabel === false ? "" : d.label}
          </span>
        ))}
      </div>
      <figcaption className="mt-3 text-sm text-muted">{summary}</figcaption>
    </figure>
  );
}