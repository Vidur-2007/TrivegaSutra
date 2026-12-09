import type { Metadata } from "next";
import { listPlaybooks } from "@/lib/knowledge";
import { Simulator } from "@/components/simulator/Simulator";

export const metadata: Metadata = { title: "What-if simulator · TRIVEGA SUTRA" };

/** Playbooks are loaded on the server and passed down; the simulator itself runs only lib/engine in the browser. */
export default function SimulatorPage() {
  const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));
  return <Simulator playbooks={playbooks} />;
}
