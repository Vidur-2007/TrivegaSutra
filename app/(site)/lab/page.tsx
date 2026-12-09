import type { Metadata } from "next";
import { listPlaybooks } from "@/lib/knowledge";
import { Lab } from "@/components/lab/Lab";

export const metadata: Metadata = { title: "Data Lab · TRIVEGA SUTRA" };

export default function LabPage() {
  const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));
  return <Lab playbooks={playbooks} />;
}
