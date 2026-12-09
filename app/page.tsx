import Link from "next/link";

import { KitchenShell } from "@/components/kitchen-shell";

import { OverviewNotice } from "@/components/overview/overview-notice";
import { OverviewMetrics } from "@/components/overview/overview-metrics";
import { ProductionOverview } from "@/components/overview/overview-production";
import { PrepSchedule } from "@/components/overview/overview-schedule";
import { RecentOrders } from "@/components/overview/overvoew-recent-orders";
import { OverviewActivity } from "@/components/overview/overview-activity";
import { loadOverview } from "./_overview/load-overview";
import { resolvePeriod } from "./_overview/period";
import { getCurrentUser } from "@/modules/team";
import { listActiveMaterials } from "@/modules/inventory";
import { getTimeGreeting } from "./_overview/greeting";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  const period = resolvePeriod((await searchParams).period);
  const [data, user, materials] = await Promise.all([
    loadOverview(period),
    getCurrentUser(),
    listActiveMaterials(),
  ]);
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <KitchenShell
      title={`${getTimeGreeting()}, ${firstName}.`}
      eyebrow="Operations overview"
      description="A clear view of what’s moving, what needs attention, and what comes next."
      showPageIntro={false}
      action={
        <div className="flex items-center gap-3">
          <Link
            href="/production"
            className="hidden rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted sm:block"
          >
            View production
          </Link>

          <OverviewActivity materials={materials} />
        </div>
      }
    >
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Operations overview
          </p>

          <h2 className="font-serif text-4xl font-bold tracking-tight">
            Your kitchen, at a glance.
          </h2>

          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            A clear view of what&apos;s moving, what needs attention, and what
            comes next.
          </p>
        </div>
      </div>

      <div className="space-y-6">
        {data.notice && <OverviewNotice notice={data.notice} />}

        <OverviewMetrics metrics={data.metrics} />

        <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <ProductionOverview
            period={period}
            chart={data.chart}
            completion={data.completion}
          />
          <PrepSchedule items={data.prepSchedule} />
        </div>

        <RecentOrders orders={data.orders} />
      </div>
    </KitchenShell>
  );
}
