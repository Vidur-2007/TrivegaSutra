import type { Metadata } from "next";
import { PlanApp } from "@/components/plan/PlanApp";

export const metadata: Metadata = { title: "Plan an event · TRIVEGA SUTRA" };

export default function PlanPage() {
  return <PlanApp />;
}
