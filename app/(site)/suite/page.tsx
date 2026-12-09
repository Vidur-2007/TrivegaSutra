import type { Metadata } from "next";
import { listPlaybooks } from "@/lib/knowledge";
import { Suite } from "@/components/suite/Suite";

export const metadata: Metadata = { title: "Event Intelligence Suite · TRIVEGA SUTRA" };

export default function SuitePage() {
  const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));
  return <Suite playbooks={playbooks} />;
}
