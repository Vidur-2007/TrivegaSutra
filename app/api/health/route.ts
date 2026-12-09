import pkg from "@/package.json";
import { engineMode } from "../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    {
      ok: true,
      providers: {
        gemini: process.env.GEMINI_API_KEY ? "configured" : "missing",
        groq: process.env.GROQ_API_KEY ? "configured" : "missing",
      },
      mode: engineMode(),
      version: pkg.version,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
