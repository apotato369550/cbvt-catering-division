import { getLowStock, getWasteRate } from "@/modules/inventory";
import { getOpenCount, getRecentOrders } from "@/modules/purchase-orders";
import { getCompletion, getTodaySchedule } from "@/modules/production";
import { periods, type Period } from "./period";
import { chartRanges, reportingRange } from "./reporting-range";

const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  hour: "numeric",
  minute: "2-digit",
});
const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
});
const percentFormat = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});
const percentagePointFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

function statusLabel(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase().replaceAll("_", " ");
}

function wasteChangeDetail(current: number | null, previous: number | null) {
  if (current === null) return "No qualifying movements";
  if (previous === null) return "No previous-period rate";

  const change = (current - previous) * 100;
  if (change === 0) return "No change vs. previous period";

  const direction = change > 0 ? "Increased" : "Decreased";
  return `${direction} by ${percentagePointFormat.format(Math.abs(change))} pp vs. previous period`;
}

export async function loadOverview(period: Period) {
  const now = new Date();
  const range = reportingRange(period, now);
  const [completion, schedule, recent, openCount, lowStock, waste, chart] =
    await Promise.all([
      getCompletion(range),
      getTodaySchedule(),
      getRecentOrders(3),
      getOpenCount(),
      getLowStock(),
      getWasteRate(range),
      Promise.all(
        chartRanges(period, range, now).map(async ({ label, start, end }) => ({
          label,
          completion: (await getCompletion({ start, end })) * 100,
        })),
      ),
    ]);
  const lowCount = lowStock.length;

  return {
    chart,
    completion: percentFormat.format(completion),
    orders: recent.map((order) => ({
      id: order.poNumber,
      vendor: order.supplierName,
      due: order.expectedAt
        ? dateFormat.format(order.expectedAt)
        : "No expected date",
      status: statusLabel(order.status),
    })),
    prepSchedule: schedule.map((batch) => ({
      id: batch.id,
      time: batch.scheduledAt
        ? timeFormat.format(batch.scheduledAt)
        : "Unscheduled",
      title: batch.name,
      status: statusLabel(batch.status),
    })),
    notice: lowCount
      ? {
          title: `${lowCount} ${lowCount === 1 ? "material needs" : "materials need"} attention`,
          materials: lowStock.map(({ id, name, balance, unit }) => ({
            id,
            name,
            balance,
            unit,
          })),
          href: "/inventory",
          linkLabel: "Review inventory",
        }
      : null,
    metrics: [
      {
        label: "Prep completion",
        value: percentFormat.format(completion),
        detail: periods[period],
      },
      {
        label: "Open purchase orders",
        value: String(openCount),
        detail: "Current snapshot",
      },
      {
        label: "Low stock items",
        value: String(lowCount),
        detail: "At or below reorder level",
        warning: lowCount > 0,
      },
      {
        label: "Waste",
        value:
          waste.current === null ? "—" : percentFormat.format(waste.current),
        detail: wasteChangeDetail(waste.current, waste.previous),
      },
    ],
  };
}
