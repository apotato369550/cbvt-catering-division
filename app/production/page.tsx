import { getUpcomingBatches, listTodaysBatches } from "@/modules/production";
import ProductionClient from "./production-client";

// Always read fresh data instead of caching the page at build time.
export const dynamic = "force-dynamic";

export default async function ProductionPage() {
  // Voided batches are already left out, newest first.
  const now = new Date();
  const [batches, upcoming] = await Promise.all([
    listTodaysBatches(now),
    getUpcomingBatches(now),
  ]);
  return <ProductionClient batches={batches} upcoming={upcoming} />;
}
