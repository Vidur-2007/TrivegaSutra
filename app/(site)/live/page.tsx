import type { Metadata } from "next";
import { listPlaybooks } from "@/lib/knowledge";
import { LiveRoom } from "@/components/live/LiveRoom";

export const metadata: Metadata = { title: "Live event recovery · TRIVEGA SUTRA" };

/** Playbooks load on the server; impact and recovery run in the browser with lib/recovery (no AI calls). */
export default function LivePage() {
  const playbooks = Object.fromEntries(listPlaybooks().map((pb) => [pb.eventType, pb]));
  return <LiveRoom playbooks={playbooks} />;
}
