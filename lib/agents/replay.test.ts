import { describe, expect, it } from "vitest";
import { StreamEventSchema, type EmittedEvent } from "@/lib/contracts";
import { MAX_GAP_MS, RECORDINGS, replayRecording } from "./replay";

describe("recordings (spec 03 §6)", () => {
  it.each(["hero", "workshop"] as const)("%s: a real run, under 300 KB, every event valid", (name) => {
    const rec = RECORDINGS[name];
    expect(JSON.stringify(rec).length).toBeLessThan(300 * 1024);
    expect(rec.events[0].event.type).toBe("run.started");
    rec.events.forEach(({ event }, i) => expect(StreamEventSchema.safeParse({ ...event, seq: i, ts: 0 }).success).toBe(true));
    expect(rec.events.some(({ event }) => event.type === "review.completed")).toBe(true);
  });

  it("replays the hero recording with mode replay, capped gaps, and returns its plan", async () => {
    const events: EmittedEvent[] = [];
    const t0 = Date.now();
    const plan = await replayRecording({ emit: (e) => events.push(e), signal: new AbortController().signal }, "replay", RECORDINGS.hero, 1000);
    expect(Date.now() - t0).toBeLessThan((RECORDINGS.hero.events.length * MAX_GAP_MS) / 1000 + 2000);
    expect(events[0]).toMatchObject({ type: "run.started", data: { mode: "replay" } });
    expect(events).toHaveLength(RECORDINGS.hero.events.length);
    expect(plan.id).toBe((RECORDINGS.hero.plan as { id: string }).id);
  });
});
