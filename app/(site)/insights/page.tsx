import type { Metadata } from "next";
import { listPlaybooks } from "@/lib/knowledge";
import { Insights } from "@/components/insights/Insights";

export const metadata: Metadata = { title: "Insights · TRIVEGA SUTRA" };

/** Playbooks load on the server; every statistic is computed in the browser by lib/analytics. */
export default function InsightsPage() {
  const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));
  return <Insights playbooks={playbooks} />;
}
