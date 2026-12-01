import type { Period } from "@/app/_overview/period";
import { OverviewPeriodSelect } from "./overview-period-select";

export function ProductionOverview({
  period,
  chart,
  completion,
}: {
  period: Period;
  chart: { label: string; completion: number }[];
  completion: string;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <div className="mb-7 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Production pace
          </p>

          <h3 className="mt-1 font-serif text-xl font-bold">Prep completion</h3>
        </div>

        <OverviewPeriodSelect period={period} />
      </div>

      <div className="flex h-52 items-stretch gap-2 border-b border-border sm:gap-4">
        {chart.map((item, i) => (
          <div
            key={item.label}
            className="flex min-w-0 flex-1 flex-col items-center gap-2"
          >
            <div
              className="flex w-full flex-1 items-end"
              title={`${item.label}: ${Math.round(item.completion)}%`}
            >
              <div
                className={`w-full rounded-t-md ${
                  i === 5 ? "bg-accent" : "bg-primary/15"
                }`}
                style={{ height: `${item.completion}%` }}
              />
            </div>

            <span className="pb-3 text-xs text-muted-foreground">
              {item.label}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground">
        <span className="size-2 rounded-full bg-accent" />
        {completion} completion for the selected period
      </div>
    </section>
  );
}
