import type { Metadata } from "next";
import { Ops } from "@/components/ops/Ops";

export const metadata: Metadata = { title: "Operations Desk · TRIVEGA SUTRA" };

/** Operations Desk: everything is computed in the browser by lib/ops from the plan and pasted text. */
export default function OpsPage() {
  return <Ops />;
}
